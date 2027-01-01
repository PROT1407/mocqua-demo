import { env, runInDurableObject } from 'cloudflare:test';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import worker from '../src/index.js';

const SECRET = 'test-app-secret';
const PAGE = '1441431622387090';
const POST = 'Thơm sấy dẻo Mộc Quả – ngọt dịu, dẻo thơm tự nhiên. #ThomSay #MocQua';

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
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
async function alarm(psid) {
  const stub = env.CONVERSATIONS.get(env.CONVERSATIONS.idFromName(psid));
  await runInDurableObject(stub, (instance) => instance.alarm());
}

let calls;
let conversations;
let sendFails;
beforeEach(() => {
  calls = { graph: [], gemini: [], thread: [] };
  conversations = { data: [] };
  sendFails = 0;
  vi.stubGlobal('fetch', async (input, init = {}) => {
    const url = String(input instanceof Request ? input.url : input);
    if (url.includes('generativelanguage.googleapis.com')) {
      calls.gemini.push(JSON.parse(init.body));
      return Response.json({ candidates: [{ content: { parts: [{ text: 'Dạ thơm sấy dẻo giá 45.000đ ạ.' }] } }] });
    }
    if (url.includes('/conversations')) return Response.json(conversations);
    if (url.includes('take_thread_control') || url.includes('request_thread_control')) {
      calls.thread.push(url.includes('take_') ? 'take' : 'request');
      return Response.json({ success: true });
    }
    if (url.includes('graph.facebook.com') && (init.method || 'GET') === 'POST') {
      const body = JSON.parse(init.body);
      calls.graph.push(body);
      if (body.message?.text && sendFails > 0) {
        sendFails -= 1;
        return Response.json({ error: { message: 'The page is not the thread owner / thread control' } }, { status: 400 });
      }
      return Response.json({ recipient_id: 'x', message_id: 'm' });
    }
    if (url.includes('graph.facebook.com')) return Response.json({ message: POST });
    if (url.includes('api.telegram.org')) return Response.json({ ok: true });
    if (url.includes('/api/danh-muc')) return Response.json({ products: [], updated: 'test' });
    throw new Error(`unexpected fetch ${url}`);
  });
});
afterEach(() => vi.unstubAllGlobals());
const repliesTo = (psid) => calls.graph.filter((b) => b.message?.text && b.recipient?.id === psid);

describe('Khách bấm "Gửi tin nhắn" trên bài viết', () => {
  it('không trả lời nội dung bài viết Meta chèn vào, chỉ trả lời câu khách tự nhắn, có dùng bài làm ngữ cảnh', async () => {
    const psid = 'nga-post';
    await post({ object: 'page', entry: [{ id: PAGE, messaging: [
      { sender: { id: psid }, recipient: { id: PAGE }, referral: { source: 'POST', type: 'OPEN_THREAD' } },
      { sender: { id: psid }, recipient: { id: PAGE }, message: { mid: 'a', text: POST, attachments: [{ type: 'post', payload: { url: 'https://www.facebook.com/1441431622387090/posts/1' } }] } },
    ] }] });
    await sleep(4500);
    await alarm(psid);
    await sleep(500);
    expect(repliesTo(psid).map((b) => b.message.text)).toEqual(['Shop chào anh/chị ạ, anh/chị cần đặt hàng gì em báo ạ?']);
    expect(calls.gemini.length).toBe(0);

    await post({ object: 'page', entry: [{ id: PAGE, standby: [
      { sender: { id: psid }, recipient: { id: PAGE }, message: { mid: 'b', text: 'Giá ntn shop' } },
    ] }] });
    await sleep(4500);
    await alarm(psid);
    const end = Date.now() + 10000;
    while (repliesTo(psid).length < 2 && Date.now() < end) await sleep(200);
    expect(repliesTo(psid).map((b) => b.message.text)[0]).toBe('Shop chào anh/chị ạ, anh/chị cần đặt hàng gì em báo ạ?');
    expect(calls.gemini.length).toBe(1);
    const prompt = JSON.stringify(calls.gemini[0]);
    expect(prompt).toContain('Giá ntn shop');
    expect(prompt).toContain('#ThomSay');
  });

  it('gửi bị từ chối vì bên khác giữ cuộc trò chuyện thì xin quyền rồi gửi lại', async () => {
    const psid = 'nga-thread';
    sendFails = 1;
    await post({ object: 'page', entry: [{ id: PAGE, messaging: [
      { sender: { id: psid }, recipient: { id: PAGE }, message: { mid: 'c', text: 'Thơm giá sao vậy shi' } },
    ] }] });
    await sleep(4500);
    await alarm(psid);
    const end = Date.now() + 10000;
    while (repliesTo(psid).length < 2 && Date.now() < end) await sleep(200);
    expect(calls.thread).toContain('take');
    expect(repliesTo(psid).length).toBe(2);
  });

  it('đọc hội thoại: bỏ qua bài viết được chia sẻ, trả lời câu hỏi của khách', async () => {
    const psid = 'nga-poll-post';
    const t = (min) => new Date(Date.now() - min * 60 * 1000).toISOString();
    conversations = { data: [{
      participants: { data: [{ id: psid, name: 'Nga Thuy' }, { id: PAGE }] },
      messages: { data: [
        { id: 's3', message: 'Giá ntn shop', from: { id: psid }, created_time: t(4) },
        { id: 's2', message: 'Chào Nga! Chúng tôi có thể giúp gì cho bạn?', from: { id: PAGE }, created_time: t(6) },
        { id: 's1', message: POST, from: { id: psid }, created_time: t(7), shares: { data: [{ name: 'Thơm sấy', description: POST }] } },
      ] },
    }] };
    const poller = env.CONVERSATIONS.get(env.CONVERSATIONS.idFromName('feed-comments'));
    await runInDurableObject(poller, (instance) => instance.pollInbox());
    await alarm(psid);
    const end = Date.now() + 10000;
    while (repliesTo(psid).length < 2 && Date.now() < end) await sleep(200);
    expect(repliesTo(psid).map((b) => b.message.text)[0]).toBe('Shop chào anh/chị ạ, anh/chị cần đặt hàng gì em báo ạ?');
    expect(repliesTo(psid).length).toBe(2);
    expect(calls.gemini.length).toBe(1);
    expect(JSON.stringify(calls.gemini[0])).toContain('Giá ntn shop');
  });
});
