import { env, runInDurableObject } from 'cloudflare:test';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import worker from '../src/index.js';

const SECRET = 'test-app-secret';
const PAGE = '1441431622387090';

async function sign(body) {
  const key = await crypto.subtle.importKey('raw', new TextEncoder().encode(SECRET), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  const digest = await crypto.subtle.sign('HMAC', key, new TextEncoder().encode(body));
  return 'sha256=' + [...new Uint8Array(digest)].map((b) => b.toString(16).padStart(2, '0')).join('');
}

async function post(payload) {
  const body = JSON.stringify(payload);
  const pending = [];
  const ctx = { waitUntil(p) { pending.push(p); }, passThroughOnException() {} };
  const res = await worker.fetch(new Request('https://mocqua-messenger.test/webhook/facebook', {
    method: 'POST', headers: { 'content-type': 'application/json', 'x-hub-signature-256': await sign(body) }, body,
  }), env, ctx);
  await Promise.all(pending);
  return res;
}

async function waitFor(check, ms = 15000) {
  const end = Date.now() + ms;
  while (Date.now() < end) {
    if (check()) return;
    await new Promise((r) => setTimeout(r, 200));
  }
}

let calls;
let conversations;
beforeEach(() => {
  calls = { graph: [], gemini: 0 };
  conversations = { data: [] };
  vi.stubGlobal('fetch', async (input, init = {}) => {
    const url = String(input instanceof Request ? input.url : input);
    if (url.includes('generativelanguage.googleapis.com')) {
      calls.gemini += 1;
      return Response.json({ candidates: [{ content: { parts: [{ text: 'Dạ thơm sấy dẻo Good Good 80g giá 45.000đ ạ.' }] } }] });
    }
    if (url.includes('/conversations')) return Response.json(conversations);
    if (url.includes('graph.facebook.com') && (init.method || 'GET') === 'POST') {
      calls.graph.push(JSON.parse(init.body));
      return Response.json({ recipient_id: 'x', message_id: 'm' });
    }
    if (url.includes('graph.facebook.com')) return Response.json({ message: 'Thơm sấy #ThomSay' });
    if (url.includes('api.telegram.org')) return Response.json({ ok: true });
    if (url.includes('/api/danh-muc')) return Response.json({ products: [], updated: 'test' });
    throw new Error(`unexpected fetch ${url}`);
  });
});
afterEach(() => vi.unstubAllGlobals());

const repliesTo = (psid) => calls.graph.filter((b) => b.message?.text && b.recipient?.id === psid);

async function runAlarm(psid) {
  const stub = env.CONVERSATIONS.get(env.CONVERSATIONS.idFromName(psid));
  await runInDurableObject(stub, (instance) => instance.alarm());
}

describe('Tin khách đến qua kênh standby hoặc không tới webhook', () => {
  it('tin standby (khách nhắn từ bài viết) được trả lời như tin thường', async () => {
    const psid = 'nga-standby';
    const res = await post({ object: 'page', entry: [{ id: PAGE, time: Date.now(), standby: [
      { sender: { id: psid }, recipient: { id: PAGE }, timestamp: Date.now(), message: { mid: 'm1', text: 'Giá ntn shop' } },
    ] }] });
    expect(res.status).toBe(200);
    await waitFor(() => false, 4500);
    await runAlarm(psid);
    await waitFor(() => repliesTo(psid).length > 0);
    expect(repliesTo(psid).length).toBe(1);
    expect(repliesTo(psid)[0].message.text).toContain('thơm sấy dẻo');
  });

  it('không có webhook: đọc hội thoại, trả lời tin khách chưa được trả lời, không trả lời lại lần hai', async () => {
    const psid = 'nga-poll';
    const old = new Date(Date.now() - 5 * 60 * 1000).toISOString();
    conversations = { data: [{
      participants: { data: [{ id: psid, name: 'Nga Thuy' }, { id: PAGE, name: 'Mộc Quả' }] },
      messages: { data: [
        { id: 'p2', message: 'Giá ntn shop', from: { id: psid }, created_time: old },
        { id: 'p1', message: 'Chào Nga! Chúng tôi có thể giúp gì cho bạn?', from: { id: PAGE }, created_time: new Date(Date.now() - 6 * 60 * 1000).toISOString() },
      ] },
    }] };
    const poller = env.CONVERSATIONS.get(env.CONVERSATIONS.idFromName('feed-comments'));
    await runInDurableObject(poller, (instance) => instance.pollInbox());
    await runAlarm(psid);
    await waitFor(() => repliesTo(psid).length > 0);
    expect(repliesTo(psid).length).toBe(1);
    await runInDurableObject(poller, (instance) => instance.pollInbox());
    await runAlarm(psid);
    expect(repliesTo(psid).length).toBe(1);
  });

  it('hội thoại mà Page đã trả lời sau tin khách thì bỏ qua', async () => {
    const psid = 'nga-done';
    conversations = { data: [{
      participants: { data: [{ id: psid }, { id: PAGE }] },
      messages: { data: [
        { id: 'd2', message: 'Dạ giá...', from: { id: PAGE }, created_time: new Date(Date.now() - 4 * 60 * 1000).toISOString() },
        { id: 'd1', message: 'Giá ntn shop', from: { id: psid }, created_time: new Date(Date.now() - 5 * 60 * 1000).toISOString() },
      ] },
    }] };
    const poller = env.CONVERSATIONS.get(env.CONVERSATIONS.idFromName('feed-comments'));
    await runInDurableObject(poller, (instance) => instance.pollInbox());
    await runAlarm(psid);
    await waitFor(() => false, 1500);
    expect(repliesTo(psid).length).toBe(0);
  });
});
