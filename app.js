// ===== state =====
const ls={get(k,d){try{const v=localStorage.getItem('cbs_'+k);return v?JSON.parse(v):d}catch(e){return d}},set(k,v){try{localStorage.setItem('cbs_'+k,JSON.stringify(v))}catch(e){}}};
let L=ls.get('lang',null);
if(!L||!LANGS[L]){const langs=(navigator.languages||[navigator.language||'en']).map(x=>String(x).slice(0,2).toLowerCase());L=langs.find(x=>LANGS[x])||'en';}
let sel={},pick=null,F='all',cart=ls.get('cart',[]),saved=new Set(ls.get('saved',[])),cur=null,qty=1,chan='tg',tier=0;
cart=cart.filter(c=>PRODUCTS.some(p=>p.id===c.id));
const comboKey=()=>sel.base?sel.base+'+'+sel.accent:'';
function curPhotos(){const k=comboKey();return (cur.variantPhotos&&cur.variantPhotos[k])||cur.photos}
const isPhotoCombo=()=>!cur.colors||((cur.variantPhotos&&cur.variantPhotos[comboKey()])||(cur.colors.photo.base===sel.base&&cur.colors.photo.accent===sel.accent));
const $=s=>document.querySelector(s);
function T(k){return I[L][k]!==undefined?I[L][k]:I.en[k]}
function PT(p,k){return (p.text[L]&&p.text[L][k])||p.text.en[k]}
function money(usd){return LANGS[L].c==='EUR'?'≈ €'+Math.round(usd*CONFIG.eurRate).toLocaleString('de-DE'):'$'+usd.toLocaleString('en-US')}
function usd(v){return '$'+v.toLocaleString('en-US')}
const img=(n,s)=>/^https?:/.test(n)?n+(s?'=w500':'=w1200'):`img/${n}${s?'-s':''}.jpg`;
function save(){ls.set('cart',cart);ls.set('saved',[...saved]);}
const tiersOf=p=>(p&&p.tiers&&p.tiers.length)?p.tiers:null;
const tierPrice=(p,t)=>{const x=t&&tiersOf(p)?p.tiers.find(z=>z.q==t):null;return x?x.p:p.price};
const cprice=c=>tierPrice(P(c.id),c.t);
const curPrice=()=>tierPrice(cur,tier);
function minPrice(p){const t=tiersOf(p);return t?Math.min(p.price,...t.map(x=>x.p)):p.price}

// ===== render =====
const FILTERS=['all','instock','mto','de','braids','dreads','boho','acc'];
function heart(id,big){return `<button class="heart ${saved.has(id)?'on':''}" aria-label="Save" onclick="event.stopPropagation();toggleSave('${id}')"><svg width="${big?20:16}" height="${big?20:16}" viewBox="0 0 24 24" fill="none" stroke="#3A3029" stroke-width="1.8"><path d="M12 20s-7-4.4-7-10a4 4 0 0 1 7-2.6A4 4 0 0 1 19 10c0 5.6-7 10-7 10z"/></svg></button>`}
function stockLine(p){return p.stock==='in'?`<div class="stock in"><span class="dot"></span>${T('inS')}</div>`:`<div class="stock mto"><span class="dot"></span>${T('mtoW').replace('{w}',p.weeks||'')}</div>`}
function off(p){return p.old?Math.round((1-p.price/p.old)*100):0}
function card(p){const o=off(p);
 return `<div class="card" onclick="openP('${p.id}')"><div class="ph"><img loading="lazy" src="${img(p.photos[0],1)}" alt="${p.name}">${o?`<span class="tag">−${o}%</span>`:p.isNew?`<span class="tag new">NEW</span>`:''}${(p.videos||[]).length?'<span class="vbadge">▶</span>':''}${heart(p.id)}</div><h3>${p.name}</h3><div class="meta">${[p.type,p.pcs?p.pcs+' pcs':'',p.cm?p.cm+' cm':''].filter(Boolean).join(' · ')}</div>${stockLine(p)}<div class="price">${tiersOf(p)?T('from')+' '+money(minPrice(p)):money(p.price)}${p.old&&!tiersOf(p)?`<s>${money(p.old)}</s>`:''}</div></div>`}
