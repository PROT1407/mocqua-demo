import { env, runInDurableObject } from 'cloudflare:test';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import worker from '../src/index.js';

const SECRET = 'test-app-secret';
const PAGE = '1441431622387090';
const POST = 'Thơm sấy dẻo Mộc Quả – ngọt dịu, dẻo thơm tự nhiên. #ThomSay';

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
  await runInDurableObject(env.CONVERSATIONS.get(env.CONVERSATIONS.idFromName(psid)), (i) => i.alarm());
}
async function ask(psid, text) {
  await post({ object: 'page', entry: [{ id: PAGE, messaging: [{ sender: { id: psid }, recipient: { id: PAGE }, message: { text } }] }] });
  await sleep(4500);
  await alarm(psid);
  const end = Date.now() + 8000;
  while (Date.now() < end) {
    await sleep(200);
    if (repliesTo(psid).length && Date.now() > end - 7000) break;
  }
}

let calls;
beforeEach(() => {
  calls = { graph: [] };
  vi.stubGlobal('fetch', async (input, init = {}) => {
    const url = String(input instanceof Request ? input.url : input);
    if (url.includes('generativelanguage.googleapis.com')) return Response.json({ candidates: [{ content: { parts: [{ text: 'Dạ thơm sấy dẻo 500g giá 175.000đ ạ.' }] } }] });
    if (url.includes('graph.facebook.com') && (init.method || 'GET') === 'POST') {
      calls.graph.push(JSON.parse(init.body));
      return Response.json({});
    }
    if (url.includes('graph.facebook.com')) return Response.json({ message: POST });
    if (url.includes('api.telegram.org')) return Response.json({ ok: true });
    if (url.includes('/api/danh-muc')) return Response.json({
      products: [{ id: 'mqz-thom-say-deo', label: 'Mộc Quả', name: 'Thơm sấy dẻo', shopId: 'mqz-thom-say-deo', variants: [{ code: 'DTH500', weightG: 500, weightLabel: '500g', price: 175000, shopId: 'mqz-thom-say-deo' }] }],
      landings: [],
    });
    throw new Error(`unexpected fetch ${url}`);
  });
});
afterEach(() => vi.unstubAllGlobals());
const repliesTo = (psid) => calls.graph.filter((b) => b.message?.text && b.recipient?.id === psid).map((b) => b.message.text);

describe('Lời chào của bot', () => {
  it('khách chỉ chào thì nhận đúng lời chào của shop; khách hỏi giá thì trả lời thẳng', async () => {
    const psid = 'chao-0';
    await ask(psid, 'Chào shop');
    expect(repliesTo(psid)).toEqual(['Shop chào anh/chị ạ, anh/chị cần đặt hàng gì em báo ạ?']);
  });

  it('tin đầu tiên được chào một lần, tin sau không chào lại', async () => {
    const psid = 'chao-1';
    await ask(psid, 'thơm sấy giá bao nhiêu');
    const first = repliesTo(psid);
    expect(first.length).toBe(1);
    // Khách đã hỏi giá: trả lời thẳng, không thêm lời chào.
    expect(first[0].startsWith('Shop chào')).toBe(false);
    expect(first[0]).toContain('175.000đ');
    await ask(psid, 'còn hàng không');
    const all = repliesTo(psid);
    expect(all.length).toBe(2);
    expect(all.some((t) => t.startsWith('Shop chào') || t.startsWith('Dạ Mộc Quả chào'))).toBe(false);
  });

  it('khách từ bài viết thơm: chào, nhắc món kèm giá và link từ danh mục, rồi trả lời câu hỏi', async () => {
    const psid = 'chao-post';
    await post({ object: 'page', entry: [{ id: PAGE, messaging: [
      { sender: { id: psid }, recipient: { id: PAGE }, message: { text: POST, attachments: [{ type: 'post', payload: { url: 'https://www.facebook.com/x/posts/1' } }] } },
    ] }] });
    await sleep(1000);
    expect(repliesTo(psid)).toEqual(['Shop chào anh/chị ạ, anh/chị cần đặt hàng gì em báo ạ?']);
    await ask(psid, 'Giá ntn shop');
    const out = repliesTo(psid);
    expect(out.length).toBe(2);
    expect(out[1].startsWith('Shop chào')).toBe(false);
    expect(out[1]).toContain('175.000đ ạ');
  });
});
