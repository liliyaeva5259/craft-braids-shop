/**
 * craft.braids — AI try-on server (Google Apps Script web app)
 * Script Properties:
 *   GEMINI_API_KEY  — key from aistudio.google.com (required)
 *   MODELS          — optional, comma-separated, e.g. "gemini-3.1-flash-image,gemini-2.5-flash-image"
 *   DAILY_TOTAL     — optional, max try-ons per day for the whole site (default 150)
 *   DAILY_PER_USER  — optional, max try-ons per day per visitor (default 3)
 *   ALLOWED_PHOTO   — optional, URL prefix product photos must start with
 *   ORDER_EMAIL     — optional, where new orders are emailed (default Daria's PayPal email)
 * Selfies are not stored anywhere.
 */
const DEFAULT_MODELS = ['gemini-3-pro-image', 'gemini-3-pro-image-preview', 'gemini-3.1-flash-image'];
const DEFAULT_ALLOWED = 'https://craftbraids.com/,https://www.craftbraids.com/,https://liliyaeva5259.github.io/craft-braids-shop/';

function doGet(e) {
  const a = (e && e.parameter && e.parameter.action) || '';
  if (a === 'products') return json_(publicProducts_());
  return json_({ ok: true, service: 'craft.braids' });
}

function doPost(e) {
  try {
    const req = JSON.parse(e.postData.contents);
    if (req.action === 'order') return order_(req);
    if (req.action === 'subscribe') return subscribe_(req);
    if (String(req.action || '').indexOf('a_') === 0) return admin_(req);
    if (req.action !== 'tryon') return json_({ ok: false, error: 'bad_action' });
    const props = PropertiesService.getScriptProperties();
    const key = props.getProperty('GEMINI_API_KEY');
    if (!key) return json_({ ok: false, error: 'not_configured' });

    // --- validate ---
    const selfie = String(req.selfie || '');
    if (selfie.length < 1000 || selfie.length > 3000000) return json_({ ok: false, error: 'bad_photo' });
    const allowedList = (props.getProperty('ALLOWED_PHOTO') || DEFAULT_ALLOWED).split(',').map(s => s.trim()).filter(String);
    const okUrl = u => (/\.jpg$/.test(u) && allowedList.some(a => u.indexOf(a) === 0)) || /^https:\/\/lh3\.googleusercontent\.com\/d\/[\w-]{20,}(=w\d+)?$/.test(u);
    const photoUrl = String(req.photo || '');
    if (!okUrl(photoUrl)) return json_({ ok: false, error: 'bad_product' });
    const base = clean_(req.base), accent = clean_(req.accent);

    // --- limits ---
    const lim = limit_(props, String(req.cid || 'anon').slice(0, 60));
    if (!lim) return json_({ ok: false, error: 'limit' });

    // --- reference product photo ---
    const ref = UrlFetchApp.fetch(photoUrl, { muteHttpExceptions: true });
    if (ref.getResponseCode() !== 200) return json_({ ok: false, error: 'ref_fetch' });
    const refB64 = Utilities.base64Encode(ref.getBlob().getBytes());
    // optional close-up of the set (same folder, listed by the site)
    let ref2B64 = null;
    const photo2 = String(req.photo2 || '');
    if (okUrl(photo2)) {
      const r2 = UrlFetchApp.fetch(photo2, { muteHttpExceptions: true });
      if (r2.getResponseCode() === 200) ref2B64 = Utilities.base64Encode(r2.getBlob().getBytes());
    }
    const ratio = ['1:1', '3:4', '4:5', '2:3', '9:16', '4:3', '3:2', '16:9'].indexOf(req.ratio) >= 0 ? req.ratio : '3:4';

    const prompt =
      'You are a professional hair photo retoucher doing a virtual try-on for a hair extensions shop.\n' +
      'IMAGE 1 = the customer (selfie). IMAGE 2' + (ref2B64 ? ' and IMAGE 3 show' : ' shows') + ' the product: a handmade set of synthetic braids and dreadlocks.\n' +
      'TASK: produce a new photorealistic photo of the SAME customer from IMAGE 1 wearing this braids & dreadlocks set, installed on her head.\n' +
      'HAIR: replace her current hairstyle completely with the set — many thin box braids, soft dreadlocks and a few wavy loose strands, ' +
      'parted naturally, growing from the scalp with a realistic hairline and roots, falling over the shoulders to about waist length, ' +
      'with small decorations (thread wraps, little beads, gold rings) like in the product photo. Realistic volume, strand texture and shine.\n' +
      'COLOURS: main colour of the set = ' + base + '. Accent strands = ' + accent + ', woven through evenly (about one strand in five), clearly visible.\n' +
      'KEEP UNCHANGED: her face and identity (exact facial features, eyes, nose, lips, skin tone, freckles, makeup), expression, head angle, body, clothes, background, lighting and camera framing of IMAGE 1. ' +
      'Do not beautify or change the face. Do not change the background. No text, no watermark. High detail, sharp, natural photo quality.';

    const body = {
      contents: [{ parts: [
        { text: prompt },
        { inline_data: { mime_type: 'image/jpeg', data: selfie } },
        { inline_data: { mime_type: 'image/jpeg', data: refB64 } }
      ].concat(ref2B64 ? [{ inline_data: { mime_type: 'image/jpeg', data: ref2B64 } }] : []) }],
      generationConfig: { responseModalities: ['IMAGE'], imageConfig: { aspectRatio: ratio, imageSize: '2K' } }
    };

    const models = (props.getProperty('MODELS') || DEFAULT_MODELS.join(',')).split(',').map(s => s.trim()).filter(String);
    let lastErr = '';
    for (const m of models) {
      const r = UrlFetchApp.fetch('https://generativelanguage.googleapis.com/v1beta/models/' + m + ':generateContent', {
        method: 'post', contentType: 'application/json', payload: JSON.stringify(body),
        headers: { 'x-goog-api-key': key }, muteHttpExceptions: true
      });
      const code = r.getResponseCode();
      if (code === 404 || code === 400 && /not found|not supported/i.test(r.getContentText())) { lastErr = m + ':' + code; continue; }
      if (code !== 200) { lastErr = m + ':' + code + ':' + r.getContentText().slice(0, 200); break; }
      const j = JSON.parse(r.getContentText());
      const parts = (((j.candidates || [])[0] || {}).content || {}).parts || [];
      const img = parts.filter(p => (p.inlineData || p.inline_data) && !p.thought).pop() || parts.find(p => p.inlineData || p.inline_data);
      if (img) {
        const d = img.inlineData || img.inline_data;
        return json_({ ok: true, image: d.data, mime: d.mimeType || d.mime_type || 'image/png', left: lim.left });
      }
      lastErr = m + ':no_image';
      break;
    }
    refund_(props, String(req.cid || 'anon').slice(0, 60));
    console.warn('tryon failed: ' + lastErr);
    return json_({ ok: false, error: 'ai_failed' });
  } catch (err) {
    console.error(err);
    return json_({ ok: false, error: 'server' });
  }
}

