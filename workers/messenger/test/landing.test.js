import { env } from 'cloudflare:test';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import worker from '../src/index.js';

const TEXT = [
  'Hương vị', 'Từ trái chín đến túi sấy', 'Thành phần', 'Hạn dùng', 'Thưởng thức ngon hơn', 'Dành cho ai',
  'Xoài sấy dẻo có vị chua ngọt tự nhiên. '.repeat(15).trim(),
  'Phí giao 30.000đ cho đơn từ 199k. Đơn từ 300.000đ được miễn phí giao.',
].join('\n');

let gemini;
let answer;
beforeEach(() => {
  gemini = [];
  answer = TEXT;
  vi.stubGlobal('fetch', async (input, init = {}) => {
    const url = String(input instanceof Request ? input.url : input);
    if (!url.includes('generativelanguage.googleapis.com')) throw new Error('unexpected fetch');
    gemini.push(JSON.parse(init.body));
    if (answer === null) return new Response('error', { status: 500 });
    return Response.json({ candidates: [{ content: { parts: [{ text: answer }] } }] });
  });
});
afterEach(() => vi.unstubAllGlobals());

function call({ method = 'POST', origin, body = JSON.stringify({ tone: 'anvat', facts: { name: 'Xoài sấy dẻo' } }), ip = '192.0.2.1', e = env } = {}) {
  const headers = { 'content-type': 'application/json', 'cf-connecting-ip': ip };
  if (origin) headers.origin = origin;
  return worker.fetch(
    new Request('https://mocqua-messenger.test/api/landing-copy', { method, headers, ...(method === 'POST' ? { body } : {}) }),
    e,
    { waitUntil() {} },
  );
}

describe('POST /api/landing-copy trên Worker', () => {
  it('máy chủ cửa hàng và trình duyệt mocqua.com nhận cùng phản hồi như Render', async () => {
    const server = await call();
    expect(server.status).toBe(200);
    expect(await server.json()).toEqual({ text: TEXT.trim() });
    for (const origin of ['https://mocqua.com', 'https://www.mocqua.com']) {
      const res = await call({ origin });
      expect(res.status).toBe(200);
      expect(res.headers.get('access-control-allow-origin')).toBe(origin);
    }
    const pre = await call({ method: 'OPTIONS', origin: 'https://mocqua.com' });
    expect(pre.status).toBe(204);
    expect(JSON.stringify(gemini[0])).toContain('Xoài sấy dẻo');
  });

  it('chặn origin khác và dữ liệu sai', async () => {
    const blocked = await call({ origin: 'https://h79gold.com' });
    expect(blocked.status).toBe(403);
    expect((await call({ body: '{bad' })).status).toBe(400);
    expect((await call({ body: JSON.stringify({ facts: {} }) })).status).toBe(400);
    expect((await call({ body: JSON.stringify({ facts: { name: 'x'.repeat(33000) } }) })).status).toBe(413);
    expect((await call({ e: { ...env, CONVERSATIONS: env.CONVERSATIONS, GEMINI_API_KEY: '' } })).status).toBe(503);
    expect((await call({ method: 'GET' })).status).toBe(405);
    expect(gemini.length).toBe(0);
  });

  it('bài viết không dùng được hoặc Gemini lỗi thì trả 502', async () => {
    answer = 'ngắn';
    expect((await call({ ip: '192.0.2.2' })).status).toBe(502);
    answer = null;
    expect((await call({ ip: '192.0.2.2' })).status).toBe(502);
  });

  it('giới hạn số lượt theo IP', async () => {
    const e = { CONVERSATIONS: env.CONVERSATIONS, GEMINI_API_KEY: 'test-key', RATE_LIMIT_MAX: '2' };
    expect((await call({ ip: '192.0.2.3', e })).status).toBe(200);
    expect((await call({ ip: '192.0.2.3', e })).status).toBe(200);
    expect((await call({ ip: '192.0.2.3', e })).status).toBe(429);
    expect((await call({ ip: '192.0.2.4', e })).status).toBe(200);
  });
});
