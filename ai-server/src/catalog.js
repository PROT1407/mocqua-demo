import fs from 'node:fs';
import { listPriceForGrams, promoLabel, resolveSale } from './sale.js';

const DEFAULT_URL = 'https://mocqua.com/api/danh-muc';
const DEFAULT_ORIGIN = 'https://mocqua.com';

function asInt(value) {
  return Number.isInteger(value) ? value : null;
}

// Lịch khuyến mãi lấy từ dữ liệu danh mục (không chốt số trong câu trả lời).
// Giá gốc ưu tiên originalPrice/compareAt; không có thì tính từ listPer100g.
export function saleSchedule(product, variant) {
  const promo = variant?.promo && typeof variant.promo === 'object' ? variant.promo : null;
  const endsAt = (typeof promo?.endsAt === 'string' && promo.endsAt)
    || (typeof product?.promoEndsAt === 'string' && product.promoEndsAt)
    || '';
  if (!endsAt || !Number.isFinite(Date.parse(endsAt))) return null;
  const grams = asInt(variant?.weightG);
  const explicit = asInt(promo?.originalPrice ?? promo?.compareAt ?? variant?.compareAt);
  const listPer100g = asInt(product?.listPer100g);
  const original = explicit ?? listPriceForGrams(listPer100g, grams);
  const promoPrice = asInt(promo?.price) ?? asInt(variant?.price);
  if (original == null || promoPrice == null) return null;
  return {
    price: promoPrice,
    grams,
    listPer100g,
    promoEndsAt: typeof product?.promoEndsAt === 'string' ? product.promoEndsAt : '',
    promo: {
      price: promoPrice,
      originalPrice: original,
      endsAt,
      ...(typeof promo?.label === 'string' ? { label: promo.label } : {}),
    },
  };
}

export function shopOrigin(env = process.env) {
  return String(env.SHOP_PUBLIC_URL || DEFAULT_ORIGIN).replace(/\/$/, '');
}

export function compactCatalog(payload, { origin = DEFAULT_ORIGIN, now = new Date() } = {}) {
  const cats = new Map((payload?.categories || []).map((c) => [c.id, c.name]));
  const lines = [];
  for (const product of payload?.products || []) {
    const name = clean(product?.name);
    if (!name) continue;
    const id = clean(product?.id);
    const brand = clean(product?.label);
    const category = clean(cats.get(product?.cat) || product?.cat);
    for (const variant of product?.variants || []) {
      const sku = clean(variant?.code);
      if (!sku) continue;
      const shopId = clean(variant?.shopId) || clean(product?.shopId);
      const url = shopId ? `${origin}/san-pham/${encodeURIComponent(shopId)}` : '';
      const grams = Number(variant?.weightG);
      const weight = clean(variant?.weightLabel) || (Number.isFinite(grams) && grams > 0 ? `${grams}g` : '');
      const price = Number.isInteger(variant?.price) && variant.price >= 0 ? variant.price : null;
      const priceLocked = variant?.priceLocked === true;
      const schedule = priceLocked ? null : saleSchedule(product, variant);
      const sale = schedule ? resolveSale(schedule, now) : { price, compareAt: null, promo: null };
      const aliases = [];
      if (product?.type) aliases.push(clean(String(product.type).replace(/[-_]/g, ' ')));
      if (Array.isArray(product?.aliases)) {
        for (const alias of product.aliases) {
          const text = clean(alias);
          if (text) aliases.push(text);
        }
      }
      const featured = Number.isInteger(product?.featured) ? product.featured : null;
      const badge = clean(product?.badge);
      const notice = clean(product?.notice);
      const promoNote = /khuyến mãi|giảm giá/i.test(notice) ? notice : '';
      const bags = Number.isInteger(variant?.bags) && variant.bags > 1 ? variant.bags : null;
      lines.push({
        id,
        shopId,
        name,
        brand,
        category,
        line: clean(product?.line),
        pitch: clean(product?.pitch),
        ...(featured != null ? { featured } : {}),
        ...(badge ? { badge } : {}),
        ...(promoNote ? { promoNote } : {}),
        sku,
        weight,
        grams: Number.isFinite(grams) ? grams : null,
        price: priceLocked ? price : sale.price,
        ...(priceLocked && Number.isInteger(variant?.compareAt) ? { priceLocked: true } : {}),
        // Giá gốc khi đang khuyến mãi (kể cả khuyến mãi đặc biệt không ghi ngày hết hạn), chỉ của đúng khối lượng này.
        ...(!schedule && Number.isInteger(variant?.compareAt) && Number.isInteger(price) && variant.compareAt > price && !(sale.price > price)
          ? { compareAt: variant.compareAt, ...(clean(variant?.promo?.label) ? { promoLabel: clean(variant.promo.label) } : {}) }
          : {}),
        ...(!priceLocked && schedule && Number.isInteger(sale.compareAt) && sale.compareAt > sale.price
          ? { compareAt: sale.compareAt, ...(clean(sale.promo?.label) ? { promoLabel: clean(sale.promo.label) } : {}) }
          : {}),
        ...(bags ? { bags } : {}),
        ...(variant?.limited === true || product?.limited === true ? { limited: true } : {}),
        ...(variant?.oos === true || product?.oos === true ? { oos: true } : {}),
        ...(schedule ? { schedule } : {}),
        url,
        aliases,
      });
    }
  }
  const ownLabel = (row) => fold(row.brand) === 'moc qua' ? 1 : 0;
  lines.sort((a, b) => (a.featured ?? 9999) - (b.featured ?? 9999) || ownLabel(a) - ownLabel(b) || a.category.localeCompare(b.category, 'vi') || a.name.localeCompare(b.name, 'vi') || a.sku.localeCompare(b.sku));
  return lines;
}