function clean_(s) { return String(s || '').replace(/[^\w\s\-]/g, '').slice(0, 40); }

function limit_(props, cid) {
  const lock = LockService.getScriptLock(); lock.waitLock(10000);
  try {
    const day = Utilities.formatDate(new Date(), 'Etc/UTC', 'yyyyMMdd');
    const cache = CacheService.getScriptCache();
    const maxTotal = +(props.getProperty('DAILY_TOTAL') || 100), maxUser = +(props.getProperty('DAILY_PER_USER') || 3);
    const tk = 'T' + day, uk = 'U' + day + cid;
    const total = +(props.getProperty(tk) || 0), user = +(cache.get(uk) || 0);
    if (total >= maxTotal || user >= maxUser) return null;
    props.setProperty(tk, String(total + 1));
    cache.put(uk, String(user + 1), 21600);
    // clean old day counters
    props.getKeys().forEach(k => { if (/^T\d{8}$/.test(k) && k !== tk) props.deleteProperty(k); });
    return { left: maxUser - user - 1 };
  } finally { lock.releaseLock(); }
}
function refund_(props, cid) {
  const day = Utilities.formatDate(new Date(), 'Etc/UTC', 'yyyyMMdd');
  const cache = CacheService.getScriptCache(), uk = 'U' + day + cid, tk = 'T' + day;
  cache.put(uk, String(Math.max(0, +(cache.get(uk) || 1) - 1)), 21600);
  props.setProperty(tk, String(Math.max(0, +(props.getProperty(tk) || 1) - 1)));
}
function json_(o) { return ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON); }

