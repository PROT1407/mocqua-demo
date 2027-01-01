import { env, runInDurableObject, evictAllDurableObjects } from 'cloudflare:test';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import worker from '../src/index.js';

const SECRET = 'test-app-secret';
const ORIGIN = 'https://mocqua-messenger.test';
const PAGE = '1441431622387090';

async function sign(body) {
  const key = await crypto.subtle.importKey('raw', new TextEncoder().encode(SECRET), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  const digest = await crypto.subtle.sign('HMAC', key, new TextEncoder().encode(body));
  return 'sha256=' + [...new Uint8Array(digest)].map((b) => b.toString(16).padStart(2, '0')).join('');
}

// Đúng dạng Meta gửi khi khách bình luận vào bài viết của Page (entry.changes, field feed).
function commentEvent(commentId, message, { from = '10001', postId = `${PAGE}_555` } = {}) {
  return {
    object: 'page',
    entry: [{
      id: PAGE,
      time: 1798809120000,
      changes: [{
        field: 'feed',
        value: {
          item: 'comment',
          verb: 'add',
          comment_id: commentId,
          post_id: postId,
          parent_id: postId,
          from: { id: from, name: 'Nga Thuy' },
          message,
          created_time: 1798809120,
        },
      }],
    }],
  };
}

async function post(payload) {
  const body = JSON.stringify(payload);
  const pending = [];
  const ctx = { waitUntil(p) { pending.push(p); }, passThroughOnException() {} };
  const res = await worker.fetch(new Request(`${ORIGIN}/webhook/facebook`, {
    method: 'POST',
    headers: { 'content-type': 'application/json', 'x-hub-signature-256': await sign(body) },
    body,
  }), env, ctx);
  await Promise.all(pending);
  return res;
}

let calls;
let graphOk;
beforeEach(() => {
  calls = { gemini: [], graph: [], posts: 0 };
  graphOk = true;
  vi.stubGlobal('fetch', async (input, init = {}) => {
    const url = String(input instanceof Request ? input.url : input);
    if (url.includes('generativelanguage.googleapis.com')) {
      calls.gemini.push(JSON.parse(init.body));
      return Response.json({ candidates: [{ content: { parts: [{ text: 'Dạ thơm sấy dẻo Good Good 80g giá 45.000đ ạ. Xem tại https://mocqua.com' }] } }] });
    }
    if (url.includes('graph.facebook.com') && (init.method || 'GET') === 'POST') {
      calls.graph.push(JSON.parse(init.body));
      return graphOk ? Response.json({ recipient_id: 'x', message_id: 'm' }) : Response.json({ error: { message: 'no' } }, { status: 400 });
    }
    if (url.includes('graph.facebook.com')) {
      calls.posts += 1;
      return Response.json({ message: 'Thơm sấy dẻo Good Good giòn ngọt tự nhiên' });
    }
    if (url.includes('api.telegram.org')) return Response.json({ ok: true });
    if (url.includes('/api/danh-muc')) return Response.json({ products: [], updated: 'test' });
    throw new Error(`unexpected fetch ${url}`);
  });
});

afterEach(() => {
  vi.unstubAllGlobals();
});

const replies = () => calls.graph.filter((b) => b.message?.text);

describe('Bình luận vào bài viết của Page', () => {
  it('khách bình luận hỏi giá thì bot trả lời riêng bằng comment_id', async () => {
    const res = await post(commentEvent('555_c1', 'Giá ntn shop'));
    expect(res.status).toBe(200);
    const out = replies();
    expect(out.length).toBe(1);
    expect(out[0].recipient).toEqual({ comment_id: '555_c1' });
    expect(out[0].message.text).toContain('thơm sấy dẻo');
    expect(calls.gemini.length).toBe(1);
    const prompt = JSON.stringify(calls.gemini[0]);
    expect(prompt).toContain('Giá ntn shop');
    expect(prompt).toContain('Thơm sấy dẻo Good Good giòn ngọt');
  });

  it('bình luận thứ hai "Thơm giá sao vậy shi" cũng được trả lời', async () => {
    await post(commentEvent('555_c2', 'Thơm giá sao vậy shi'));
    expect(replies().map((b) => b.recipient.comment_id)).toEqual(['555_c2']);
  });

  it('Meta gửi lại cùng một bình luận thì không trả lời lần hai, kể cả sau khi Durable Object khởi động lại', async () => {
    await post(commentEvent('555_c3', 'Giá ntn shop'));
    await evictAllDurableObjects();
    await post(commentEvent('555_c3', 'Giá ntn shop'));
    expect(replies().length).toBe(1);
  });

  it('bỏ qua bình luận của chính Page và sự kiện không phải bình luận mới', async () => {
    await post(commentEvent('555_c4', 'Dạ cảm ơn anh chị', { from: PAGE }));
    const edited = commentEvent('555_c5', 'sửa');
    edited.entry[0].changes[0].value.verb = 'edited';
    await post(edited);
    const like = commentEvent('555_c6', 'x');
    like.entry[0].changes[0].value.item = 'reaction';
    await post(like);
    expect(replies().length).toBe(0);
    expect(calls.gemini.length).toBe(0);
  });

  it('gửi hỏng thì chưa ghi đã trả lời, lần gửi lại sau vẫn trả lời', async () => {
    graphOk = false;
    await post(commentEvent('555_c7', 'Giá ntn shop'));
    graphOk = true;
    await post(commentEvent('555_c7', 'Giá ntn shop'));
    expect(replies().length).toBe(2);
  });

  it('tin nhắn Messenger thường vẫn trả lời theo PSID như cũ', async () => {
    const psid = 'u-normal-comment-test';
    await post({ object: 'page', entry: [{ id: PAGE, messaging: [{ sender: { id: psid }, recipient: { id: PAGE }, message: { text: 'xoài giá bao nhiêu' } }] }] });
    const stub = env.CONVERSATIONS.get(env.CONVERSATIONS.idFromName(psid));
    const end = Date.now() + 15000;
    while (!replies().length && Date.now() < end) await new Promise((r) => setTimeout(r, 200));
    const out = replies();
    expect(out.length).toBe(1);
    expect(out[0].recipient).toEqual({ id: psid });
    expect(out[0].messaging_type).toBe('RESPONSE');
  });
});
