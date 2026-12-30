// Bài đăng trang bán /m/...: chỉ lấy trang đã đăng công khai và nội dung công khai từ trang khách đang thấy.
import { SITE, THEMES, absoluteUrl, dayNumber, isCombo, isVizaFood, recentProductIds, vnd } from './fb-autopost-lib.mjs';

export const LANDING_EVERY_DAYS = 3;
export const LANDING_REPEAT_DAYS = 14;

function mod(n, m) {
  return ((n % m) + m) % m;
}

// Các ngày còn lại xoay đều qua 5 chủ đề thường, không bỏ chủ đề nào.
export function normalThemeForDate(dateStr) {
  const n = dayNumber(dateStr);
  const cycle = Math.floor(n / LANDING_EVERY_DAYS);
  const rem = mod(n, LANDING_EVERY_DAYS);
  const index = cycle * (LANDING_EVERY_DAYS - 1) + Math.max(0, rem - 1);
  return THEMES[mod(index, THEMES.length)];
}

export function dailyTheme(dateStr) {
  return mod(dayNumber(dateStr), LANDING_EVERY_DAYS) === 0 ? 'landing' : normalThemeForDate(dateStr);
}

export function landingCandidates({ landings, products, deals = new Map() }, state, dateStr) {
  if (!landings || landings.enabled !== true || !Array.isArray(landings.pages)) return [];
  const today = dayNumber(dateStr);
  const posts = (state?.posts || []).filter((p) => p?.date && dayNumber(p.date) <= today);
  const recentProducts = recentProductIds(state, dateStr);
  const out = [];
  const seen = new Set();
  for (const page of landings.pages) {
    if (!page || page.status !== 'published' || typeof page.slug !== 'string' || !/^[a-z0-9-]+$/.test(page.slug)) continue;
    if (seen.has(page.slug)) continue;
    seen.add(page.slug);
    const product = (products || []).find((p) => p.id === page.productId);
    if (!product || product.hidden || product.oos) continue;
    const variant = product.variants?.find((v) => v.sku === page.sku) || product.variants?.[0];
    if (!variant || !(variant.price > 0) || variant.oos) continue;
    // Trang hiển thị giá ghi đè khác giá giỏ hàng: không đăng để tránh quảng cáo sai giá.
    if (Number.isInteger(page.priceOverride) && page.priceOverride >= 1000 && page.priceOverride !== variant.price) continue;

    const history = posts.filter((p) => p.landingSlug === page.slug || (p.landingId && p.landingId === page.id));
    if (history.some((p) => today - dayNumber(p.date) < LANDING_REPEAT_DAYS)) continue;
    const last = history.reduce((max, p) => Math.max(max, dayNumber(p.date)), -Infinity);
    const sameProductLanding = posts.some((p) => p.landingSlug && p.productId === product.id && today - dayNumber(p.date) < LANDING_REPEAT_DAYS);

    const compareAt = variant.compareAt > variant.price ? variant.compareAt : null;
    const struck = compareAt;
    const promoLabel = compareAt && variant.promo?.special
      ? String(variant.promo.label || '').split(' · ')[0].trim()
      : '';
    const t = Date.parse(page.updatedAt || page.createdAt || '');
    const stamp = (Number.isFinite(t) ? Math.floor(t / 1000) : 0).toString(36);
    const imagePath = '/m/' + page.slug + '/share.jpg?v=' + stamp;
    out.push({
      id: product.id,
      viza: isVizaFood(product),
      landingId: page.id || '',
      landingSlug: page.slug,
      name: product.name,
      combo: isCombo(product),
      cat: product.cat,
      catName: product.catName || '',
      sku: variant.sku,
      weight: variant.w || product.weightLabel || '',
      price: variant.price,
      priceText: vnd(variant.price),
      compareAt: struck,
      compareText: struck ? vnd(struck) : '',
      promoLabel,
      otherVariants: [],
      // Mô tả công khai sẽ lấy từ og:description của trang khách thấy; không đọc bản xem trước.
      short: String(product.short || '').replace(/\s+/g, ' ').trim().slice(0, 400),
      url: SITE + '/m/' + page.slug,
      image: { url: absoluteUrl(imagePath), path: imagePath, convert: false },
      _order: (recentProducts.has(product.id) || sameProductLanding ? 2 : (Number.isFinite(last) ? 1 : 0)),
      _last: last,
    });
  }
  const priority = (x) => (x.viza ? 0 : 2) + (Number.isFinite(x._last) ? 1 : 0);
  out.sort((a, b) => priority(a) - priority(b) || a._order - b._order || (a._last === b._last ? 0 : a._last - b._last));
  return out.map(({ _order, _last, ...facts }) => facts);
}

// Còn trang bán Viza Food công khai chưa từng đăng thì 11:30 đăng trang bán mỗi ngày.
export function pendingVizaLandings(bundle, state, dateStr) {
  return landingCandidates(bundle, state, dateStr)
    .filter((x) => {
      if (!x.viza) return false;
      return !(state?.posts || []).some((p) => p?.date && dayNumber(p.date) <= dayNumber(dateStr) &&
        (p.landingSlug === x.landingSlug || (p.landingId && p.landingId === x.landingId)));
    });
}

export function hasPendingVizaLandings(bundle, state, dateStr) {
  return pendingVizaLandings(bundle, state, dateStr).length > 0;
}