function renderGrid(){
 const list=PRODUCTS.filter(p=>F==='all'||(F==='instock'&&p.stock==='in')||(F==='mto'&&p.stock==='mto')||p.tags.includes(F));
 const soon=`<div class="soon"><svg width="40" height="50" viewBox="0 0 120 150" fill="none" stroke="#B8925A" stroke-width="3" stroke-linecap="round"><path d="M100 150C90 100 80 60 50 10"/><path d="M88 110c-14-4-22-14-24-26M82 88c12-6 18-16 18-28M73 66c-12-4-18-12-20-24"/></svg><b>${T('soonT')}</b>${T('soonP')}</div>`;
 $('#grid').innerHTML=list.map(card).join('')+(list.length%2?soon:'')+(list.length?'':soon);
 $('#chips').innerHTML=FILTERS.map(f=>`<button class="chip ${F===f?'on':''}" onclick="setF('${f}')">${T(f)}</button>`).join('');}
function setF(f){F=f;renderGrid();}
function renderStatic(){document.querySelectorAll('[data-t]').forEach(e=>e.innerHTML=T(e.dataset.t));
 $('#langCode').textContent=L.toUpperCase();document.documentElement.lang=L;
 const l=[];if(CONFIG.instagram)l.push(`<a style="color:inherit" href="https://instagram.com/${CONFIG.instagram}" target="_blank" rel="noopener">Instagram</a>`);if(CONFIG.telegram)l.push(`<a style="color:inherit" href="https://t.me/${CONFIG.telegram}" target="_blank" rel="noopener">Telegram</a>`);if(CONFIG.whatsapp)l.push(`<a style="color:inherit" href="https://wa.me/${CONFIG.whatsapp}" target="_blank" rel="noopener">WhatsApp</a>`);$('#flinks').innerHTML=l.join('');}
function renderAll(){renderStatic();renderGrid();$('#guideCard').hidden=!hasGuide();$('#tryCard').hidden=!CONFIG.tryonUrl;if(hasGuide()&&document.querySelector('#p-guide.on'))renderGuide();const pg=document.querySelector('.page.on').id;if(pg==='p-product'&&cur)renderP();renderCart();renderSaved();if(pg==='p-checkout')renderCheckout();badges();}