function quotedPrice(row, now) {
  if (row?.priceLocked) {
    if (!(row.price > 0)) return row.price == null ? 'chưa có giá' : String(row.price);
    if (Number.isInteger(row.compareAt) && row.compareAt > row.price) {
      return `${row.price} (khuyến mãi ${row.price}, giá gốc ${row.compareAt})`;
    }
    return String(row.price);
  }
  const sale = row?.schedule ? resolveSale(row.schedule, now) : { price: row?.price ?? null, promo: null };
  if (sale.price == null) return 'chưa có giá';
  if (!sale.promo) return String(sale.price);
  return `${sale.price} (khuyến mãi ${sale.promo.price}, giá gốc ${sale.promo.originalPrice}, hết ${sale.promo.label})`;
}

function isDriedFruitPack(row) {
  const category = fold(row?.category);
  if (!category.includes('say')) return false;
  const name = fold(row?.name);
  if (/ri\s*6/.test(name) || name.startsWith('combo')) return false;
  if (/(bot cari|bot |gia vi)/.test(name) || category.includes('gia vi') || category === 'hat') return false;
  if (row?.bags > 1 || row?.oos) return false;
  const grams = Number(row?.grams);
  return grams >= 80 && grams <= 100 && Number.isInteger(row?.price) && row.price > 0;
}

// Túi trái cây sấy nhỏ để bù mốc miễn phí hoặc mức giảm. Viza Food trước, rồi giá tăng dần.
export function addonPacks(items) {
  const own = (row) => fold(row.brand) === 'moc qua' ? 1 : 0;
  return (items || [])
    .filter(isDriedFruitPack)
    .sort((a, b) => own(a) - own(b) || a.price - b.price || a.name.localeCompare(b.name, 'vi') || a.sku.localeCompare(b.sku));
}

export function formatCatalog(lines, now = new Date()) {
  if (!lines?.length) return '';
  return lines.map((row) => {
    const flags = [row.limited ? 'phiên bản giới hạn' : '', row.oos ? 'hết hàng' : ''].filter(Boolean).join(', ');
    return [row.brand, row.line, row.name, row.weight, quotedPrice(row, now), row.pitch, flags, row.url].filter(Boolean).join(' | ');
  }).join('\n');
}

export function fold(value) {
  return String(value ?? '')
    .normalize('NFD')
    .replace(/\p{M}/gu, '')
    .replace(/đ/g, 'd')
    .replace(/Đ/g, 'd')
    .toLowerCase();
}

const STOP = new Set(['gia', 'bao', 'nhieu', 'khong', 'cho', 'minh', 'shop', 'cai', 'mot', 'ban', 'em', 'anh', 'chi', 'voi', 'cua', 'va', 'la', 'co', 'the', 'nao', 'hoi', 'giup', 'moc', 'qua', 'xin', 'chao', 'toi', 'muon', 'mua', 'dat', 'ko', 'nhe', 'a']);
const UNITS = new Set(['g', 'gr', 'gram', 'grams', 'kg']);

