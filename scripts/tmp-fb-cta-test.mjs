const GRAPH = 'https://graph.facebook.com/v21.0';
const PAGE = '1441431622387090';
const token = (process.env.FB_PAGE_ACCESS_TOKEN || '').trim();
const pageId = (process.env.FB_PAGE_ID || '').trim();
const link = 'https://mocqua.com/m/mit-thai-say-gion-fresh-healthy-tet';

function safe(v) {
  let s = typeof v === 'string' ? v : JSON.stringify(v);
  s = String(s ?? '');
  if (token) s = s.split(token).join('***').split(encodeURIComponent(token)).join('***');
  return s.replace(/(access_token|input_token)=[^&\s"]+/gi, '$1=***').replace(/EAA[A-Za-z0-9]+/g, '***');
}
function log(label, data) { console.log(label + ': ' + safe(data)); }

async function api(method, object, { fields, body } = {}) {
  const url = new URL(GRAPH + '/' + object);
  if (fields) url.searchParams.set('fields', fields);
  const res = await fetch(url, {
    method,
    headers: { authorization: 'Bearer ' + token, ...(body ? { 'content-type': 'application/x-www-form-urlencoded' } : {}) },
    body: body ? new URLSearchParams(body) : undefined,
    signal: AbortSignal.timeout(30000),
  });
  const data = await res.json().catch(() => ({}));
  return { ok: res.ok && !data.error, status: res.status, data };
}

const sleep = ms => new Promise(r => setTimeout(r, ms));

async function remove(id) {
  for (let i = 1; i <= 3; i++) {
    try {
      const del = await api('DELETE', encodeURIComponent(id));
      log('DELETE ' + id + ' attempt ' + i, del);
      await sleep(1500);
      const check = await api('GET', encodeURIComponent(id), { fields: 'id,is_published' });
      if (!check.ok && (check.data?.error?.code === 100 || check.data?.error?.code === 803)) {
        log('DELETED confirmed ' + id, check.data.error.message);
        return;
      }
      log('After delete read ' + id, check);
      if (del.ok && del.data?.success === true && i === 3) {
        // Keep checking; do not assume deletion unless readback fails.
      }
    } catch (e) { log('Delete error ' + id, e.message); }
    await sleep(1500);
  }
  throw new Error('Could not confirm deletion of test post ' + id);
}

async function main() {
  if (!token || pageId !== PAGE) throw new Error('Missing token or page is not Mộc Quả');
  const page = await api('GET', PAGE, { fields: 'id,name,username,link' });
  log('Page', page.ok ? page.data : page);
  if (!page.ok) {
    const basic = await api('GET', PAGE, { fields: 'id,name,link' });
    log('Page basic', basic);
    if (!basic.ok || basic.data.id !== PAGE) throw new Error('Cannot verify page');
  } else if (page.data.id !== PAGE) throw new Error('Wrong page');

  const recent = await api('GET', PAGE + '/feed', { fields: 'id,call_to_action,is_published,created_time' });
  log('Existing posts CTA (read only)', recent);

  const variants = [
    { type: 'MESSAGE_PAGE', value: { app_destination: 'MESSENGER' } },
    { type: 'MESSAGE_PAGE', value: { link: 'https://m.me/' + PAGE, app_destination: 'MESSENGER' } },
    { type: 'MESSAGE_PAGE', value: { page: PAGE } },
  ];

  for (let i = 0; i < variants.length; i++) {
    const cta = variants[i];
    const marker = '[Mộc Quả test] Bài ẩn kiểm tra nút nhắn tin ' + (process.env.GITHUB_RUN_ID || 'local') + '-' + (i + 1);
    let id = '';
    let success = false;
    let createdUnknown = false;
    log('Variant ' + (i + 1), cta);
    try {
      try {
        const created = await api('POST', PAGE + '/feed', {
          body: { message: marker, link, published: 'false', call_to_action: JSON.stringify(cta) },
        });
        log('Create', created);
        id = created.data?.id || '';
        if (!id && (created.status >= 500 || created.ok)) createdUnknown = true;
      } catch (e) {
        createdUnknown = true;
        log('Create request failed', e.message);
      }
      if (createdUnknown) {
        await sleep(3000);
        const found = await api('GET', PAGE + '/feed', { fields: 'id,message,is_published' });
        const promoted = await api('GET', PAGE + '/promotable_posts', { fields: 'id,message,is_published' });
        const match = [...(found.data?.data || []), ...(promoted.data?.data || [])].find(p => p.message === marker);
        if (match) id = match.id;
        else throw new Error('Unknown creation result; could not locate test post');
      }
      if (id) {
        await sleep(1500);
        const back = await api('GET', encodeURIComponent(id), { fields: 'id,call_to_action,is_published' });
        log('Read back', back);
        if (back.ok && back.data.is_published !== false) throw new Error('Test post was not confirmed unpublished; deleting and stopping');
        success = back.ok && back.data.is_published === false && back.data.call_to_action?.type === 'MESSAGE_PAGE';
      }
    } finally {
      if (id) await remove(id);
    }
    log('Variant ' + (i + 1) + ' result', success ? 'SUPPORTED' : 'NOT SUPPORTED');
    if (success) break;
  }
}
main().catch(e => { log('ERROR', e.message); process.exitCode = 1; });