/** Run once from the editor to check the key works (no image is generated). */
function testKey() {
  const key = PropertiesService.getScriptProperties().getProperty('GEMINI_API_KEY');
  const r = UrlFetchApp.fetch('https://generativelanguage.googleapis.com/v1beta/models?pageSize=200', { headers: { 'x-goog-api-key': key }, muteHttpExceptions: true });
  const names = (JSON.parse(r.getContentText()).models || []).map(m => m.name).filter(n => /image/.test(n));
  console.log(r.getResponseCode(), names.join(', '));
}

/** Debug: one real generation with the product photo, logs the raw answer. */
function testTryon() {
  const key = PropertiesService.getScriptProperties().getProperty('GEMINI_API_KEY');
  const img = Utilities.base64Encode(UrlFetchApp.fetch('https://liliyaeva5259.github.io/craft-braids-shop/img/ff-1-s.jpg').getBlob().getBytes());
  const body = { contents: [{ parts: [{ text: 'Change the colour of the braids to warm golden blonde with pink accent strands. Keep everything else identical.' }, { inline_data: { mime_type: 'image/jpeg', data: img } }] }], generationConfig: { responseModalities: ['IMAGE'], imageConfig: { imageSize: '2K' } } };
  const r = UrlFetchApp.fetch('https://generativelanguage.googleapis.com/v1beta/models/' + DEFAULT_MODELS[0] + ':generateContent', { method: 'post', contentType: 'application/json', payload: JSON.stringify(body), headers: { 'x-goog-api-key': key }, muteHttpExceptions: true });
  console.log(r.getResponseCode(), r.getContentText().replace(/"data":\s*"[^"]{100,}"/g, '"data":"<image>"').slice(0, 1500));
}


/* ================================================================
 * SHOP: products, photos, orders, subscribers, owner cabinet
 * Script Properties (created by setupShop):
 *   SHEET_ID   — Google Sheet «craft.braids — магазин»
 *   FOLDER_ID  — Drive folder with product photos (public by link)
 *   ADMIN_KEY  — secret key from Daria's personal cabinet link
 * ================================================================ */
const LANGS_ = ['en', 'ru', 'fr', 'de', 'es'];

function sheet_(name) {
  const ss = SpreadsheetApp.openById(PropertiesService.getScriptProperties().getProperty('SHEET_ID'));
  return ss.getSheetByName(name);
}

/** Run ONCE from the editor: creates the sheet, photo folder, admin key and copies the current products from the site. */
function setupShop() {
  const props = PropertiesService.getScriptProperties();
  if (!props.getProperty('SHEET_ID')) {
    const ss = SpreadsheetApp.create('craft.braids — магазин (товары, заказы, подписки)');
    const p = ss.getSheets()[0]; p.setName('Товары'); p.appendRow(['id', 'json', 'pos', 'hidden', 'updated']);
    ss.insertSheet('Заказы').appendRow(['дата', 'номер', 'имя', 'email', 'сумма $', 'текст заказа']);
    ss.insertSheet('Подписки').appendRow(['дата', 'email', 'язык']);
    props.setProperty('SHEET_ID', ss.getId());
  }
  if (!props.getProperty('FOLDER_ID')) {
    const f = DriveApp.createFolder('craft.braids — фото товаров');
    f.setSharing(DriveApp.Access.ANYONE_WITH_LINK, DriveApp.Permission.VIEW);
    props.setProperty('FOLDER_ID', f.getId());
  }
  if (!props.getProperty('ADMIN_KEY')) props.setProperty('ADMIN_KEY', Utilities.getUuid().replace(/-/g, '') + Utilities.getUuid().replace(/-/g, '').slice(0, 8));
  const sh = sheet_('Товары');
  if (sh.getLastRow() < 2) {
    const src = UrlFetchApp.fetch('https://craftbraids.com/products.js?v=' + Date.now()).getContentText();
    const list = new Function('localStorage', 'window', src + ';return PRODUCTS;')({ getItem: function () { return null; } }, {});
    list.forEach((p, i) => sh.appendRow([p.id, JSON.stringify(p), i + 1, '', new Date()]));
  }
  CacheService.getScriptCache().remove('P');
  console.log('Sheet: https://docs.google.com/spreadsheets/d/' + props.getProperty('SHEET_ID'));
  console.log('Cabinet link: https://craftbraids.com/admin.html#k=' + props.getProperty('ADMIN_KEY'));
}

function readProducts_() {
  const sh = sheet_('Товары'), n = sh.getLastRow();
  if (n < 2) return [];
  return sh.getRange(2, 1, n - 1, 5).getValues().filter(r => r[0]).map((r, i) => {
    const p = JSON.parse(r[1]); p.hidden = !!r[3]; p._pos = r[2] === '' || r[2] === null ? i + 1 : +r[2]; p._row = i + 2; return p;
  }).sort((a, b) => a._pos - b._pos);
}

function publicProducts_() {
  const cache = CacheService.getScriptCache(), c = cache.get('P');
  if (c) return JSON.parse(c);
  const props = PropertiesService.getScriptProperties();
  if (!props.getProperty('SHEET_ID')) return { ok: false, error: 'not_setup' };
  const list = readProducts_().filter(p => !p.hidden).map(p => { delete p.hidden; delete p._pos; delete p._row; return p; });
  const out = { ok: true, products: list, v: Date.now() };
  try { cache.put('P', JSON.stringify(out), 600); } catch (e) {}
  return out;
}

/* ---------- orders & subscribers (from the website) ---------- */
function order_(req) {
  const cid = String(req.cid || 'anon').slice(0, 60);
  const cache = CacheService.getScriptCache(), k = 'O' + cid, n = +(cache.get(k) || 0);
  if (n >= 10) return json_({ ok: false, error: 'limit' });
  cache.put(k, String(n + 1), 21600);
  if (!PropertiesService.getScriptProperties().getProperty('SHEET_ID')) return json_({ ok: false, error: 'not_setup' });
  sheet_('Заказы').appendRow([new Date(), String(req.no || '').replace(/[^\w]/g, '').slice(0, 20), String(req.name || '').slice(0, 80),
    String(req.email || '').slice(0, 120), +req.total || 0, String(req.text || '').slice(0, 5000)]);
  return json_({ ok: true });
}

function subscribe_(req) {
  const email = String(req.email || '').trim().toLowerCase().slice(0, 120);
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return json_({ ok: false, error: 'bad_email' });
  const cache = CacheService.getScriptCache(), k = 'S' + String(req.cid || 'anon').slice(0, 60), n = +(cache.get(k) || 0);
  if (n >= 5) return json_({ ok: false, error: 'limit' });
  cache.put(k, String(n + 1), 21600);
  const sh = sheet_('Подписки'), last = sh.getLastRow();
  const have = last > 1 ? sh.getRange(2, 2, last - 1, 1).getValues().some(r => r[0] === email) : false;
  if (!have) sh.appendRow([new Date(), email, String(req.lang || '').slice(0, 5)]);
  return json_({ ok: true });
}

/* ---------- owner cabinet ---------- */
function admin_(req) {
  const key = PropertiesService.getScriptProperties().getProperty('ADMIN_KEY');
  if (!key || String(req.key || '') !== key) { Utilities.sleep(800); return json_({ ok: false, error: 'auth' }); }
  const lock = LockService.getScriptLock();
  switch (req.action) {
    case 'a_ping': return json_({ ok: true });
    case 'a_list': return json_({ ok: true, products: readProducts_().map(p => { delete p._row; return p; }) });
    case 'a_upload': {
      const b64 = String(req.data || '');
      if (b64.length < 1000 || b64.length > 6000000) return json_({ ok: false, error: 'bad_photo' });
      const folder = DriveApp.getFolderById(PropertiesService.getScriptProperties().getProperty('FOLDER_ID'));
      const name = String(req.name || 'photo').replace(/[^\w\-]/g, '').slice(0, 60) + '-' + Date.now() + '.jpg';
      const file = folder.createFile(Utilities.newBlob(Utilities.base64Decode(b64), 'image/jpeg', name));
      file.setSharing(DriveApp.Access.ANYONE_WITH_LINK, DriveApp.Permission.VIEW);
      return json_({ ok: true, url: 'https://lh3.googleusercontent.com/d/' + file.getId() });
    }
    case 'a_vstart': {
      const size = +req.size || 0, mime = /^video\/[\w.+-]+$/.test(req.mime || '') ? req.mime : 'video/mp4';
      if (size < 1000 || size > 400 * 1024 * 1024) return json_({ ok: false, error: 'bad_size' });
      const ext = (mime.split('/')[1] || 'mp4').replace('quicktime', 'mov');
      const r = UrlFetchApp.fetch('https://www.googleapis.com/upload/drive/v3/files?uploadType=resumable&fields=id', {
        method: 'post', contentType: 'application/json; charset=UTF-8', muteHttpExceptions: true,
        headers: { Authorization: 'Bearer ' + ScriptApp.getOAuthToken(), 'X-Upload-Content-Type': mime, 'X-Upload-Content-Length': String(size) },
        payload: JSON.stringify({ name: 'video-' + Date.now() + '.' + ext, parents: [PropertiesService.getScriptProperties().getProperty('FOLDER_ID')] })
      });
      const h = r.getAllHeaders(), loc = h.Location || h.location;
      if (!loc) return json_({ ok: false, error: 'start_' + r.getResponseCode() });
      const uid = Utilities.getUuid();
      CacheService.getScriptCache().put('V' + uid, JSON.stringify({ loc: loc, size: size }), 21600);
      return json_({ ok: true, uid: uid, chunk: 4 * 1024 * 1024 });
    }
    case 'a_vchunk': {
      const s = JSON.parse(CacheService.getScriptCache().get('V' + req.uid) || 'null');
      if (!s) return json_({ ok: false, error: 'expired' });
      const bytes = Utilities.base64Decode(String(req.data || '')), start = +req.start || 0, end = start + bytes.length - 1;
      const r = UrlFetchApp.fetch(s.loc, { method: 'put', payload: bytes, muteHttpExceptions: true, headers: { 'Content-Range': 'bytes ' + start + '-' + end + '/' + s.size } });
      const code = r.getResponseCode();
      if (code === 308) return json_({ ok: true, done: false });
      if (code === 200 || code === 201) {
        const id = JSON.parse(r.getContentText()).id;
        DriveApp.getFileById(id).setSharing(DriveApp.Access.ANYONE_WITH_LINK, DriveApp.Permission.VIEW);
        CacheService.getScriptCache().remove('V' + req.uid);
        return json_({ ok: true, done: true, id: id });
      }
      return json_({ ok: false, error: 'chunk_' + code + ':' + r.getContentText().slice(0, 120) });
    }
    case 'a_save': {
      lock.waitLock(20000);
      try {
        const p = cleanProduct_(req.product || {}, !!req.translate);
        const sh = sheet_('Товары'), all = readProducts_(), ex = all.find(x => x.id === p.id);
        if (ex) {
          if (req.hidden !== undefined) p.hidden = !!req.hidden; else p.hidden = ex.hidden;
          sh.getRange(ex._row, 2, 1, 4).setValues([[JSON.stringify(stripMeta_(p)), ex._pos, p.hidden ? 'скрыт' : '', new Date()]]);
        } else {
          const pos = req.first ? Math.min.apply(null, all.map(x => x._pos).concat([1])) - 1 : all.length + 1;
          sh.appendRow([p.id, JSON.stringify(stripMeta_(p)), pos, req.hidden ? 'скрыт' : '', new Date()]);
        }
        CacheService.getScriptCache().remove('P');
        return json_({ ok: true, product: p });
      } finally { lock.releaseLock(); }
    }
    case 'a_hide': case 'a_delete': {
      lock.waitLock(20000);
      try {
        const sh = sheet_('Товары'), ex = readProducts_().find(x => x.id === req.id);
        if (!ex) return json_({ ok: false, error: 'not_found' });
        if (req.action === 'a_delete') sh.deleteRow(ex._row); else sh.getRange(ex._row, 4).setValue(req.hidden ? 'скрыт' : '');
        CacheService.getScriptCache().remove('P');
        return json_({ ok: true });
      } finally { lock.releaseLock(); }
    }
    case 'a_order': {
      lock.waitLock(20000);
      try {
        const ids = (req.ids || []).map(String), sh = sheet_('Товары');
        readProducts_().forEach(p => { const i = ids.indexOf(p.id); sh.getRange(p._row, 3).setValue(i < 0 ? 999 : i + 1); });
        CacheService.getScriptCache().remove('P');
        return json_({ ok: true });
      } finally { lock.releaseLock(); }
    }
    case 'a_orders': case 'a_subs': {
      const sh = sheet_(req.action === 'a_orders' ? 'Заказы' : 'Подписки'), n = sh.getLastRow();
      const rows = n > 1 ? sh.getRange(2, 1, n - 1, sh.getLastColumn()).getValues() : [];
      return json_({ ok: true, rows: rows.reverse().slice(0, 300).map(r => r.map(v => v instanceof Date ? v.toISOString() : v)) });
    }
    case 'a_translate': {
      const t = String(req.text || '').slice(0, 5000);
      const out = {}; ['en', 'fr', 'de', 'es'].forEach(l => out[l] = tr_(t, l));
      return json_({ ok: true, text: out });
    }
  }
  return json_({ ok: false, error: 'bad_action' });
}

function stripMeta_(p) { const o = JSON.parse(JSON.stringify(p)); delete o.hidden; delete o._pos; delete o._row; return o; }
function tr_(t, to) { if (!t) return ''; try { return LanguageApp.translate(t, '', to); } catch (e) { return t; } }
function hasCyr_(t) { return /[а-яё]/i.test(t || ''); }

/** Validates a product from the cabinet; with translate=true fills en/fr/de/es from the Russian text. */
function cleanProduct_(p, translate) {
  const num = (v, d) => { const n = parseFloat(String(v).replace(',', '.')); return isFinite(n) && n >= 0 ? Math.round(n * 10) / 10 : d; };
  const str = (v, n) => String(v == null ? '' : v).slice(0, n);
  let name = str(p.name, 80).trim() || 'New set';
  const nameRu = hasCyr_(name) ? name : str(p.nameRu, 80);
  if (hasCyr_(name)) name = tr_(name, 'en');
  const id = /^[a-z0-9-]{2,60}$/.test(p.id || '') ? p.id :
    (name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 40) || 'set') + '-' + Utilities.getUuid().slice(0, 4);
  const photos = (p.photos || []).map(String).filter(u => /^https:\/\/lh3\.googleusercontent\.com\/d\/[\w-]+$/.test(u) || /^[a-z]{1,4}-\d{1,2}$/.test(u)).slice(0, 12);
  const refs = (p.tryonRefs || []).map(String).filter(u => photos.indexOf(u) >= 0).slice(0, 2);
  const tags = (p.tags || []).map(String).filter(t => ['de', 'braids', 'dreads', 'boho', 'acc'].indexOf(t) >= 0);
  const out = {
    id: id, name: name, price: num(p.price, 0), old: num(p.old, 0), isNew: !!p.isNew,
    stock: p.stock === 'mto' ? 'mto' : 'in', type: str(p.type, 20) || 'DE',
    pcs: num(p.pcs, 0), weight: num(p.weight, 0), cm: num(p.cm, 0), inch: Math.round(num(p.cm, 0) / 2.54 * 2) / 2,
    tags: tags, photos: photos, tryonRefs: refs.length ? refs : photos.slice(0, 2),
    videos: (p.videos || []).map(String).filter(v => /^[\w-]{20,80}$/.test(v)).slice(0, 4),
    tiers: (p.tiers || []).map(t => ({ q: Math.round(num(t.q, 0)), p: num(t.p, 0) })).filter(t => t.q > 0 && t.p > 0).sort((a, b) => a.q - b.q).slice(0, 8),
    text: {}
  };
  if (out.stock === 'mto') out.weeks = str(p.weeks, 10) || '2–3';
  if (nameRu) out.nameRu = nameRu;
  // keep colour picker data of hand-made products untouched
  ['colors', 'variantPhotos'].forEach(k => { if (p[k]) out[k] = p[k]; });
  const src = p.text || {};
  LANGS_.forEach(l => {
    const t = src[l] || {};
    out.text[l] = { desc: str(t.desc, 3000), inside: (t.inside || []).map(x => str(x, 200)).filter(String).slice(0, 15) };
  });
  if (translate && out.text.ru.desc) {
    const block = out.text.ru.desc + '\n§§\n' + out.text.ru.inside.join('\n');
    ['en', 'fr', 'de', 'es'].forEach(l => {
      const t = tr_(block, l).split(/\n?\s*§§\s*\n?/);
      out.text[l] = { desc: (t[0] || '').trim(), inside: (t[1] || '').split('\n').map(s => s.trim()).filter(String) };
    });
  }
  if (!out.text.en.desc) out.text.en = out.text.ru;
  const colorsRu = str(p.colorsRu, 120);
  if (colorsRu) { out.colorsRu = colorsRu; const en = hasCyr_(colorsRu) ? tr_(colorsRu, 'en') : colorsRu; out.tryColors = { base: en.split(/,| with | and /)[0].trim(), accent: (en.split(/,| with | and /).slice(1).join(', ').trim() || 'matching') }; }
  else if (p.tryColors) out.tryColors = p.tryColors;
  else out.tryColors = { base: 'natural', accent: 'matching' };
  return out;
}
