// Gọi ai-server để viết mô tả. Lỗi mạng, hết giờ, hoặc máy chưa có endpoint thì dùng câu trong danh mục.
import { aiHealthUrl } from './warmup.js';
import { LANDING_SYSTEM } from '../ai-server/src/landing-copy.js';

export { LANDING_SYSTEM };

export function fallbackCopy(facts) {
  const taste = facts.taste || facts.short || 'Vị trái cây sấy, ăn liền.';
  const origin = [
    facts.fruit ? `Làm từ ${facts.fruit}` : 'Làm từ trái cây sấy',
    facts.origin || facts.brand || '',
  ].filter(Boolean).join('. ').replace(/\.\.+/g, '.');
  const storage = facts.storage || 'Đậy kín sau khi mở, để nơi khô ráo, tránh nắng.';
  const name = facts.name || 'món này';
  return [
    `1. Ăn vô vị gì\n${taste}`,
    `2. Làm từ trái gì, ở đâu\n${origin}.`,
    `3. Cách bảo quản\n${storage}`,
    `Thích thì nhắn Zalo hoặc thêm ${name} vào giỏ, Mộc Quả gói gửi.`,
  ].join('\n\n');
}

export function aiServerOrigin(env = process.env) {
  const raw = String(env.AI_SERVER_URL || '').trim();
  if (raw) {
    try {
      const url = new URL(raw);
      if (url.protocol === 'https:' || url.protocol === 'http:') return url.origin;
    } catch { /* dùng địa chỉ đánh thức */ }
  }
  const health = aiHealthUrl(env);
  if (!health) return '';
  try { return new URL(health).origin; } catch { return ''; }
}

export async function writeLandingCopy(facts, tone, { fetchImpl = globalThis.fetch, env = process.env } = {}) {
  const backup = fallbackCopy(facts);
  if (env.LANDING_AI === '0') return { text: backup, source: 'catalog' };
  const origin = aiServerOrigin(env);
  if (!origin) return { text: backup, source: 'catalog' };
  try {
    const res = await fetchImpl(`${origin}/api/landing-copy`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ tone, facts }),
      signal: AbortSignal.timeout(8000),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok || !data.text) return { text: backup, source: 'catalog' };
    return { text: String(data.text).trim(), source: 'ai' };
  } catch {
    return { text: backup, source: 'catalog' };
  }
}
