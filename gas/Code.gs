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

function doGet() {
  return json_({ ok: true, service: 'craft.braids try-on' });
}

function doPost(e) {
  try {
    const req = JSON.parse(e.postData.contents);
    if (req.action === 'order') return order_(req);
    if (req.action !== 'tryon') return json_({ ok: false, error: 'bad_action' });
    const props = PropertiesService.getScriptProperties();
    const key = props.getProperty('GEMINI_API_KEY');
    if (!key) return json_({ ok: false, error: 'not_configured' });

    // --- validate ---
    const selfie = String(req.selfie || '');
    if (selfie.length < 1000 || selfie.length > 3000000) return json_({ ok: false, error: 'bad_photo' });
    const allowedList = (props.getProperty('ALLOWED_PHOTO') || DEFAULT_ALLOWED).split(',').map(s => s.trim()).filter(String);
    const okUrl = u => /\.jpg$/.test(u) && allowedList.some(a => u.indexOf(a) === 0);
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

/** New order from the website → email to Daria (reply goes straight to the customer). */
function order_(req) {
  const props = PropertiesService.getScriptProperties();
  const to = props.getProperty('ORDER_EMAIL') || 'kdara4551@gmail.com';
  const cid = String(req.cid || 'anon').slice(0, 60);
  const cache = CacheService.getScriptCache(), k = 'O' + cid, n = +(cache.get(k) || 0);
  if (n >= 10) return json_({ ok: false, error: 'limit' });
  cache.put(k, String(n + 1), 21600);
  const email = String(req.email || '').slice(0, 120);
  const no = String(req.no || '').replace(/[^\w]/g, '').slice(0, 20);
  const text = String(req.text || '').slice(0, 5000);
  const total = +req.total || 0;
  MailApp.sendEmail({
    to: to,
    replyTo: /^\S+@\S+\.\S+$/.test(email) ? email : undefined,
    subject: '🛍 craft.braids — new order ' + no + ' · $' + total,
    body: text + '\n\n— The customer is now being sent to PayPal. Check the PayPal payment with invoice number ' + no + ' before shipping.\nReply to this email to write to the customer.',
    name: 'craft.braids shop'
  });
  return json_({ ok: true });
}

/** Run once from the editor to allow sending order emails. */
function testOrderEmail() {
  MailApp.sendEmail(Session.getActiveUser().getEmail(), 'craft.braids — test order email', 'Order emails work.');
}
