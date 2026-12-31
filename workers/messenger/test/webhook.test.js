import { env, runInDurableObject, evictAllDurableObjects } from 'cloudflare:test';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import worker from '../src/index.js';

async function waitFor(check, timeoutMs = 15000) {
  const end = Date.now() + timeoutMs;
  while (Date.now() < end) {
    if (check()) return;
    await new Promise((r) => setTimeout(r, 200));
  }
  throw new Error('quá thời gian chờ');
}

const SECRET = 'test-app-secret';
const ORIGIN = 'https://mocqua-messenger.test';

async function sign(body, secret = SECRET) {
  const key = await crypto.subtle.importKey('raw', new TextEncoder().encode(secret), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  const digest = await crypto.subtle.sign('HMAC', key, new TextEncoder().encode(body));
  return 'sha256=' + [...new Uint8Array(digest)].map((b) => b.toString(16).padStart(2, '0')).join('');
}

function textEvent(psid, text) {
  return { object: 'page', entry: [{ id: 'PAGE', messaging: [{ sender: { id: psid }, recipient: { id: 'PAGE' }, message: { text } }] }] };
}

function ctxFor() {
  const pending = [];
  return {
    pending,
    ctx: {
      waitUntil(p) { pending.push(p); },
      passThroughOnException() {},
    },
  };
}

async function post(payload, { signature } = {}) {
  const body = JSON.stringify(payload);
  const headers = { 'content-type': 'application/json' };
  const sig = signature === undefined ? await sign(body) : signature;
  if (sig !== null) headers['x-hub-signature-256'] = sig;
  const { ctx, pending } = ctxFor();
  const started = Date.now();
  const res = await worker.fetch(new Request(`${ORIGIN}/webhook/facebook`, { method: 'POST', headers, body }), env, ctx);
  const elapsed = Date.now() - started;
  return { res, pending, elapsed };
}

let calls;
beforeEach(() => {
  calls = { gemini: [], graph: [], telegram: [], catalog: 0 };
  vi.stubGlobal('fetch', async (input, init = {}) => {
    const url = String(input instanceof Request ? input.url : input);
    if (url.includes('generativelanguage.googleapis.com')) {
      calls.gemini.push(JSON.parse(init.body));
      return Response.json({ candidates: [{ content: { parts: [{ text: 'Dạ Mộc Quả nghe đây ạ.' }] } }] });
    }
    if (url.includes('graph.facebook.com')) {
      calls.graph.push(JSON.parse(init.body));
      return Response.json({ recipient_id: 'x', message_id: 'm' });
    }
    if (url.includes('api.telegram.org')) {
      calls.telegram.push(JSON.parse(init.body));
      return Response.json({ ok: true });
    }
    if (url.includes('/api/danh-muc')) {
      calls.catalog += 1;
      return Response.json({ products: [], updated: 'test' });
    }
    throw new Error(`unexpected fetch ${url}`);
  });
});

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('webhook Messenger trên Worker', () => {
  it('GET xác minh đúng token thì trả challenge', async () => {
    const { ctx } = ctxFor();
    const res = await worker.fetch(new Request(`${ORIGIN}/webhook/facebook?hub.mode=subscribe&hub.verify_token=verify-me&hub.challenge=12345`), env, ctx);
    expect(res.status).toBe(200);
    expect(await res.text()).toBe('12345');
  });

  it('GET sai token thì 403', async () => {
    const { ctx } = ctxFor();
    const res = await worker.fetch(new Request(`${ORIGIN}/webhook/facebook?hub.mode=subscribe&hub.verify_token=sai&hub.challenge=12345`), env, ctx);
    expect(res.status).toBe(403);
  });

  it('POST sai chữ ký hoặc thiếu chữ ký thì 403, không xử lý', async () => {
    const bad = await post(textEvent('u-bad', 'xin chào'), { signature: await sign('khác') });
    expect(bad.res.status).toBe(403);
    const missing = await post(textEvent('u-bad', 'xin chào'), { signature: null });
    expect(missing.res.status).toBe(403);
    expect(bad.pending.length + missing.pending.length).toBe(0);
    expect(calls.graph.length).toBe(0);
  });

  it('POST đúng chữ ký trả 200 ngay, chưa chờ Gemini', async () => {
    const { res, pending, elapsed } = await post(textEvent('u-fast', 'xin chào'));
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ ok: true });
    expect(pending.length).toBe(1);
    expect(elapsed).toBeLessThan(1000);
    expect(calls.gemini.length).toBe(0);
    await Promise.all(pending);
    await waitFor(() => calls.graph.some((b) => b.message && b.recipient.id === 'u-fast'));
  });

  it('tin chữ: lưu cụm, alarm tới hạn thì gọi Gemini và trả lời qua Graph', async () => {
    const psid = 'u-reply';
    const { res, pending } = await post(textEvent(psid, 'xoài sấy giá bao nhiêu'));
    expect(res.status).toBe(200);
    await Promise.all(pending);
    const stub = env.CONVERSATIONS.get(env.CONVERSATIONS.idFromName(psid));
    const saved = await runInDurableObject(stub, (_instance, state) => state.storage.get('bursts'));
    expect(Object.keys(saved)).toContain(psid);
    const alarm = await runInDurableObject(stub, (_instance, state) => state.storage.getAlarm());
    expect(alarm).toBeTruthy();

    // Giả lập Durable Object bị thu hồi trước khi tới hạn: cụm tin vẫn còn trong kho.
    // Giả lập Durable Object bị thu hồi: cụm tin vẫn nằm trong kho bền và alarm vẫn được đặt.
    await evictAllDurableObjects();
    await waitFor(() => calls.graph.some((b) => b.message && b.recipient.id === psid));

    expect(calls.gemini.length).toBe(1);
    const texts = calls.graph.filter((b) => b.message && b.recipient.id === psid).map((b) => b.message.text);
    expect(texts.length).toBe(1);
    expect(texts[0]).toContain('Dạ Mộc Quả nghe đây ạ.');
    
    const after = await runInDurableObject(stub, (_instance, state) => state.storage.get('bursts'));
    expect(Object.keys(after || {}).length).toBe(0);
    const state = await runInDurableObject(stub, (_instance, s) => s.storage.get('state'));
    expect(state.history.find(([id]) => id === psid)[1].turns.length).toBe(2);
  });

  it('lịch sử được giữ giữa các lần Durable Object khởi động lại', async () => {
    const psid = 'u-history';
    for (const text of ['xin chào shop', 'còn xoài không']) {
      const { pending } = await post(textEvent(psid, text));
      await Promise.all(pending);
      const before = calls.graph.filter((b) => b.message && b.recipient.id === psid).length;
      await waitFor(() => calls.graph.filter((b) => b.message && b.recipient.id === psid).length > before);
      await Promise.race([evictAllDurableObjects(), new Promise((r) => setTimeout(r, 3000))]);
    }
    expect(calls.gemini.length).toBe(2);
    const contents = calls.gemini[1].contents;
    expect(JSON.stringify(contents)).toContain('xin chào shop');
  });

  it('health và đường dẫn lạ', async () => {
    const { ctx } = ctxFor();
    expect((await worker.fetch(new Request(`${ORIGIN}/health`), env, ctx)).status).toBe(200);
    expect((await worker.fetch(new Request(`${ORIGIN}/api/mocqua`, { method: 'POST' }), env, ctx)).status).toBe(404);
  });
});
