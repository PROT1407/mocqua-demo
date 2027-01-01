import { describe, expect, it } from 'vitest';
import fs from 'node:fs';
import { createCatalogSource, relatedItems } from '../../../ai-server/src/catalog.js';
import { generateReply } from '../../../ai-server/src/gemini.js';
import { createMessenger } from '../../../ai-server/src/facebook.js';
import bundle from '../../../server/data/danh-muc.json';

async function items() {
  const src = createCatalogSource({ fetchImpl: async () => Response.json(bundle), url: 'https://mocqua.com/api/danh-muc', origin: 'https://mocqua.com', bundle: false });
  return (await src()).items;
}

describe('Nhận diện món khi khách gõ không dấu hoặc sai chính tả', () => {
  it('"túi zip mit" ra Mít sấy dẻo nhãn Mộc Quả túi zip 500g', async () => {
    const top = relatedItems(await items(), 'Có túi zip mit ko', 1)[0];
    expect(top.brand).toBe('Mộc Quả');
    expect(top.name).toBe('Mít sấy dẻo');
    expect(top.weight).toMatch(/Túi zip/);
    expect(top.weight).toMatch(/500g/);
  });
  it('"Soài sao" ra xoài sấy', async () => {
    const top = relatedItems(await items(), 'Soài sao', 3);
    expect(top.length).toBeGreaterThan(0);
    expect(top.every((i) => /xoài/i.test(i.name))).toBe(true);
  });
});

describe('Gemini lỗi tạm thời', () => {
  it('503 thì thử lại và trả lời được', async () => {
    let n = 0;
    const out = await generateReply({
      apiKey: 'k', model: 'm', system: 's', contents: [],
      fetchImpl: async () => {
        n += 1;
        if (n < 3) return new Response('busy', { status: 503 });
        return Response.json({ candidates: [{ content: { parts: [{ text: 'Dạ có ạ.' }] } }] });
      },
    });
    expect(out).toBe('Dạ có ạ.');
    expect(n).toBe(3);
  });

  it('Gemini vẫn lỗi thì trả giá từ danh mục, link mocqua.com, kèm hotline/Zalo', async () => {
    const sent = [];
    let time = 1_798_000_000_000;
    const loadCatalog = createCatalogSource({ fetchImpl: async () => Response.json(bundle), url: 'https://mocqua.com/api/danh-muc', origin: 'https://mocqua.com', bundle: false });
    const bot = createMessenger({
      settings: { verifyToken: 'v', appSecret: 's', pageToken: 'p' },
      loadCatalog,
      generate: async () => { throw new Error('gemini-http'); },
      sendOwner: async () => ({ sent: 1 }),
      fetchImpl: async (_u, init) => { const b = JSON.parse(init.body); if (b.message?.text) sent.push(b.message.text); return Response.json({}); },
      apiKey: 'k', model: 'm', now: () => time, env: {}, pace: false,
    });
    await bot({ object: 'page', entry: [{ messaging: [{ sender: { id: 'k1' }, recipient: { id: 'P' }, message: { text: 'Có túi zip mit ko' } }] }] });
    await bot.idle();
    time += 5000;
    await bot.flushDueBursts();
    await bot.idle();
    const text = sent.join('\n');
    expect(text).toContain('Mít sấy dẻo');
    expect(text).toContain('Túi zip');
    expect(text).toContain('165.000đ');
    expect(text).toContain('https://mocqua.com/');
    expect(text).not.toContain('onrender');
    expect(text).toContain('0919 997 283');
  });
});
