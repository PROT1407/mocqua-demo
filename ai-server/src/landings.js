import { fold } from './catalog.js';

// Trang landing /m/<slug> đang đăng (lấy từ sitemap.xml của web). Bot dùng để dẫn khách vào landing
// của món Viza Food khi có; không có thì dùng trang sản phẩm.
const TONE_TOKENS = new Set(['tet', 'anvat', 'qua', 'bieu', 'an', 'vat']);

export function slugifyText(text) {
  return fold(text).replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
}

export function parseLandingSlugs(xml) {
  const out = [];
  for (const match of String(xml || '').matchAll(/<loc>\s*([^<\s]+\/m\/([a-z0-9-]+))\s*<\/loc>/gi)) {
    if (!out.includes(match[2])) out.push(match[2]);
  }
  return out;
}

function tokens(slug) {
  return String(slug || '').split('-').filter((t) => t && !TONE_TOKENS.has(t) && !/^\d+$/.test(t));
}

function candidatesOf(item) {
  const list = new Set();
  for (const value of [item?.shopId, item?.id, slugifyText(item?.name), slugifyText(`${item?.name || ''} ${item?.brand || ''}`)]) {
    const s = slugifyText(value);
    if (s) list.add(s);
  }
  return [...list];
}

// Khớp landing với món: các từ của tên/shopId món phải nằm hết trong slug landing.
// Ưu tiên khớp nhiều từ nhất, rồi món có thương hiệu xuất hiện trong slug.
export function matchLanding(slug, items) {
  const lt = new Set(tokens(slug));
  if (!lt.size) return null;
  let best = null;
  for (const item of items || []) {
    let score = 0;
    for (const cand of candidatesOf(item)) {
      const ct = tokens(cand);
      if (ct.length < 2 || !ct.every((t) => lt.has(t))) continue;
      score = Math.max(score, ct.length);
    }
    if (!score) continue;
    const brandTokens = tokens(slugifyText(item?.brand));
    const brandHit = brandTokens.length && brandTokens.every((t) => lt.has(t)) ? 1 : 0;
    const coverage = score / lt.size;
    const rank = score + brandHit * 0.5;
    if (!best || rank > best.rank || (rank === best.rank && coverage > best.coverage)) {
      best = { item, rank, coverage };
    }
  }
  return best ? best.item : null;
}

// Gắn landingUrl cho các dòng danh mục cùng sản phẩm với landing khớp nhất.
export function attachLandings(items, slugs, origin = 'https://mocqua.com') {
  const base = String(origin || 'https://mocqua.com').replace(/\/$/, '');
  const byProduct = new Map();
  for (const slug of slugs || []) {
    const hit = matchLanding(slug, items);
    if (!hit) continue;
    const key = hit.id || hit.shopId;
    if (!byProduct.has(key)) byProduct.set(key, `${base}/m/${slug}`);
  }
  return (items || []).map((item) => {
    const url = byProduct.get(item.id || item.shopId);
    return url ? { ...item, landingUrl: url } : item;
  });
}

export function createLandingSource({
  fetchImpl = globalThis.fetch,
  sitemapUrl = '',
  origin = 'https://mocqua.com',
  ttlMs = 10 * 60 * 1000,
  timeoutMs = 8000,
} = {}) {
  let cache = null;
  const target = sitemapUrl || `${String(origin).replace(/\/$/, '')}/sitemap.xml`;
  return async function loadLandingSlugs(now = Date.now()) {
    if (cache && now - cache.at < ttlMs) return cache.slugs;
    try {
      const response = await fetchImpl(target, {
        headers: { accept: 'application/xml,text/xml', 'user-agent': 'MocQua-messenger' },
        signal: AbortSignal.timeout(timeoutMs),
      });
      if (!response.ok) throw new Error(`sitemap-${response.status}`);
      const slugs = parseLandingSlugs(await response.text());
      cache = { at: now, slugs };
      return slugs;
    } catch (error) {
      console.error('landing sitemap failed', error instanceof Error ? error.message : 'error');
      return cache ? cache.slugs : [];
    }
  };
}