// ===== product =====
function openP(id){location.hash='#/set/'+id}
function renderP(){const p=cur,o=off(p);
 $('#p-product').innerHTML=`
 <button class="back" onclick="goBack()"><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="m15 18-6-6 6-6"/></svg>${T('back')}</button>
 <div class="gal"><div class="slides" id="slides" onscroll="dotsUpd()">${curPhotos().map((n,i)=>`<div onclick="zoom('${n}')"><img ${i?'loading="lazy"':''} src="${img(n)}" alt="${p.name} — ${i+1}"></div>`).join('')}${(p.videos||[]).map(v=>`<div class="vs" onclick="playV('${v}')"><img loading="lazy" src="https://drive.google.com/thumbnail?id=${v}&sz=w1000" alt="${p.name} — video" onerror="this.style.visibility='hidden'"><span class="play">▶</span></div>`).join('')}</div><span class="count" id="cnt">1 / ${galN()}</span>${heart(p.id,1)}<div class="dots" id="dots">${Array.from({length:galN()},(v,i)=>`<i class="${i?'':'on'}"></i>`).join('')}</div></div>
 <div class="pinfo">
  ${p.isNew?'<div class="eyebrow">NEW</div>':''}
  <h1>${p.name}</h1>
  <div class="prow"><span class="price" id="pprice">${money(curPrice())}</span>${p.old?`<s style="color:var(--muted)">${money(p.old)}</s><span class="off">−${o}%</span>`:''}</div>
  ${LANGS[L].c==='EUR'?`<div class="approx">${usd(p.price)} · ${T('approx')}</div>`:''}
  ${stockLine(p)}
  <div class="ship">✓ ${T('freeShip')}</div>
  <div class="specs"><div><b>${p.pcs||'—'}</b><span>${T('pcs')}</span></div><div><b>${p.weight?p.weight+' g':'—'}</b><span>${T('weight')}</span></div><div><b>${p.cm?p.cm+' cm':'—'}</b><span>${T('length')}</span></div><div><b>${p.type}</b><span>${T('type')}</span></div></div>
  ${p.colors?colorPicker(p):''}
  ${tiersOf(p)?tierBox(p):''}
  ${p.cm?`<button class="linkbtn" onclick="openLen()">📏 ${T('lenBtn').replace('60',p.cm)}</button>`:''}
  ${CONFIG.tryonUrl?`<button class="btn ghost wide" style="margin-top:14px" onclick="openTry()">${T('tryB')}</button>`:''}
  <div class="opt"><h4>${T('qty')}</h4><div class="qty"><button onclick="qty=Math.max(1,qty-1);upd()">−</button><b id="qv">${qty}</b><button onclick="qty++;upd()">+</button></div></div>
  <div class="paypal4"><b style="color:#003087;font-style:italic">Pay<span style="color:#009CDE">Pal</span></b> <span id="p4">${T('p4').replace('{p}',money(Math.round(p.price*qty/4)))}</span></div>
  <div class="paycards">${payBadges()}</div>
  <div class="acc">
   <details open><summary>${T('desc')}</summary><p>${PT(p,'desc')}</p></details>
   <details open><summary>${T('inside')}</summary><ul>${PT(p,'inside').map(x=>`<li>${x}</li>`).join('')}</ul></details>
   <details><summary>${T('shipT')}</summary><p>${T('shipP')}</p></details>
  </div>
  ${PRODUCTS.length>1?`<div class="sec" style="margin:26px 0 12px"><h2 style="font-size:22px">${T('shop')}</h2></div><div class="grid" style="padding:0">${PRODUCTS.filter(x=>x.id!==p.id).slice(0,4).map(card).join('')}</div>`:''}
 </div>
 <div class="buybar"><div class="tot">${T('total')}<b id="tot">${money(curPrice()*qty)}</b></div><button class="btn" onclick="addCart()">${T('add')}</button></div>`;}
function colorPicker(p){const c=p.colors;
 return `<div class="opt"><h4>${T('baseC')} <span>${CN('base',sel.base)}</span></h4><div class="sws">${c.base.map(id=>swatch('base',id,sel.base===id,`setC('base','${id}')`)).join('')}</div></div>
 <div class="opt"><h4>${T('accC')} <span>${CN('accent',sel.accent)}</span></h4><div class="sws">${c.accent.map(id=>swatch('accent',id,sel.accent===id,`setC('accent','${id}')`)).join('')}</div></div>
 <div class="preview"><div class="pv">${strands(sel.base,sel.accent)}</div><div class="pt"><b>${T('yourSet')}</b>${isPhotoCombo()?T('photoSame'):T('photoIs').replace('{c}',comboName(c.photo.base,c.photo.accent).toLowerCase())}</div></div>`}
