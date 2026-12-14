/**
 * craft.braids — AI try-on server (Google Apps Script web app)
 * Script Properties:
 *   GEMINI_API_KEY  — key from aistudio.google.com (required)
 *   MODELS          — optional, comma-separated, e.g. "gemini-3.1-flash-image,gemini-2.5-flash-image"
 *   DAILY_TOTAL     — optional, max try-ons per day for the whole site (default 150)
 *   DAILY_PER_USER  — optional, max try-ons per day per visitor (default 3)
 *   ALLOWED_PHOTO   — optional, URL prefix product photos must start with
 * Selfies are not stored anywhere.
 */
const DEFAULT_MODELS = ['gemini-3.1-flash-image', 'gemini-3.1-flash-image-preview', 'gemini-2.5-flash-image'];
const DEFAULT_ALLOWED = 'https://liliyaeva5259.github.io/craft-braids-shop/';

function doGet() {
  return json_({ ok: true, service: 'craft.braids try-on' });
}

function doPost(e) {
  try {
    const req = JSON.parse(e.postData.contents);
    if (req.action !== 'tryon') return json_({ ok: false, error: 'bad_action' });
    const props = PropertiesService.getScriptProperties();
    const key = props.getProperty('GEMINI_API_KEY');
    if (!key) return json_({ ok: false, error: 'not_configured' });

    // --- validate ---
    const selfie = String(req.selfie || '');
    if (selfie.length < 1000 || selfie.length > 3000000) return json_({ ok: false, error: 'bad_photo' });
    const allowed = props.getProperty('ALLOWED_PHOTO') || DEFAULT_ALLOWED;
    const photoUrl = String(req.photo || '');
    if (photoUrl.indexOf(allowed) !== 0 || !/\.jpg$/.test(photoUrl)) return json_({ ok: false, error: 'bad_product' });
    const base = clean_(req.base), accent = clean_(req.accent);

    // --- limits ---
    const lim = limit_(props, String(req.cid || 'anon').slice(0, 60));
    if (!lim) return json_({ ok: false, error: 'limit' });

    // --- reference product photo ---
    const ref = UrlFetchApp.fetch(photoUrl, { muteHttpExceptions: true });
    if (ref.getResponseCode() !== 200) return json_({ ok: false, error: 'ref_fetch' });
    const refB64 = Utilities.base64Encode(ref.getBlob().getBytes());

    const prompt =
      'Virtual hair try-on. Image 1 is a selfie of a customer. Image 2 shows a handmade set of braids and dreadlocks (extensions). ' +
      'Edit image 1 so the SAME person is wearing this braids & dreadlocks set: long, about waist length, the same mix of thin braids, ' +
      'dreadlocks and wavy loose strands, the same small beads and rings as in image 2. ' +
      'Colours of the set: main colour "' + base + '", with "' + accent + '" accent strands woven through (about one in five strands). ' +
      'Keep her face, facial features, skin tone, expression, pose, clothes, background and lighting exactly the same. ' +
      'Photorealistic, natural result, like a real photo. Do not add text or watermarks.';

    const body = {
      contents: [{ parts: [
        { text: prompt },
        { inline_data: { mime_type: 'image/jpeg', data: selfie } },
        { inline_data: { mime_type: 'image/jpeg', data: refB64 } }
      ] }],
      generationConfig: { responseModalities: ['IMAGE'] }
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
      const img = parts.find(p => p.inlineData || p.inline_data);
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
    const maxTotal = +(props.getProperty('DAILY_TOTAL') || 150), maxUser = +(props.getProperty('DAILY_PER_USER') || 3);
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