function tokensOf(value) {
  return fold(value).split(/[^a-z0-9]+/).filter((word) => word.length >= 2 && !STOP.has(word) && !UNITS.has(word));
}

function weightForms(value) {
  const forms = [];
  const source = fold(value);
  for (const token of source.split(/[^a-z0-9]+/).filter(Boolean)) {
    const match = token.match(/^(\d+)(g|gr|gram|grams|kg)?$/);
    if (!match) continue;
    forms.push(match[1], `${match[1]}g`, `${match[1]}gr`, `${match[1]}gram`);
    if (match[2] === 'kg') forms.push(`${match[1]}kg`);
  }
  return forms;
}

// Lỗi gõ thường gặp: soài/xòai -> xoài.
const SYNONYMS = { soai: 'xoai', xoiai: 'xoai', mitt: 'mit' };

function queryTokens(message) {
  const out = new Set();
  for (const raw of fold(message).split(/[^a-z0-9]+/).filter(Boolean)) {
    const token = SYNONYMS[raw] || raw;
    if (STOP.has(token) || UNITS.has(token) || token.length < 2) continue;
    out.add(token);
    for (const form of weightForms(token)) out.add(form);
  }
  return [...out];
}

function itemTokens(item) {
  const bag = new Set();
  const fields = [item?.name, item?.brand, item?.category, item?.weight, item?.sku, ...(item?.aliases || [])];
  for (const field of fields) {
    for (const token of tokensOf(field)) bag.add(token);
    for (const form of weightForms(field)) bag.add(form);
  }
  for (const form of weightForms(item?.grams)) bag.add(form);
  return bag;
}

function tokenHit(hay, token) {
  if (hay.has(token)) return 2;
  if (token.length < 3 || /^\d/.test(token)) return 0;
  for (const have of hay) {
    if (have.length < 3 || /^\d/.test(have)) continue;
    if (have.startsWith(token) || token.startsWith(have)) return 1;
  }
  return 0;
}

export function relatedItems(items, message, limit = 12) {
  const query = queryTokens(message);
  if (!query.length) return [];
  const scored = [];
  for (const item of items || []) {
    const hay = itemTokens(item);
    const nameWords = tokensOf(item?.name);
    let matched = 0;
    let score = 0;
    for (const token of query) {
      const hit = tokenHit(hay, token);
      if (!hit) continue;
      matched += 1;
      score += hit * (token.length >= 4 || /^\d/.test(token) ? 6 : 4);
    }
    if (!matched) continue;
    const nameHits = nameWords.filter((word) => query.some((token) => token === word || (token.length >= 3 && (word.startsWith(token) || token.startsWith(word))))).length;
    score += matched * 10;
    if (nameWords.length) score += Math.round((nameHits / nameWords.length) * 24);
    if (matched === query.length) score += 20;
    scored.push({ item, score, matched });
  }
  scored.sort((a, b) => b.matched - a.matched || b.score - a.score || (a.item.featured ?? 9999) - (b.item.featured ?? 9999) || a.item.name.localeCompare(b.item.name, 'vi') || String(a.item.sku).localeCompare(String(b.item.sku)));
  const ranked = scored.map((row) => row.item);
  const combo = suggestCombo(items, ranked[0]);
  if (combo && !ranked.some((item) => item.sku === combo.sku)) ranked.splice(1, 0, combo);
  return ranked.slice(0, limit);
}

function isComboRow(item) {
  return fold(item?.line) === 'combo' || /^combo\b/i.test(item?.name || '');
}

// Một combo cùng món, để câu trả lời gợi ý đúng một bước. Không thêm luật vào prompt.
export function suggestCombo(items, focus) {
  if (!focus || isComboRow(focus)) return null;
  const words = new Set(tokensOf(focus.name).filter((word) => word.length >= 4));
  let best = null;
  let score = 0;
  for (const item of items || []) {
    if (!isComboRow(item) || item.oos) continue;
    const hits = tokensOf(`${item.name} ${item.pitch || ''}`).filter((word) => words.has(word)).length;
    const rank = hits * 10 - (item.featured ?? 40);
    if (hits > 0 && rank > score) {
      score = rank;
      best = item;
    }
  }
  return best;
}