function setC(k,id){sel[k]=id;const y=scrollY;renderP();scrollTo(0,y)}
function upd(){const pr=curPrice();$('#qv').textContent=qty;$('#tot').textContent=money(pr*qty);$('#p4').textContent=T('p4').replace('{p}',money(Math.round(pr*qty/4)));const pp=$('#pprice');if(pp)pp.textContent=money(pr)}
function tierBox(p){const all=[...p.tiers.map(x=>({q:x.q,p:x.p})),...(p.pcs?[{q:0,p:p.price,n:p.pcs}]:[])];const per=x=>x.p/(x.q||x.n||1);const base=per(all[0]);
 return `<div class="opt"><h4>${T('tierH')}</h4><div class="tiers" id="tiers">${all.map(x=>{const pc=per(x),sv=Math.round((1-pc/base)*100);return `<button class="tier ${tier==x.q?'on':''}" onclick="setTier(${x.q})"><b>${x.q?x.q+' '+T('pcsS'):T('tierFull')+(x.n?' · '+x.n+' '+T('pcsS'):'')}</b><span>${money(x.p)}</span><small>${money(Math.round(pc*100)/100)}${T('perPc')}${sv>0?` · −${sv}%`:''}</small></button>`}).join('')}</div></div>`}
function setTier(q){tier=q;document.querySelectorAll('#tiers .tier').forEach(b=>b.classList.toggle('on',b.getAttribute('onclick')==='setTier('+q+')'));upd()}
function dotsUpd(){const s=$('#slides');const i=Math.round(s.scrollLeft/s.clientWidth);document.querySelectorAll('#dots i').forEach((d,j)=>d.classList.toggle('on',j===i));$('#cnt').textContent=(i+1)+' / '+galN()}
function galN(){return curPhotos().length+((cur&&cur.videos)||[]).length}
function playV(id){const z=$('#zoom');let f=$('#zoomVid');if(!f){f=document.createElement('iframe');f.id='zoomVid';f.allow='autoplay; fullscreen';f.setAttribute('allowfullscreen','');z.appendChild(f)}$('#zoomImg').style.display='none';f.style.display='block';f.src='https://drive.google.com/file/d/'+id+'/preview';z.classList.add('on')}
function zoom(n){const f=$('#zoomVid');if(f){f.src='about:blank';f.style.display='none'}$('#zoomImg').style.display='';$('#zoomImg').src=img(n);$('#zoom').classList.add('on')}
function addCart(){const t=tiersOf(cur)?tier:0;const c=cart.find(x=>x.id===cur.id&&x.base===sel.base&&x.accent===sel.accent&&(x.t||0)===t);c?c.q+=qty:cart.push({id:cur.id,q:qty,base:sel.base,accent:sel.accent,t});save();badges();renderCart();toast('✓ '+T('added'));}

// ===== cart =====
function badges(){const n=cart.reduce((a,c)=>a+c.q,0);['#b1','#b2'].forEach(b=>{const e=$(b);e.hidden=!n;e.textContent=n})}
const P=id=>PRODUCTS.find(p=>p.id===id);
const subtotal=()=>cart.reduce((a,c)=>a+cprice(c)*c.q,0);
function renderCart(){const box=$('#cartBox');
 if(!cart.length){box.innerHTML=`<div class="empty"><svg width="56" height="56" viewBox="0 0 24 24" fill="none" stroke="#B8925A" stroke-width="1.2"><path d="M6 7h12l-1 13H7L6 7z"/><path d="M9 7a3 3 0 0 1 6 0"/></svg><h3>${T('empty')}</h3><p>${T('emptyP')}</p><br><button class="btn" onclick="go('shop')">${T('goShop')}</button></div>`;return}
 const sub=subtotal();
 box.innerHTML=cart.map((c,i)=>{const p=P(c.id);return `<div class="citem"><div class="th" onclick="openP('${p.id}')">${c.base&&!(p.colors.photo.base===c.base&&p.colors.photo.accent===c.accent)?strands(c.base,c.accent,84,104):`<img src="${img(p.photos[0],1)}" alt="">`}</div><div class="i"><h3>${p.name}</h3><div class="o">${c.base?comboName(c.base,c.accent)+'<br>':''}${[p.type,c.t?c.t+' pcs':(p.pcs?p.pcs+' pcs':''),p.cm?p.cm+' cm':''].filter(Boolean).join(' · ')}</div><div class="r"><div class="qty"><button onclick="cq(${i},-1)">−</button><b>${c.q}</b><button onclick="cq(${i},1)">+</button></div><b>${money(cprice(c)*c.q)}</b></div><button class="rm" onclick="cart.splice(${i},1);save();renderCart();badges()">${T('remove')}</button></div></div>`}).join('')+
 `<div class="sum"><div><span>${T('sub')}</span><span>${money(sub)}</span></div><div><span>${T('shipping')}</span><span class="free">${T('free')}</span></div><div class="g"><span>${T('grand')}</span><span>${money(sub)}</span></div>${LANGS[L].c==='EUR'?`<div class="approx" style="justify-content:flex-end">${usd(sub)} · ${T('approx')}</div>`:''}</div>
 <div class="pay"><button class="btn wide" onclick="location.hash='#/checkout'">${T('checkout')}</button><div class="paypal4" style="justify-content:center">${T('p4').replace('{p}',money(Math.round(sub/4)))}</div><div class="paycards" style="justify-content:center">${payBadges()}</div><div class="secure">🔒 ${T('secure')}</div></div>`;}