// Giữ 120 bài gần nhất và lần đăng cuối của mỗi trang bán để không bắt đầu lại vòng đầu.
export function retainPostHistory(posts, limit = 120) {
  const start = Math.max(0, posts.length - limit);
  const latest = new Map();
  posts.forEach((p, i) => {
    if (p?.landingSlug || p?.landingId) latest.set(p.landingId || p.landingSlug, i);
  });
  const keep = new Set(latest.values());
  return posts.filter((_, i) => i >= start || keep.has(i));
}

function decodeHtml(s) {
  return String(s || '')
    .replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(Number(n)))
    .replace(/&#x([0-9a-f]+);/gi, (_, n) => String.fromCodePoint(parseInt(n, 16)))
    .replace(/&quot;/g, '"')
    .replace(/&#39;|&apos;/g, "'")
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&nbsp;/g, ' ')
    .replace(/&amp;/g, '&');
}

export function metaContent(html, key) {
  for (const tag of String(html || '').match(/<meta\b[^>]*>/gi) || []) {
    const attrs = {};
    for (const m of tag.matchAll(/([\w:-]+)\s*=\s*(?:"([^"]*)"|'([^']*)')/g)) attrs[m[1].toLowerCase()] = decodeHtml(m[2] ?? m[3] ?? '');
    if ((attrs.property || attrs.name || '').toLowerCase() === key) return attrs.content || '';
  }
  return '';
}

function siteUrl(value) {
  try {
    const u = new URL(value, SITE);
    if (u.protocol !== 'https:' || !['mocqua.com', 'www.mocqua.com'].includes(u.hostname)) return null;
    return u;
  } catch {
    return null;
  }
}

// GET công khai, không kèm cookie đăng nhập. Trả về facts đã cập nhật hoặc lý do bỏ qua.
export async function checkLiveLanding(facts, fetchImpl = globalThis.fetch) {
  try {
    const res = await fetchImpl(facts.url, { method: 'GET', redirect: 'follow', signal: AbortSignal.timeout(30000) });
    if (res.status !== 200) return { ok: false, reason: 'HTTP ' + res.status };
    if (res.url) {
      const final = siteUrl(res.url);
      if (!final || final.pathname.replace(/\/$/, '') !== new URL(facts.url).pathname) return { ok: false, reason: 'chuyển sang trang khác' };
    }
    const html = await res.text();
    const og = metaContent(html, 'og:image') || metaContent(html, 'twitter:image');
    const image = og ? siteUrl(og) : null;
    if (!image) return { ok: false, reason: 'không có ảnh chia sẻ hợp lệ' };

    const priceBlock = html.match(/<(p|div|section)\b[^>]*class="[^"]*\bland__price\b[^"]*"[^>]*>([\s\S]*?)<\/\1>/i);
    if (priceBlock) {
      const shown = priceBlock[2].match(/<b[^>]*>([\s\S]*?)<\/b>/i);
      if (shown && decodeHtml(shown[1]).replace(/\s+/g, '') !== facts.priceText) {
        return { ok: false, reason: 'giá trên trang khác giá danh mục' };
      }
    }
    const imgRes = await fetchImpl(image.href, { method: 'GET', signal: AbortSignal.timeout(30000) });
    const type = (imgRes.headers.get('content-type') || '').toLowerCase();
    if (imgRes.status !== 200 || !type.startsWith('image/')) return { ok: false, reason: 'ảnh chia sẻ HTTP ' + imgRes.status + ' ' + type };

    // Lấy đúng giá gạch và nhãn mà trang công khai đang hiển thị, nếu đọc được khối giá.
    let corrected = { ...facts };
    const block = html.match(/class="[^"]*\bland__price\b[^"]*"[^>]*>([\s\S]*?)<\/p>/i);
    if (block) {
      const struck = block[1].match(/<s[^>]*>([\s\S]*?)<\/s>/i);
      const label = block[1].match(/class="[^"]*\bland__promo\b[^"]*"[^>]*>([\s\S]*?)<\/span>/i);
      const struckText = struck ? decodeHtml(struck[1]).replace(/\s+/g, '') : '';
      if (struckText && struckText !== facts.compareText) {
        corrected.compareAt = struckText === facts.compareText ? facts.compareAt : null;
        // Giá gạch khác dữ liệu: chỉ chấp nhận khi khớp dữ liệu.
        return { ok: false, reason: 'giá gạch trên trang khác dữ liệu' };
      }
      if (!struckText) {
        corrected.compareAt = null;
        corrected.compareText = '';
      }
      corrected.promoLabel = corrected.compareText && label
        ? decodeHtml(label[1]).replace(/<[^>]+>/g, '').split(' · ')[0].trim()
        : '';
    }
        const description = (metaContent(html, 'og:description') || metaContent(html, 'description')).replace(/\s+/g, ' ').trim();
    const convert = !/^image\/(jpeg|png|gif|bmp|tiff)/.test(type);
    return {
      ok: true,
      facts: {
        ...corrected,
        short: description ? description.slice(0, 400) : facts.short,
        image: { url: image.href, path: image.pathname + image.search, convert, remote: true },
      },
      reach: { ok: true, status: imgRes.status, type },
    };
  } catch (error) {
    return { ok: false, reason: error?.name || 'lỗi kết nối' };
  }
}

export async function pickLiveLanding(candidates, { fetchImpl = globalThis.fetch, log = console.log } = {}) {
  for (const candidate of candidates) {
    const checked = await checkLiveLanding(candidate, fetchImpl);
    if (checked.ok) return checked;
    log('Bỏ qua trang bán ' + candidate.url + ': ' + checked.reason);
  }
  return null;
}