function readPromo(value) {
  if (!value || typeof value !== 'object') return { text: '', endsAt: '', banner: '' };
  const endsAt = /^\d{4}-\d{2}-\d{2}$/.test(String(value.endsAt || '')) ? String(value.endsAt) : '';
  return {
    text: clean(value.text).slice(0, 400),
    endsAt,
    banner: clean(value.banner).slice(0, 240),
  };
}

export function promoOpen(endsAt, now = new Date()) {
  if (!endsAt) return true;
  const day = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Ho_Chi_Minh', year: 'numeric', month: '2-digit', day: '2-digit' }).format(now instanceof Date ? now : new Date(now));
  return day <= String(endsAt).slice(0, 10);
}

export function livePromoLines(items, promo, now = new Date()) {
  const lines = [];
  const seen = new Set();
  const push = (line) => {
    const text = String(line || '').trim();
    if (!text || seen.has(text)) return;
    seen.add(text);
    lines.push(text);
  };
  if (promo?.text && promoOpen(promo.endsAt, now)) {
    const when = promo.endsAt ? ` đến hết ${promo.endsAt.slice(8, 10)}/${promo.endsAt.slice(5, 7)}/${promo.endsAt.slice(0, 4)}` : '';
    push(`Chương trình tháng: ${promo.text}${when}`);
  }
  if (promo?.banner) push(`Thông báo trên web: ${promo.banner}`);
  for (const item of items || []) {
    const sale = item.schedule ? resolveSale(item.schedule, now) : null;
    const bits = [item.brand, item.name, item.weight].filter(Boolean).join(' ');
    if (sale?.promo) {
      const label = sale.promo.label || promoLabel(sale.promo.endsAt) || 'khuyến mãi';
      push(`${bits}: ${label}${item.url ? ` ${item.url}` : ''}`);
      continue;
    }
    if (item.badge === 'Khuyến mãi') push(`${bits}: huy hiệu Khuyến mãi${item.url ? ` ${item.url}` : ''}`);
    if (item.promoNote) push(`${bits}: ${item.promoNote}${item.url ? ` ${item.url}` : ''}`);
  }
  return lines;
}

function readShipping(value) {
  const fee = Number(value?.shipFee);
  const free = Number(value?.freeShip);
  if (!Number.isInteger(fee) || !Number.isInteger(free) || fee < 0 || free < 0) return null;
  return { shipFee: fee, freeShip: free };
}

function clean(value) {
  return String(value ?? '').replace(/[\u0000-\u001f\u007f]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 180);
}

const BUNDLE_URL = new URL('../../server/data/danh-muc.json', import.meta.url);
const bundleByOrigin = new Map();

function httpError(status) {
  const err = new Error(`catalog-http-${status}`);
  err.status = status;
  return err;
}

// Bản trong repo, dùng khi máy cửa hàng (phía Cloudflare) trả 429 và bộ nhớ còn trống.
function readBundle(origin) {
  if (bundleByOrigin.has(origin)) return bundleByOrigin.get(origin);
  let data = null;
  try {
    const payload = JSON.parse(fs.readFileSync(BUNDLE_URL, 'utf8'));
    if (payload && Array.isArray(payload.products) && payload.products.length) {
      const shipping = readShipping(payload.shipping);
      data = { items: compactCatalog(payload, { origin }), updated: clean(payload.updated) || 'bundle', ...(shipping ? { shipping } : {}), promo: readPromo(payload.promo) };
    }
  } catch {
    data = null;
  }
  bundleByOrigin.set(origin, data);
  return data;
}

// Dịp lễ đang chạy do web gửi kèm (PR #131). Không có hoặc sai dạng thì null: bot giữ nguyên cách trả lời.
export function readHoliday(raw) {
  if (!raw || typeof raw !== 'object') return null;
  const name = clean(raw.name);
  if (!name) return null;
  const pct = Number(raw.pct);
  return {
    id: clean(raw.id) || name,
    name,
    label: clean(raw.label),
    pct: Number.isInteger(pct) && pct > 0 && pct < 100 ? pct : null,
    start: clean(raw.start),
    end: clean(raw.end),
    endsAt: clean(raw.endsAt),
    scope: ['all', 'viza', 'custom'].includes(raw.scope) ? raw.scope : 'all',
    ...(Array.isArray(raw.products) ? { products: raw.products.map(clean).filter(Boolean) } : {}),
  };
}