function cq(i,d){cart[i].q=Math.max(1,cart[i].q+d);save();renderCart();badges()}

// ===== checkout =====
const FIELDS=[['name',1],['email',1],['phone',0],['country',1],['city',1],['zip',1],['address',1],['note',0]];
let fd=ls.get('form',{});
function renderCheckout(){if(!cart.length){location.hash='#/cart';return}
 const f=(k,req,type='text')=>`<label>${T(k)}${req?' *':''}</label><input id="f-${k}" type="${type}" value="${(fd[k]||'').replace(/"/g,'&quot;')}" oninput="fd['${k}']=this.value;ls.set('form',fd)" ${k==='email'?'autocomplete="email"':k==='name'?'autocomplete="name"':k==='country'?'autocomplete="country-name"':k==='zip'?'autocomplete="postal-code"':k==='address'?'autocomplete="street-address"':k==='city'?'autocomplete="address-level2"':''}>`;
 const sub=subtotal();
 $('#p-checkout').innerHTML=`<button class="back" onclick="location.hash='#/cart'"><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="m15 18-6-6 6-6"/></svg>${T('cart')}</button>
 <div class="ptitle">${T('checkoutT')}</div>
 <div class="osum">${cart.map(c=>`<div><span>${P(c.id).name}${c.t?' · '+c.t+' pcs':''} × ${c.q}${c.base?`<br><small style="color:var(--muted)">${comboName(c.base,c.accent)}</small>`:''}</span><span>${usd(cprice(c)*c.q)}</span></div>`).join('')}<div><span>${T('shipping')}</span><span>${T('free')}</span></div><div class="g"><span>${T('grand')}</span><span>${usd(sub)}</span></div></div>
 <div class="form">${f('name',1)}${f('email',1,'email')}${f('phone',0,'tel')}${f('country',1)}<div class="two"><div>${f('city',1)}</div><div>${f('zip',1)}</div></div>${f('address',1)}
 <label>${T('note')}</label><textarea id="f-note" oninput="fd.note=this.value;ls.set('form',fd)">${fd.note||''}</textarea>
 <label>${T('contactBy')}</label><div class="chan">${chans().map(c=>`<button class="${chan===c[0]?'on':''}" onclick="chan='${c[0]}';renderCheckout()">${c[1]}</button>`).join('')}</div>
 <div class="note" style="margin:14px 0 0">${T('payInfo')}</div>
 <div class="err" id="err"></div>
 <button class="btn wide" id="payBtn" onclick="placeOrder()">${T('sendOrder')} · ${usd(sub)}</button>
 <div class="paycards" style="justify-content:center;margin-top:10px">${payBadges()}</div>
 <div class="secure">🔒 ${T('secure')}</div><br></div>`;}
function payBadges(){return ['VISA','Mastercard','PayPal'].map(x=>`<span class="pb">${x}</span>`).join('')}
function chans(){const c=[];if(CONFIG.telegram)c.push(['tg','Telegram']);if(CONFIG.whatsapp)c.push(['wa','WhatsApp']);if(CONFIG.instagram)c.push(['ig','Instagram']);return c}
function dmUrl(text){if(chan==='wa'&&CONFIG.whatsapp)return `https://wa.me/${CONFIG.whatsapp}?text=${encodeURIComponent(text)}`;if(chan==='ig'&&CONFIG.instagram)return `https://ig.me/m/${CONFIG.instagram}`;return `https://t.me/${CONFIG.telegram}?text=${encodeURIComponent(text)}`}
function reopenChat(){const lo=ls.get('lastOrder',null);if(!lo)return;chan=lo.chan;if(chan==='ig'){try{navigator.clipboard.writeText(lo.text)}catch(e){}}window.open(dmUrl(lo.text),'_blank')}
function placeOrder(){
 for(const [k,req] of FIELDS){const v=($('#f-'+k).value||'').trim();fd[k]=v;if(req&&!v){$('#err').textContent=T('fill');$('#f-'+k).focus();return}}
 if(!/^\S+@\S+\.\S+$/.test(fd.email)){$('#err').textContent=T('fill');$('#f-email').focus();return}
 ls.set('form',fd);
 const sub=subtotal(),no='CB'+Date.now().toString(36).toUpperCase().slice(-6);
 const items=cart.map(c=>({name:P(c.id).name+(c.t?` (${c.t} pcs)`:''),q:c.q,price:cprice(c),colors:c.base?`${CN_en('base',c.base)} + ${CN_en('accent',c.accent)} accents`:''}));
 const lines=[`Hi Daria! 🛍 ${I.en.orderMsg} · ${no}`,'',...items.map(i=>`• ${i.name} × ${i.q} — ${usd(i.price*i.q)}${i.colors?`\n   Colours: ${i.colors}`:''}`),`Total: ${usd(sub)} (free shipping)`,'',`Name: ${fd.name}`,`Email: ${fd.email}`,fd.phone?`Phone: ${fd.phone}`:'',`Address: ${fd.address}, ${fd.city} ${fd.zip}, ${fd.country}`,fd.note?`Comment: ${fd.note}`:'',`Language: ${LANGS[L].n}`].filter(x=>x!=='');
 const text=lines.join('\n');
 if(chan==='ig'){try{navigator.clipboard.writeText(text)}catch(e){}}
 window.open(dmUrl(text),'_blank');
 // backup copy of the order by email (works once the server allows it)
 if(CONFIG.tryonUrl){try{fetch(CONFIG.tryonUrl,{method:'POST',keepalive:true,headers:{'Content-Type':'text/plain;charset=utf-8'},body:JSON.stringify({action:'order',cid:clientId(),no,total:sub,email:fd.email,name:fd.name,text})}).catch(()=>{})}catch(e){}}
 ls.set('lastOrder',{no,text,chan});ls.set('pending',{no,at:Date.now()});
 location.hash='#/thanks';}
function customOrder(){const url=CONFIG.whatsapp?`https://wa.me/${CONFIG.whatsapp}?text=${encodeURIComponent(T('custMsg'))}`:`https://t.me/${CONFIG.telegram}?text=${encodeURIComponent(T('custMsg'))}`;window.open(url,'_blank')}

// ===== saved =====
function toggleSave(id){saved.has(id)?(saved.delete(id),toast(T('unsaved'))):(saved.add(id),toast('♥ '+T('saved')));save();renderGrid();renderSaved();document.querySelectorAll('.gal .heart').forEach(h=>h.classList.toggle('on',saved.has(id)))}
function renderSaved(){const l=PRODUCTS.filter(p=>saved.has(p.id));$('#savedBox').innerHTML=l.length?`<div class="grid" style="margin-top:10px">${l.map(card).join('')}</div>`:`<div class="empty"><svg width="56" height="56" viewBox="0 0 24 24" fill="none" stroke="#B8925A" stroke-width="1.2"><path d="M12 20s-7-4.4-7-10a4 4 0 0 1 7-2.6A4 4 0 0 1 19 10c0 5.6-7 10-7 10z"/></svg><h3>${T('noSaved')}</h3><p>${T('noSavedP')}</p></div>`}