export function createCatalogSource({
  fetchImpl = globalThis.fetch,
  url = process.env.MOCQUA_CATALOG_URL || DEFAULT_URL,
  origin = shopOrigin(),
  ttlMs = Number(process.env.CATALOG_TTL_MS) || 2 * 60 * 1000,
  timeoutMs = Number(process.env.CATALOG_TIMEOUT_MS) || 25_000,
  failCooldownMs = Number(process.env.CATALOG_FAIL_COOLDOWN_MS) || 60_000,
  bundle = true,
  // Workers: bản danh mục trong repo được nạp sẵn (không đọc được file bằng fs).
  bundleData = null,
} = {}) {
  let cache = null;
  let pending = null;
  let failedAt = 0;

  async function pullOnce() {
    const target = new URL(url);
    if (target.protocol !== 'https:' && target.protocol !== 'http:') throw new Error('catalog-url');
    const response = await fetchImpl(target, {
      headers: { accept: 'application/json', 'user-agent': 'MocQua-ai-server' },
      signal: AbortSignal.timeout(timeoutMs),
    });
    if (!response.ok) throw httpError(response.status);
    const payload = await response.json();
    if (!payload || !Array.isArray(payload.products)) throw new Error('catalog-shape');
    const shipping = readShipping(payload.shipping);
    const items = compactCatalog(payload, { origin });
    if (Array.isArray(payload.landings)) {
      for (const landing of payload.landings.slice().reverse()) {
        const slug = clean(landing?.slug);
        const productId = clean(landing?.productId);
        if (!slug || !productId || !/^[a-z0-9-]+$/i.test(slug)) continue;
        for (const item of items) {
          if (item.shopId === productId || item.id === productId) {
            item.landingUrl = `${origin}/m/${slug}`;
            const landingSku = clean(landing?.sku);
            if (Number.isInteger(landing?.price) && landing.price > 0 && (!landingSku || item.sku === landingSku)) item.landingPrice = landing.price;
          }
        }
      }
    }
    const combos = Array.isArray(payload.combos)
      ? payload.combos.map((c) => ({ sku: clean(c?.sku), parts: Array.isArray(c?.parts) ? c.parts.map(clean).filter(Boolean) : [] })).filter((c) => c.sku && c.parts.length)
      : [];
    const orderTiers = Array.isArray(payload.orderTiers)
      ? payload.orderTiers.filter((t) => Number.isInteger(t?.min) && Number.isInteger(t?.pct)).map((t) => ({ min: t.min, pct: t.pct }))
      : [];
    return { items, combos, orderTiers, ...(Array.isArray(payload.landings) ? { landingsLive: true } : {}), updated: clean(payload.updated), ...(shipping ? { shipping } : {}), promo: readPromo(payload.promo), holiday: readHoliday(payload.holiday) };
  }

  async function pull() {
    try {
      return await pullOnce();
    } catch (err) {
      // 429: gọi lại ngay làm Cloudflare siết chặt hơn. Lỗi khác thử một lần.
      if (err?.status === 429) throw err;
      console.error('catalog fetch failed, retrying', err instanceof Error ? err.message : 'error');
      return pullOnce();
    }
  }

  function bundledCatalog() {
    if (bundleData && Array.isArray(bundleData.products) && bundleData.products.length) {
      const shipping = readShipping(bundleData.shipping);
      return {
        items: compactCatalog(bundleData, { origin }),
        updated: clean(bundleData.updated) || 'bundle',
        ...(shipping ? { shipping } : {}),
        promo: readPromo(bundleData.promo),
      };
    }
    return bundle ? readBundle(origin) : null;
  }

  function remember(data, at) {
    cache = { at, data };
    return data;
  }

  return async function loadCatalog(now = Date.now()) {
    if (cache && now - cache.at < ttlMs) return { ok: true, stale: false, ...cache.data };
    if (cache && failedAt && now - failedAt < failCooldownMs) return { ok: true, stale: true, ...cache.data };
    if (!pending) pending = pull().finally(() => { pending = null; });
    try {
      const data = await pending;
      remember(data, now);
      failedAt = 0;
      return { ok: true, stale: false, ...data };
    } catch (err) {
      console.error('catalog fetch failed', err instanceof Error ? err.message : 'error');
      failedAt = now;
      if (cache) return { ok: true, stale: true, ...cache.data };
      const seeded = bundledCatalog();
      if (seeded) {
        remember(seeded, now - ttlMs);
        return { ok: true, stale: true, bundled: true, ...seeded };
      }
      return { ok: false, stale: false, items: [], updated: '' };
    }
  };
}