// ===== router =====
function show(id,tabKey){document.querySelectorAll('.page').forEach(p=>p.classList.toggle('on',p.id==='p-'+id));
 $('#tab').style.display=(id==='product'||id==='checkout')?'none':'flex';
 document.querySelectorAll('nav.tab button').forEach(b=>b.classList.toggle('on',b.dataset.go===(tabKey||id)));}
function route(){const h=location.hash.replace(/^#\/?/,'');const [a,b]=h.split('/');
 if(a==='set'&&P(b)){if(!cur||cur.id!==b){qty=1;cur=P(b);sel=cur.colors?{...cur.colors.photo}:{};tier=tiersOf(cur)&&!cur.pcs?cur.tiers[0].q:0}if(pick&&cur.colors){sel={...pick};pick=null}renderP();show('product');scrollTo(0,0);document.title=cur.name+' — CRAFT.BRAIDS';return}
 document.title='CRAFT.BRAIDS — Handmade braids & dreads';
 if(a==='cart'){renderCart();show('cart')}
 else if(a==='saved'){renderSaved();show('saved')}
 else if(a==='checkout'){renderCheckout();show('checkout')}
 else if(a==='thanks'){if(ls.get('pending',null)){cart=[];save();badges();renderCart();ls.set('pending',null)}const lo=ls.get('lastOrder',null);$('#doneExtra').innerHTML=lo?`${lo.chan==='ig'?`<div class="note" style="margin:0 0 12px">${T('igNote')}</div>`:''}<button class="btn" style="margin-bottom:10px" onclick="reopenChat()">${T('again')}</button><br>`:'';show('done')}
 else if(a==='guide'&&hasGuide()){renderGuide();show('guide','home')}
 else if(a==='shop'){show('home','shop');setTimeout(()=>$('#chips').scrollIntoView({behavior:'smooth'}),30);return}
 else show('home');
 scrollTo(0,0)}
function go(id){location.hash=id==='home'?'#/':'#/'+id}
function goBack(){history.length>1?history.back():go('home')}
document.querySelectorAll('nav.tab button').forEach(b=>b.onclick=()=>go(b.dataset.go));
addEventListener('hashchange',route);

// ===== misc =====
function toast(m){const t=$('#toast');t.textContent=m;t.classList.add('on');clearTimeout(t._t);t._t=setTimeout(()=>t.classList.remove('on'),1800)}
function openLang(){$('#langList').innerHTML=Object.entries(LANGS).map(([k,v])=>`<button class="lrow ${k===L?'on':''}" onclick="setLang('${k}')"><span>${v.n} <small>· ${v.c==='EUR'?'€ EUR':'$ USD'}</small></span></button>`).join('');$('#mask').classList.add('on');$('#sheet').classList.add('on')}
function closeLang(){$('#mask').classList.remove('on');$('#sheet').classList.remove('on')}
function setLang(k){L=k;ls.set('lang',k);closeLang();renderAll();toast(T('langTo'))}
// install
let deferred=null;
const standalone=matchMedia('(display-mode: standalone)').matches||navigator.standalone;
addEventListener('beforeinstallprompt',e=>{e.preventDefault();deferred=e;if(!standalone)$('#install').hidden=false});
if(!standalone&&/iphone|ipad/i.test(navigator.userAgent))$('#install').hidden=false;
function doInstall(){if(deferred){deferred.prompt();deferred=null;$('#install').hidden=true}else toast(T('iosHint'))}
if('serviceWorker' in navigator&&location.protocol==='https:')navigator.serviceWorker.register('sw.js');

