// Kho Mộc Quả: trang bán một món. Giá và ảnh đọc từ danh mục đang bán, không ghi số trong code.
import crypto from 'node:crypto';
import { shopContact } from './contact.js';
import { getProductPage, getShopCatalog } from './catalog.js';
import { comboDeals, dealBySku } from './deals.js';
import { getSettings } from './db.js';
import { ORDER_TIERS, kfmt } from './promo.js';
import { readWholesaleTiers } from './wholesale.js';
import { readLandingRow, writeLandingRow } from './landing-store.js';
import { persistEdits } from './durable.js';
import { esc, problem, vnd } from './format.js';
import { headTags, absoluteUrl, jsonLdTag } from './seo.js';
import { SHIP_ANSWER, fallbackCopy, landingFaqs, voiceDocument, writeLandingCopy } from './landing-copy.js';
import { applyPlaceholders, ban3Document, placeholderKeys } from './landing-ban3.js';
import { applyBan4Fills, applyBan4Tokens, ban4Document, filledFaqs, hasBan4, renderBan4 } from './landing-ban4.js';

export const LANDING_PREFIX = '/m';

// Viza Food trước: Yummy rồi Cheers+. Tên mít lấy đúng danh mục, không gọi Ri6.
export const FLAGSHIP_IDS = [
  'sau-rieng-say-thang-hoa-yummy',
  'sau-rieng-say-thang-hoa-cheers',
  'xoai-say-deo',
  'xoai-say-deo-muoi-ot',
  'mit-say-gion',
  'mang-cut-say-thang-hoa-goodgood',
  'thom-say-deo',
  'vz-mix-cb-ch-mit',
  'vz-mix-cb-xmi',
  'vz-mix-cb-ymmc',
];

const TONES = new Set(['tet', 'anvat', 'qua']);
const RESERVED = new Set([
  'admin', 'api', 'assets', 'combo', 'css', 'cua-hang', 'danh-muc', 'don', 'favicon',
  'gio-hang', 'healthz', 'hop-qua', 'icons', 'index', 'js', 'm', 'media', 'offline',
  'robots', 'san-pham', 'sitemap', 'so-sanh', 'static', 'sw', 'thanh-toan', 'tra-cuu',
]);

const FROM = 'àáạảãâầấậẩẫăằắặẳẵèéẹẻẽêềếệểễìíịỉĩòóọỏõôồốộổỗơờớợởỡùúụủũưừứựửữỳýỵỷỹđ';
const TO = 'aaaaaaaaaaaaaaaaaeeeeeeeeeeeiiiiiooooooooooooooooouuuuuuuuuuuyyyyyd';

let viewPersistAt = 0;

const SHARE_SOURCES = [
  ['facebook', 'Facebook', ''],
  ['zalo', 'Zalo', ''],
  ['tiktok', 'TikTok', ''],
  ['instagram', 'Instagram', 'dán vào bio hoặc sticker link trong Story'],
  ['messenger', 'Messenger', ''],
  ['youtube', 'YouTube', ''],
  ['qr', 'Mã QR', ''],
  ['share', 'Chia sẻ', ''],
];
const UTM_OK = new Set(SHARE_SOURCES.map(([id]) => id));

export function shareStamp(page) {
  const t = Date.parse(page?.updatedAt || page?.createdAt || '');
  const n = Number.isFinite(t) ? Math.floor(t / 1000) : 0;
  return n.toString(36);
}

export function landingLink(page, source) {
  const stamp = shareStamp(page);
  return absoluteUrl(`${LANDING_PREFIX}/${page.slug}?utm_source=${source}&v=${stamp}`);
}

export function slugify(text) {
  let out = '';
  for (const ch of String(text || '').toLowerCase()) {
    const i = FROM.indexOf(ch);
    out += i >= 0 ? TO[i] : ch;
  }
  return out
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '')
    .slice(0, 70);
}

function emptyBundle() {
  return {
    enabled: false,
    copyVoice: 'off',
    shareMode: 'copy',
    copies: {},
    fills: {},
    flagships: FLAGSHIP_IDS.map((productId) => ({ productId, on: true })),
    pages: [],
  };
}

function cleanReview(raw) {
  const name = clip(raw?.name, 80);
  const text = clip(raw?.text, 500);
  const photo = safeImage(raw?.photo);
  if (name.length < 2 || text.length < 8) return null;
  if (/thần thánh|số 1|\bri\s*6\b/i.test(`${name} ${text}`)) return null;
  return { name, text, ...(photo ? { photo } : {}) };
}

function normalizeBundle(raw) {
  const base = emptyBundle();
  if (!raw || typeof raw !== 'object') return base;
  const pages = Array.isArray(raw.pages) ? raw.pages.slice(0, 80).map(normalizePage).filter(Boolean) : [];
  const flagships = Array.isArray(raw.flagships) && raw.flagships.length
    ? raw.flagships.slice(0, 40).map((row) => ({
      productId: clip(row?.productId, 80),
      on: row?.on !== false,
    })).filter((row) => row.productId)
    : base.flagships;
  const copyVoice = ['off', 'trial', 'public'].includes(raw.copyVoice) ? raw.copyVoice : 'off';
  const shareMode = raw.shareMode === 'open' ? 'open' : 'copy';
  return { enabled: raw.enabled === true, copyVoice, shareMode, copies: normalizeCopies(raw.copies), fills: normalizeFills(raw.fills), flagships, pages };
}

function normalizePage(raw) {
  if (!raw || typeof raw !== 'object') return null;
  const id = clip(raw.id, 40);
  const slug = slugify(raw.slug);
  if (!id || !slug) return null;
  const reviews = Array.isArray(raw.reviews) ? raw.reviews.map(cleanReview).filter(Boolean).slice(0, 12) : [];
  const priceOverride = Number.isInteger(raw.priceOverride) && raw.priceOverride >= 1000 ? raw.priceOverride : null;
  return {
    id,
    productId: clip(raw.productId, 80),
    sku: clip(raw.sku, 80),
    tone: TONES.has(raw.tone) ? raw.tone : 'anvat',
    form: ['tui', 'combo', 'hop'].includes(raw.form) ? raw.form : 'tui',
    name: clip(raw.name, 140),
    priceOverride,
    image: safeImage(raw.image),
    description: clip(raw.description, 8000, { lines: true }),
    slug,
    status: raw.status === 'published' ? 'published' : 'draft',
    createdAt: clip(raw.createdAt, 40) || new Date().toISOString(),
    updatedAt: clip(raw.updatedAt, 40) || clip(raw.createdAt, 40) || new Date().toISOString(),
    copyKind: raw.copyKind === 'custom' ? 'custom' : raw.copyKind === 'template' ? 'template' : '',
    voice: raw.voice === 'v1' || raw.voice === 'v2' ? raw.voice : '',
    edition: raw.edition === 'cu' || raw.edition === 'v3' || raw.edition === 'v4' ? raw.edition : 'cuon',
    views: Math.max(0, Math.floor(Number(raw.views) || 0)),
    orders: Math.max(0, Math.floor(Number(raw.orders) || 0)),
    revenue: Math.max(0, Math.floor(Number(raw.revenue) || 0)),
    reviews,
    sourcePath: clip(raw.sourcePath, 160),
  };
}

export function readBundle() {
  return normalizeBundle(readLandingRow() || emptyBundle());
}

function saveBundle(bundle, { persist = true } = {}) {
  const saved = writeLandingRow(normalizeBundle(bundle));
  if (persist) persistEdits().catch(() => {});
  return normalizeBundle(saved);
}

export function replaceLandingBundle(raw) {
  return writeLandingRow(normalizeBundle(raw));
}

function catalog() {
  return getShopCatalog();
}

function productById(id) {
  const found = getProductPage(id);
  return found?.product || null;
}

function mentionsRi6(item) {
  return /ri\s*6/i.test(`${item?.id || ''} ${item?.name || ''}`);
}

function formKind(product) {
  if (!product) return 'tui';
  if (product.cat === 'set') return 'hop';
  if (product.mixed || (Array.isArray(product.comboOf) && product.comboOf.length)) return 'combo';
  return 'tui';
}

export function landingCopyFor(product, tone = 'anvat') {
  const variant = (product?.variants || [])[0];
  const facts = { ...factsOf(product, variant), form: formKind(product) };
  return voiceDocument(facts, tone);
}

function formLabel(kind) {
  if (kind === 'combo') return 'combo';
  if (kind === 'hop') return 'hộp quà';
  return 'túi lẻ';
}

function variantOf(product, sku) {
  return (product?.variants || []).find((variant) => variant.sku === sku) || product?.variants?.[0] || null;
}

function offerOf(product, sku, deals) {
  const variant = variantOf(product, sku);
  if (!product || !variant || !(variant.price > 0)) return null;
  const deal = deals.get(variant.sku);
  const retailSum = deal && deal.sum > variant.price ? deal.sum : null;
  const compareAt = variant.compareAt > variant.price ? variant.compareAt : null;
  return {
    productId: product.id,
    sku: variant.sku,
    kind: formKind(product),
    name: product.name,
    weight: variant.w || product.weightLabel || '',
    price: variant.price,
    compareAt,
    promoSpecial: !!(compareAt && variant.promo?.special),
    promoLabel: compareAt && variant.promo?.special ? (variant.promo.label || `Khuyến mãi đặc biệt · Giảm ${vnd(compareAt - variant.price)}`)
      : compareAt && variant.promo?.holiday ? (variant.promo.label || 'Giá khuyến mãi') : '',
    retailSum,
    oos: !!(product.oos || variant.oos),
    images: imagesOf(product, variant),
    sourcePath: `/san-pham/${product.id}`,
  };
}

function imagesOf(product, variant) {
  const list = [];
  const push = (src) => {
    const value = String(src || '').trim();
    if (!/^\/(assets|media)\//.test(value) || value.includes('..')) return;
    if (!list.includes(value)) list.push(value);
  };
  push(variant?.img);
  push(product.cardImg);
  for (const shot of product.gallery || []) push(shot.src);
  for (const shot of product.photos || []) push(shot.src);
  return list.slice(0, 8);
}

export function formsFor(productId) {
  const shop = catalog();
  const deals = dealBySku(shop);
  const product = productById(productId);
  if (!product || mentionsRi6(product)) return [];
  const rows = [];
  const pushProduct = (item) => {
    if (!item || item.hidden || mentionsRi6(item)) return;
    for (const variant of item.variants || []) {
      const offer = offerOf(item, variant.sku, deals);
      if (!offer) continue;
      rows.push({
        ...offer,
        label: `${formLabel(offer.kind)} · ${item.name} · ${offer.weight}`,
      });
    }
  };
  pushProduct(product);
  for (const id of product.related || []) {
    if (id === product.id) continue;
    const related = productById(id);
    if (!related || formKind(related) === 'tui') continue;
    pushProduct(related);
  }
  if (formKind(product) !== 'hop' && product.fruitName) {
    const fruit = product.fruitName.toLowerCase();
    const sets = shop.products.filter((item) => item.cat === 'set' && !item.hidden && String(item.name || '').toLowerCase().includes(fruit)).slice(0, 1);
    for (const set of sets) pushProduct(productById(set.id));
  }
  return rows;
}

function factsOf(product, variant) {
  const sections = product.sections || [];
  const textOf = (key) => sections.filter((section) => section.k === key).flatMap((section) => section.p || []).join(' ');
  const spec = sections.flatMap((section) => section.spec || []);
  const specLine = (label) => {
    const hit = spec.find((row) => new RegExp(label, 'i').test(row[0] || ''));
    return hit ? hit.slice(1).join(' ') : '';
  };
  const blob = [product.short, product.intro, product.makerNote, textOf('huong'), textOf('spec'), spec.map((row) => row.join(' ')).join(' ')].join('\n');
  return {
    id: product.id,
    name: product.name,
    weight: variant?.w || product.weightLabel || '',
    brand: product.brandName || product.makerName || '',
    fruit: product.fruitName || '',
    origin: specLine('xuất xứ|nguồn|nhà sản xuất') || textOf('nguon') || product.makerNote || '',
    taste: textOf('huong') || product.short || '',
    ingredients: specLine('thành phần|dấu trên nhãn') || '',
    storage: textOf('dung') || '',
    pack: specLine('quy cách|khối lượng|bao bì') || variant?.w || '',
    short: product.short || '',
    claims: blob,
    cat: product.cat || '',
    maker: product.maker || '',
    process: textOf('cach'),
    expiry: specLine('hsd|hạn dùng|ngày sản xuất'),
    parts: comboParts(product),
  };
}

function comboParts(product) {
  const skus = Array.isArray(product?.comboOf) ? product.comboOf : [];
  if (!skus.length) return [];
  const bySku = new Map();
  for (const item of catalog().products) {
    for (const variant of item.variants || []) bySku.set(variant.sku, { item, variant });
  }
  const rows = new Map();
  for (const sku of skus) {
    const hit = bySku.get(sku);
    if (!hit) continue;
    const prev = rows.get(hit.item.id);
    if (prev) prev.qty += 1;
    else rows.set(hit.item.id, {
      name: hit.item.name,
      fruit: hit.item.fruitName || '',
      cat: hit.item.cat || '',
      short: hit.item.short || '',
      weight: hit.variant.w || '',
      qty: 1,
    });
  }
  return [...rows.values()];
}

function ticksFor(facts) {
  const text = facts.claims || '';
  const real = /chính hãng/i.test(text) ? 'Hàng chính hãng' : 'Nguyên túi từ shop';
  const clean = /không chất bảo quản|không chất phụ gia|no preservatives|no additives|100%\s*natural|thành phần 100%/i.test(text)
    ? 'Không chất bảo quản'
    : 'Xem thành phần trên bao bì';
  return [real, clean, 'Giao từ TP.HCM'];
}

function ban4ShipPolicy() {
  const settings = getSettings();
  const tiers = [...ORDER_TIERS].sort((a, b) => a.min - b.min)
    .map((tier) => `từ ${vnd(tier.min)} giảm ${tier.pct}%`)
    .join(', ');
  return `${shipLine(settings)} Chiết khấu theo đơn: ${tiers}.`;
}

const BAN4_COMBOS = {
  'mit-say-gion': ['vz-mix-cb4-kita-fh', 'vz-mix-cb3-an-vat', 'vz-mix-cb-ch-mit', 'vz-mix-cb-xmi'],
  'mang-cut-say-thang-hoa-goodgood': ['vz-mix-cb3-thang-hoa', 'vz-mix-cb-ymmcmo', 'combo-xoai-mangcut-saurieng'],
  'xoai-say-deo-muoi-ot': ['vz-mix-cb4-kita-fh'],
  'coc-say-deo-muoi-ot-goodgood': ['vz-gg-cb-xc'],
  'sau-rieng-say-thang-hoa-yummy': ['vz-mix-cb-ymo', 'vz-mix-cb-ymmc', 'vz-mix-cb-ymmcmo', 'vz-mix-cb3-thang-hoa', 'vz-ym-cb-sr'],
  'sau-rieng-say-thang-hoa-cheers': ['vz-mix-cb-ch-mit'],
  'xoai-say-deo': ['vz-mix-cb-xmi', 'combo-xoai-mangcut-saurieng', 'vz-mix-cb3-an-vat', 'vz-mix-cb4-kita-fh', 'vz-mix-cb-xth', 'vz-fh-cb350', 'combo-xoai-say-deo-100g'],
  'thom-say-deo': ['vz-mix-cb-xth', 'vz-gg-cb3-deo'],
  'vz-mix-cb-xmi': [],
  'vz-mix-cb-ymmc': [],
  'vz-mix-cb3-thang-hoa': [],
  'vz-mix-cb-ch-mit': [],
};

function ban4Deals(offer, ids) {
  const wanted = new Set(ids);
  const hits = comboDeals(catalog()).filter((deal) => wanted.has(deal.id) && deal.save > 0 && deal.slots.some((slot) => slot.accept.has(offer.sku)));
  const byId = new Map();
  for (const deal of hits) {
    const prev = byId.get(deal.id);
    if (!prev || deal.isDefault) byId.set(deal.id, deal);
  }
  return ids.map((id) => byId.get(id)).filter(Boolean);
}

function ban4ComboHtml(offer, ids) {
  const deals = ban4Deals(offer, ids);
  if (!deals.length) return '';
  const combos = deals.map((deal) => `<li><a href="${esc(deal.href)}">${esc(deal.name)}</a> tiết kiệm ${esc(vnd(deal.save))} so với mua từng món.</li>`).join('');
  return `<ul>${combos}</ul>`;
}

function ban4ComboSelfHtml(offer, product) {
  const save = offer.retailSum > offer.price ? offer.retailSum - offer.price : 0;
  const saveLine = offer.promoSpecial
    ? `<p>${esc(offer.promoLabel)} so với giá gốc ${esc(vnd(offer.compareAt))}.${save > 0 ? ` So với mua từng túi (${esc(vnd(offer.retailSum))}), combo tiết kiệm ${esc(vnd(save))}.` : ''}</p>`
    : save > 0 ? `<p>Combo này tiết kiệm ${esc(vnd(save))} so với mua từng túi.</p>` : '';
  const tries = (product?.related || []).map((id) => productById(id)).filter(Boolean).map((item) => {
    const label = item.id === 'sau-rieng-say-thang-hoa-yummy'
      ? 'Thử túi lẻ Sầu riêng sấy thăng hoa Yummy'
      : `Thử túi lẻ ${item.name}`;
    return `<li><a href="/san-pham/${esc(item.id)}">${esc(label)}</a></li>`;
  }).join('');
  return `${saveLine}${tries ? `<p>Muốn ăn thử trước:</p><ul>${tries}</ul>` : ''}`;
}

function ban4OfferHtml(offer, { combos = true } = {}) {
  const settings = getSettings();
  const nudge = shipNudge(offer.price, settings);
  const discounts = discountLines(settings, 'tui').map((line) => `<p>${esc(line)}</p>`).join('');
  const comboBlock = combos ? ban4ComboHtml(offer, ['vz-mix-cb-msr', 'vz-mix-cb3-hat-sr']) : '';
  return `<p>${esc(shipLine(settings))}</p>${nudge ? `<p>${esc(nudge)}</p>` : ''}${discounts}${comboBlock ? `<p>Gợi ý combo tiết kiệm:</p>${comboBlock}` : ''}`;
}

function ban4TokenCtx(priceLabel, offer, facts) {
  const settings = getSettings();
  const price = Number(offer?.price) || 0;
  const free = Number(settings.freeShip) || 0;
  const remain = free > price ? free - price : 0;
  return {
    priceLabel,
    freeShipLabel: vnd(settings.freeShip),
    freeShipK: kfmt(settings.freeShip),
    shipFeeLabel: vnd(settings.shipFee),
    shipPolicy: ban4ShipPolicy(),
    weight: facts?.weight || offer?.weight || '',
    freeshipHint: remain > 0
      ? `Mua thêm ${vnd(remain)} để đạt mức freeship ${vnd(free)}.`
      : 'Đơn từ túi này đã đủ mức miễn phí giao.',
    freeshipLine: remain > 0
      ? `Chỉ cần thêm ${vnd(remain)} nữa là đạt đơn ${vnd(free)} để miễn phí giao hàng.`
      : 'Túi này đã đủ mức miễn phí giao hàng.',
    shipFaq: `Đơn từ ${vnd(Number.isInteger(settings.giftMin) ? settings.giftMin : 199000)} phí ship ${vnd(settings.shipFee)}. Đơn từ ${vnd(free)} được miễn phí giao hàng.`,
    freeshipComboLine: remain > 0
      ? `Mua thêm ${vnd(remain)} (hoặc ghép combo) để đạt mốc miễn phí giao hàng ${vnd(free)}.`
      : 'Túi này đã đủ mức miễn phí giao hàng.',
    remainingLabel: vnd(remain),
  };
}

function liveShipText() {
  const settings = getSettings();
  const ship = Number(settings?.shipFee);
  const free = Number(settings?.freeShip);
  if (!Number.isInteger(ship) || !Number.isInteger(free)) return '';
  return `Phí giao ${vnd(ship)} khi đơn chưa tới ${vnd(free)}. Đơn từ ${vnd(free)} được miễn phí giao.`;
}

function shipLine(settings) {
  const ship = Number(settings?.shipFee);
  const free = Number(settings?.freeShip);
  if (!Number.isInteger(ship) || !Number.isInteger(free)) return 'Phí giao 30.000đ cho đơn từ 199k. Đơn từ 300.000đ được miễn phí giao.';
  return `Phí giao ${vnd(ship)} cho đơn từ 199k. Đơn từ ${vnd(free)} được miễn phí giao.`;
}

function shipNudge(price, settings) {
  const free = Number(settings?.freeShip);
  if (!Number.isInteger(free) || !(price > 0) || price >= free) return '';
  return `Thêm ${vnd(free - price)} nữa là được miễn phí giao`;
}

function combosContaining(sku) {
  const hits = comboDeals(catalog()).filter((deal) => deal.save > 0 && deal.slots.some((slot) => slot.accept.has(sku)));
  const byId = new Map();
  for (const deal of hits) {
    const prev = byId.get(deal.id);
    if (!prev || deal.save > prev.save) byId.set(deal.id, deal);
  }
  return [...byId.values()].sort((a, b) => b.save - a.save).slice(0, 3);
}

function discountLines(settings, form) {
  const lines = [...ORDER_TIERS].sort((a, b) => a.min - b.min).map((tier) => `Đơn từ ${vnd(tier.min)} giảm ${tier.pct}%.`);
  if (form !== 'hop') return lines;
  return lines.concat(readWholesaleTiers(settings).map((row) => `Từ ${row.minQty} hộp giảm ${row.pct}%.`));
}

function offerHtml(offer, form, { compact = false } = {}) {
  const settings = getSettings();
  const nudge = shipNudge(offer.price, settings);
  if (compact) {
    const combo = combosContaining(offer.sku)[0];
    const comboLine = combo
      ? `<p><a href="${esc(combo.href)}">${esc(combo.name)}</a> tiết kiệm ${esc(vnd(combo.save))} so với mua từng túi.</p>`
      : '';
    return `<section class="land__offer land__offer--late"><h2>Phí giao</h2><p>${esc(shipLine(settings))}</p>${nudge ? `<p>${esc(nudge)}</p>` : ''}${comboLine}</section>`;
  }
  const combos = combosContaining(offer.sku).map((deal) => `<li><a href="${esc(deal.href)}">${esc(deal.name)}</a> tiết kiệm ${esc(vnd(deal.save))} so với mua từng túi.</li>`).join('');
  const discounts = discountLines(settings, form).map((line) => `<p>${esc(line)}</p>`).join('');
  const listed = offer.compareAt > offer.price ? `<p>Giá niêm yết ${esc(vnd(offer.compareAt))}.</p>` : '';
  return `<section class="land__offer"><h2>Ưu đãi &amp; phí giao</h2><p>${esc(shipLine(settings))}</p>${nudge ? `<p>${esc(nudge)}</p>` : ''}${combos ? `<ul>${combos}</ul>` : ''}${discounts}${listed}</section>`;
}

function strikeOf(offer, shown) {
  if (offer.compareAt > shown) return offer.compareAt;
  if (offer.retailSum > shown) return offer.retailSum;
  return null;
}

function upsellOf(product) {
  for (const id of product.related || []) {
    const other = productById(id);
    if (!other || other.hidden || other.id === product.id) continue;
    const kind = formKind(other);
    const verb = kind === 'combo' ? 'Ghép với' : kind === 'hop' ? 'Xem' : 'Thử túi lẻ';
    return { href: `/san-pham/${encodeURIComponent(other.id)}`, line: `${verb} ${other.name}` };
  }
  return null;
}

function uniqueSlug(name, tone, pages, ignoreId) {
  const base = slugify(`${name}-${tone}`) || 'trang-ban';
  let slug = base;
  let n = 2;
  const taken = (value) => pages.some((page) => page.slug === value && page.id !== ignoreId) || RESERVED.has(value);
  while (taken(slug)) {
    slug = `${base}-${n}`;
    n += 1;
  }
  return slug;
}

export function landingAdminView() {
  const bundle = readBundle();
  const shop = catalog();
  const known = new Set(shop.products.map((item) => item.id));
  return {
    enabled: bundle.enabled,
    copyVoice: bundle.copyVoice || 'off',
    shareMode: bundle.shareMode === 'open' ? 'open' : 'copy',
    flagships: bundle.flagships.filter((row) => known.has(row.productId) && !/ri6/i.test(row.productId)).map((row) => {
      const product = productById(row.productId);
      return {
        productId: row.productId,
        on: row.on !== false,
        name: product?.name || row.productId,
        hasBan4: hasBan4(row.productId),
        forms: formsFor(row.productId),
      };
    }),
    catalog: shop.products.filter((item) => !item.hidden && !mentionsRi6(item)).map((item) => ({ id: item.id, name: item.name })),
    pages: bundle.pages.map(pageAdmin),
    zalo: `https://zalo.me/${shopContact.phones[0]?.tel || ''}`,
  };
}

function pageAdmin(page) {
  const product = productById(page.productId);
  const offer = product ? offerOf(product, page.sku, dealBySku(catalog())) : null;
  return {
    ...page,
    path: `${LANDING_PREFIX}/${page.slug}`,
    catalogPrice: offer?.price ?? null,
    compareAt: offer?.compareAt ?? null,
    retailSum: offer?.retailSum ?? null,
    images: offer?.images || [],
    oos: !!offer?.oos,
    editions: ['cu', 'v3', 'cuon', ...(hasBan4(page.productId) ? ['v4'] : [])],
    links: SHARE_SOURCES.map(([source, label, hint]) => ({
      source,
      label,
      hint,
      url: landingLink(page, source),
    })),
  };
}

export function ensureFlagships() {
  if (readLandingRow()) return readBundle();
  return saveBundle(emptyBundle(), { persist: false });
}

export function setShareMode(mode) {
  if (mode !== 'copy' && mode !== 'open') throw problem(400, 'Chọn Chép link hoặc Mở app.');
  const bundle = readBundle();
  bundle.shareMode = mode;
  return saveBundle(bundle);
}

export function setCopyVoice(voice) {
  if (!['off', 'trial', 'public'].includes(voice)) throw problem(400, 'Chọn Tắt, Thử nghiệm hoặc Công khai.');
  const bundle = readBundle();
  bundle.copyVoice = voice;
  return saveBundle(bundle);
}

export function setLandingEnabled(enabled) {
  const bundle = readBundle();
  bundle.enabled = enabled === true;
  return saveBundle(bundle);
}

export function saveFlagships(rows) {
  const shop = catalog();
  const known = new Set(shop.products.map((item) => item.id));
  const next = [];
  const seen = new Set();
  for (const row of Array.isArray(rows) ? rows : []) {
    const productId = clip(row?.productId, 80);
    if (!productId || seen.has(productId) || !known.has(productId) || /ri6/i.test(productId)) continue;
    seen.add(productId);
    next.push({ productId, on: row?.on !== false });
  }
  if (!next.length) throw problem(400, 'Chọn ít nhất một sản phẩm.');
  const bundle = readBundle();
  bundle.flagships = next;
  return saveBundle(bundle);
}

export async function createLanding({ productId, sku, tone }) {
  if (!TONES.has(tone)) throw problem(400, 'Chọn giọng Tết, ăn vặt hoặc quà biếu.');
  const product = productById(productId);
  const offer = product ? offerOf(product, sku, dealBySku(catalog())) : null;
  if (!offer) throw problem(400, 'Chưa thấy món này trong danh mục đang bán.');
  const variant = variantOf(product, offer.sku);
  const facts = factsOf(product, variant);
  const bundle = readBundle();
  const page = normalizePage({
    id: `lp_${crypto.randomBytes(4).toString('hex')}`,
    productId: offer.productId,
    sku: offer.sku,
    tone,
    form: offer.kind,
    name: offer.name,
    priceOverride: null,
    image: offer.images[0] || '',
    description: fallbackCopy(facts),
    slug: uniqueSlug(offer.name, tone, bundle.pages),
    status: 'draft',
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
    sourcePath: offer.sourcePath,
  });
  bundle.pages.unshift(page);
  saveBundle(bundle);
  return { page: pageAdmin(page), copySource: 'catalog' };
}

export function updateLanding(id, patch) {
  const bundle = readBundle();
  const page = bundle.pages.find((item) => item.id === id);
  if (!page) throw problem(404, 'Không thấy trang này.');
  if (patch.name != null) page.name = clip(patch.name, 140);
  if (patch.description != null) {
    const description = clip(patch.description, 8000, { lines: true });
    if (/thần thánh|số 1|\bri\s*6\b/i.test(description)) throw problem(400, 'Mô tả còn từ không dùng.');
    page.description = description;
    page.copyKind = 'custom';
  }
  if (patch.slug != null) {
    const slug = slugify(patch.slug);
    if (!slug || slug.length < 3 || RESERVED.has(slug)) throw problem(400, 'Đường dẫn này không dùng được.');
    if (bundle.pages.some((item) => item.slug === slug && item.id !== id)) throw problem(400, 'Đường dẫn đã có trang khác.');
    if (page.slug !== slug && bundle.copies?.[page.slug]) {
      bundle.copies[slug] = bundle.copies[page.slug];
      delete bundle.copies[page.slug];
    }
    page.slug = slug;
  }
  if (patch.priceOverride === null || patch.priceOverride === '') page.priceOverride = null;
  else if (patch.priceOverride != null) {
    const price = Number(patch.priceOverride);
    if (!Number.isInteger(price) || price < 1000 || price > 50000000) throw problem(400, 'Giá ghi chưa đúng.');
    page.priceOverride = price;
  }
  if (patch.image != null) page.image = safeImage(patch.image);
  if (patch.tone && TONES.has(patch.tone)) page.tone = patch.tone;
  if (patch.voice === '' || patch.voice === 'v1' || patch.voice === 'v2') page.voice = patch.voice;
  if (patch.edition === 'cu' || patch.edition === 'v3' || patch.edition === 'cuon' || (patch.edition === 'v4' && hasBan4(page.productId))) {
    page.edition = patch.edition;
  }
  if (Array.isArray(patch.reviews)) page.reviews = patch.reviews.map(cleanReview).filter(Boolean).slice(0, 12);
  page.updatedAt = new Date().toISOString();
  saveBundle(bundle);
  return pageAdmin(page);
}

export async function rewriteLanding(id, options = {}) {
  const bundle = readBundle();
  const page = bundle.pages.find((item) => item.id === id);
  if (!page) throw problem(404, 'Không thấy trang này.');
  const product = productById(page.productId);
  const variant = variantOf(product, page.sku);
  if (!product || !variant) throw problem(400, 'Món này không còn trong danh mục.');
  const copy = await writeLandingCopy(factsOf(product, variant), page.tone, options);
  page.description = copy.text;
  page.copyKind = copy.source === 'ai' ? 'custom' : 'template';
  page.updatedAt = new Date().toISOString();
  saveBundle(bundle);
  return { page: pageAdmin(page), copySource: copy.source };
}

export function publishLanding(id, published) {
  const bundle = readBundle();
  const page = bundle.pages.find((item) => item.id === id);
  if (!page) throw problem(404, 'Không thấy trang này.');
  if (published) {
    const offer = productById(page.productId);
    if (!offer || !variantOf(offer, page.sku)) throw problem(400, 'Món này không còn trong danh mục.');
    if (!page.name || !page.slug) throw problem(400, 'Điền tên và đường dẫn trước khi đăng.');
  }
  page.status = published ? 'published' : 'draft';
  page.updatedAt = new Date().toISOString();
  saveBundle(bundle);
  return pageAdmin(page);
}

export function removeLanding(id) {
  const bundle = readBundle();
  const next = bundle.pages.filter((item) => item.id !== id);
  if (next.length === bundle.pages.length) throw problem(404, 'Không thấy trang này.');
  bundle.pages = next;
  saveBundle(bundle);
  return { ok: true };
}

function chosenImage(page, offer) {
  const want = String(page.image || '').split('?')[0];
  return (want && offer.images.find((src) => src.split('?')[0] === want)) || offer.images[0] || '';
}

export function landingShareModel(slug, { owner = false } = {}) {
  const hit = visiblePage(slugify(slug), owner);
  if (!hit) return null;
  const product = productById(hit.page.productId);
  const offer = product ? offerOf(product, hit.page.sku, dealBySku(catalog())) : null;
  if (!offer || !(offer.price > 0)) return null;
  const special = (offer.promoSpecial && offer.compareAt > offer.price) || (!!offer.promoLabel && offer.compareAt > offer.price);
  return {
    name: hit.page.name,
    priceLabel: vnd(offer.price),
    image: chosenImage(hit.page, offer),
    strikeLabel: special ? vnd(offer.compareAt) : '',
    promoLabel: special ? offer.promoLabel : '',
  };
}

function visiblePage(slug, owner) {
  const bundle = readBundle();
  const page = bundle.pages.find((item) => item.slug === slug);
  if (!page) return null;
  const live = page.status === 'published' && bundle.enabled;
  if (!live && !owner) return null;
  return { page, live, enabled: bundle.enabled };
}

export function renderLanding(slug, { owner = false, preview = false } = {}) {
  const hit = visiblePage(slugify(slug), owner);
  if (!hit) return null;
  const product = productById(hit.page.productId);
  const offer = product ? offerOf(product, hit.page.sku, dealBySku(catalog())) : null;
  if (!offer) return null;
  if (hit.live) {
    hit.page.views += 1;
    const bundle = readBundle();
    const stored = bundle.pages.find((item) => item.id === hit.page.id);
    if (stored) {
      stored.views = hit.page.views;
      const persist = Date.now() - viewPersistAt > 15 * 60 * 1000;
      if (persist) viewPersistAt = Date.now();
      saveBundle(bundle, { persist });
    }
  }
  const voice = readBundle().copyVoice || 'off';
  return { html: landingHtml(hit.page, product, offer, { owner, preview, live: hit.live, enabled: hit.enabled, voice }), live: hit.live };
}

function seesV2(page, { owner, preview, voice }) {
  if (owner && preview) return true;
  if (page.voice === 'v1') return false;
  if (page.voice === 'v2') return true;
  if (voice === 'public') return true;
  if (voice === 'trial') return !!owner;
  return false;
}

function publicSeesV2(page, voice) {
  if (page.voice === 'v1') return false;
  if (page.voice === 'v2') return true;
  return voice === 'public';
}

function landingHtml(page, product, offer, { owner, preview, live, enabled, voice }) {
  const shown = page.priceOverride || offer.price;
  const strike = strikeOf(offer, shown);
  const facts = { ...factsOf(product, variantOf(product, offer.sku)), form: page.form };
  const ticks = ticksFor(facts);
  const image = chosenImage(page, offer);
  const thumbs = offer.images.map((src) => `<button type="button" class="land__thumb" data-src="${esc(src)}"><img src="${esc(src)}" alt=""></button>`).join('');
  const upsell = upsellOf(product);
  const v2 = seesV2(page, { owner, preview, voice });
  const chosen = v2 ? chooseDocument(page, facts) : { doc: null, kind: 'cu' };
  const fills = readBundle().fills?.[page.productId] || {};
  const placeholders = (choice, showMarks) => {
    if (!choice.doc) return null;
    const apply = choice.kind === 'v4' ? applyBan4Fills : applyPlaceholders;
    return apply(choice.doc, fills, { showMarks });
  };
  const doc = placeholders(chosen, !!(owner && preview));
  const faqs = withLiveShip(doc ? doc.faqs : landingFaqs());
  const story = doc
    ? sectionsHtml(doc.sections, faqs, doc.intro)
    : `${prose(page.description)}${String(page.description || '').includes(faqs[0].a) ? '' : sectionsHtml([], faqs)}`;
  const reviews = page.reviews.length ? `<section class="land__reviews"><h2>Khách đã mua</h2><ul>${page.reviews.map((review) => `<li>${review.photo ? `<img src="${esc(review.photo)}" alt="">` : ''}<b>${esc(review.name)}</b><p>${esc(review.text)}</p></li>`).join('')}</ul></section>` : '';
  const banner = page.status === 'published' && !enabled
    ? `<p class="land__banner">Công tắc trang bán đang tắt. Khách chưa mở được.</p>`
    : '';
  const privateBadge = page.status !== 'published'
    ? `<p class="land__trial">Bản riêng tư — khách chưa thấy</p>`
    : '';
  const trialBadge = v2 && !publicSeesV2(page, voice)
    ? `<p class="land__trial">Bản xem thử — khách chưa thấy</p>`
    : '';
  const priceNote = page.priceOverride && page.priceOverride !== offer.price
    ? `<p class="land__note">Giỏ tính theo danh mục đang bán: ${esc(vnd(offer.price))}.</p>`
    : '';
  const zalo = `https://zalo.me/${shopContact.phones[0]?.tel || ''}`;
  const publicV2 = publicSeesV2(page, voice);
  const publicChosen = publicV2 ? chooseDocument(page, facts) : { doc: null, kind: 'cu' };
  const publicDoc = placeholders(publicChosen, false);
  const useBan4 = chosen.kind === 'v4' && doc?.hero;
  const ban4Tokens = ban4TokenCtx(vnd(shown), offer, facts);
  const ban4Doc = useBan4 ? applyBan4Tokens(doc, ban4Tokens) : null;
  const ban4Public = useBan4 ? applyBan4Tokens(placeholders(chosen, false), ban4Tokens) : null;
  const description = useBan4
    ? String(ban4Public?.meta || ban4Doc?.meta || '')
    : publicDoc
      ? clip(publicDoc.meta, 160)
      : clip(page.description, 155).replace(/\s+/g, ' ');
  const pageTitle = useBan4 && (ban4Doc?.title || doc?.title)
    ? (ban4Doc.title || doc.title)
    : `${page.name} | Mộc Quả`;
  const lead = chosen.kind === 'v3' && doc?.lead ? `<p class="land__lead">${esc(doc.lead)}</p>` : '';
  const offerBlock = doc && chosen.kind !== 'v3' && chosen.kind !== 'v4' ? offerHtml(offer, page.form) : '';
  const offerLate = doc && chosen.kind === 'v3' ? offerHtml(offer, page.form, { compact: true }) : '';
  const ldFaqs = useBan4 ? filledFaqs(ban4Public.faqs) : faqs;
  const ban4Inner = useBan4 ? renderBan4(ban4Doc, {
    esc,
    ...ban4Tokens,
    strikeLabel: offer.compareAt > shown ? vnd(offer.compareAt) : '',
    promoLabel: offer.compareAt > shown ? (offer.promoLabel || '') : '',
    priceNote,
    zalo,
    sku: offer.sku,
    oos: offer.oos,
    shipText: liveShipText(),
    offerHtml: ban4OfferHtml(offer, { combos: !BAN4_COMBOS[facts.id] }),
    comboHtml: facts.form === 'combo' ? ban4ComboSelfHtml(offer, product) : ban4ComboHtml(offer, BAN4_COMBOS[facts.id] || []),
    link: linkProse,
    image,
    thumbs: thumbs ? `<div class="land__thumbs">${thumbs}</div>` : '',
  }) : '';
  const path = `${LANDING_PREFIX}/${page.slug}`;
  const sharePath = `${path}/share.jpg?v=${shareStamp(page)}`;
  const shareAbs = absoluteUrl(sharePath);
  const meta = headTags({
    title: pageTitle,
    description: description || product.short || page.name,
    path,
    image: sharePath,
    type: 'product',
    price: offer.price,
    noindex: !live,
  });
  const shareMeta = [
    `<meta property="og:image:secure_url" content="${esc(shareAbs)}">`,
    `<meta property="og:image:type" content="image/jpeg">`,
    `<meta property="og:image:width" content="1200">`,
    `<meta property="og:image:height" content="630">`,
    `<meta property="og:image:alt" content="${esc(page.name)}">`,
  ].join('\n');
  const body = useBan4
    ? `<main id="main" class="land land--v4" data-land="${esc(page.slug)}">
    ${banner}
    ${privateBadge}
    ${trialBadge}
    ${ban4Inner}
  </main>`
    : `<main id="main" class="land land--${esc(page.tone)}" data-land="${esc(page.slug)}">
    ${banner}
    ${privateBadge}
    ${trialBadge}
    <div class="wrap land__grid">
      <div class="land__media">
        <img id="land-photo" src="${esc(image)}" alt="${esc(page.name)}">
        ${thumbs ? `<div class="land__thumbs">${thumbs}</div>` : ''}
      </div>
      <div class="land__copy">
        <nav class="land__crumb" aria-label="Đường dẫn"><a href="/">Mộc Quả</a> <span>${esc(page.name)}</span></nav>
        <p class="land__kicker">${esc(formLabel(page.form))}</p>
        <h1>${esc(page.name)}</h1>
        <p class="land__price"><b>${esc(vnd(shown))}</b>${strike ? `<s>${esc(vnd(strike))}</s>` : ''}${offer.promoLabel ? `<span class="kmbadge land__promo">${esc(offer.promoLabel)}</span>` : ''}<small>${esc(offer.weight)}</small></p>
        ${priceNote}
        ${lead}
        <div class="land__actions">
          <a class="btn land__zalo" href="${esc(zalo)}" target="_blank" rel="noopener">Mua ngay qua Zalo</a>
          <button class="btn btn--ghost" type="button" id="land-add" data-add data-sku="${esc(offer.sku)}"${offer.oos ? ' disabled' : ''}>${offer.oos ? 'Hết hàng' : 'Thêm vào giỏ'}</button>
        </div>
        ${offerBlock}
        <ul class="land__ticks">${ticks.map((tick) => `<li>${esc(tick)}</li>`).join('')}</ul>
        <div class="land__prose">${story}</div>
        ${offerLate}
        ${reviews}
        ${upsell ? `<p class="land__upsell"><a href="${esc(upsell.href)}">${esc(upsell.line)}</a></p>` : ''}
      </div>
    </div>
  </main>`;
  return `<!doctype html>
<html lang="vi">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
${meta}
${shareMeta}
<meta name="theme-color" content="#F7F1E8">
<title>${esc(pageTitle)}</title>
<meta name="description" content="${esc(description || product.short || page.name)}">
<link rel="icon" href="/favicon.svg" type="image/svg+xml">
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link href="https://fonts.googleapis.com/css2?family=Be+Vietnam+Pro:wght@400;500;600&display=swap" rel="stylesheet">
<link rel="stylesheet" href="/static/css/shop.css">
<link rel="stylesheet" href="/static/css/landing.css">
${jsonLdTag([productLd(page, offer, image, path), faqLd(ldFaqs), crumbLd(page, path)])}
</head>
<body class="page-landing">
<a class="skip" href="#main">Tới nội dung</a>
<header class="top"><div class="wrap top__in">
  <a class="logo" href="/"><span class="logo__row">Mộc Quả<span class="logo__online">Cửa hàng trực tuyến</span></span><small>trái cây sấy</small></a>
  <nav class="top__nav" aria-label="Điều hướng">
    <a href="/cua-hang">Cửa hàng</a>
    <a href="/combo">Combo</a>
    <a href="/danh-muc">Danh mục</a>
  </nav>
  <a class="cartbtn" href="/gio-hang">Giỏ <span data-cart-count>0</span></a>
</div></header>
${body}
<footer class="foot"><div class="wrap foot__in"><div><b>Mộc Quả</b><p class="foot__online">Cửa hàng trực tuyến</p><p>${esc(shopContact.address)}</p><p><a href="${esc(zalo)}" target="_blank" rel="noopener">Zalo ${esc(shopContact.phones[0]?.display || '')}</a></p></div></div></footer>
<script type="module" src="/static/js/store.js"></script>
<script type="module" src="/static/js/landing.js"></script>
</body>
</html>`;
}

function liveShipAnswer() {
  const settings = getSettings();
  const min = Number.isInteger(settings.giftMin) ? settings.giftMin : 199000;
  return `Đơn từ ${vnd(min)} phí ship ${vnd(settings.shipFee)}. Đơn từ ${vnd(settings.freeShip)} được miễn phí giao hàng.`;
}

function withLiveShip(faqs) {
  return (faqs || []).map((item) => (
    item?.q === 'Phí giao hàng tính thế nào?' ? { ...item, a: liveShipAnswer() } : item
  ));
}

function linkProse(escaped) {
  const zalo = shopContact.phones[0] || {};
  return String(escaped || '')
    .replace(/\[\[([^\]|]+)\|(\/san-pham\/[a-z0-9-]+)\]\]/g, '<a href="$2">$1</a>')
    .replace(/\[\[zalo\]\]/g, `<a href="https://zalo.me/${esc(zalo.tel || '')}" target="_blank" rel="noopener">${esc(zalo.display || '')}</a>`);
}

function sectionsHtml(sections, faqs, intro) {
  const lead = String(intro || '').split(/\n+/).map((line) => line.trim()).filter(Boolean).map((line) => `<p>${linkProse(esc(line))}</p>`).join('');
  const blocks = sections.map((section) => `<section><h2>${esc(section.h)}</h2>${sectionParas(section).map((line) => `<p>${linkProse(esc(line))}</p>`).join('')}</section>`).join('');
  const questions = faqs?.length
    ? `<section><h2>Câu hỏi thường gặp</h2>${faqs.map((item) => `<details class="land__faq"><summary>${esc(item.q)}</summary><p>${esc(item.a)}</p></details>`).join('')}</section>`
    : '';
  return lead + blocks + questions;
}

function sectionParas(section) {
  if (Array.isArray(section?.p)) return section.p.map((line) => String(line || '').trim()).filter(Boolean);
  return String(section?.body || '').split(/\n+/).map((line) => line.trim()).filter(Boolean);
}

function chooseDocument(page, facts) {
  // Đã chọn Bản 4 thì dùng Bản 4. Chữ tự sửa vẫn giữ lại cho các bản còn lại.
  if (page.edition === 'v4' && hasBan4(facts.id)) return { doc: ban4Document(facts), kind: 'v4' };
  const saved = readBundle().copies?.[page.slug];
  if (saved) return { doc: saved, kind: 'saved' };
  if (page.edition === 'cu') return { doc: null, kind: 'cu' };
  if (page.edition === 'v3') return { doc: ban3Document(facts, page.tone), kind: 'v3' };
  return { doc: voiceDocument(facts, page.tone), kind: 'cuon' };
}

function plainVoice(value, max) {
  return String(value ?? '')
    .replace(/\r\n/g, '\n')
    .replace(/<br\s*\/?>/gi, '\n')
    .replace(/<\/p>/gi, '\n')
    .replace(/<[^>]*>/g, '')
    .replace(/&nbsp;/gi, ' ')
    .replace(/&amp;/gi, '&')
    .replace(/&lt;/gi, '<')
    .replace(/&gt;/gi, '>')
    .replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g, '')
    .replace(/<[^>]*>/g, '')
    .replace(/\n{3,}/g, '\n\n')
    .trim()
    .slice(0, max);
}

export function sanitizeVoice(raw) {
  const meta = plainVoice(raw?.meta, 160).replace(/\s+/g, ' ').trim();
  const intro = plainVoice(raw?.intro, 1200);
  const sections = (Array.isArray(raw?.sections) ? raw.sections : []).slice(0, 8).map((section) => ({
    h: plainVoice(section?.h, 80).replace(/\s+/g, ' ').trim(),
    body: plainVoice(section?.body, 4000),
  })).filter((section) => section.h && section.body);
  if (!meta) throw problem(400, 'Điền mô tả ngắn cho trang.');
  if (!sections.length) throw problem(400, 'Cần ít nhất một mục.');
  const given = (Array.isArray(raw?.faqs) ? raw.faqs : []).slice(0, 8).map((item) => ({
    q: plainVoice(item?.q, 180).replace(/\s+/g, ' ').trim(),
    a: plainVoice(item?.a, 800),
  })).filter((item) => item.q && item.a);
  const ship = given.find((item) => /phí giao/i.test(item.q));
  const faqs = given.filter((item) => !/phí giao/i.test(item.q));
  faqs.push({ q: ship?.q || 'Phí giao hàng thế nào?', a: SHIP_ANSWER });
  const blob = [meta, intro, ...sections.flatMap((section) => [section.h, section.body]), ...faqs.flatMap((item) => [item.q, item.a])].join('\n');
  if (/thần thánh|số 1|\bri\s*6\b/i.test(blob)) throw problem(400, 'Chữ còn từ không dùng.');
  return { meta, intro, sections, faqs };
}

function normalizeFills(raw) {
  const out = {};
  if (!raw || typeof raw !== 'object') return out;
  for (const [id, map] of Object.entries(raw).slice(0, 80)) {
    const productId = clip(id, 80);
    if (!productId || !map || typeof map !== 'object') continue;
    const prompts = {};
    for (const [key, value] of Object.entries(map).slice(0, 24)) {
      const prompt = clip(key, 180);
      const text = clip(value, 400);
      if (!prompt || !text) continue;
      if (/thần thánh|số 1|\bri\s*6\b/i.test(text)) continue;
      prompts[prompt] = text;
    }
    if (Object.keys(prompts).length) out[productId] = prompts;
  }
  return out;
}

function normalizeCopies(raw) {
  const out = {};
  if (!raw || typeof raw !== 'object') return out;
  for (const [key, value] of Object.entries(raw).slice(0, 80)) {
    const slug = slugify(key);
    if (!slug || !value || typeof value !== 'object') continue;
    try { out[slug] = sanitizeVoice(value); } catch { /* bản hỏng thì bỏ */ }
  }
  return out;
}

function pageFacts(page) {
  const product = productById(page.productId);
  const variant = variantOf(product, page.sku);
  if (!product || !variant) throw problem(400, 'Món này không còn trong danh mục.');
  return { ...factsOf(product, variant), form: page.form };
}

export function voiceEditor(id) {
  const page = readBundle().pages.find((item) => item.id === id);
  if (!page) throw problem(404, 'Không thấy trang này.');
  const facts = pageFacts(page);
  const bundle = readBundle();
  const rawBan4 = page.edition === 'v4' ? ban4Document(facts) : null;
  const rawBan3 = ban3Document(facts, page.tone);
  const fills = bundle.fills?.[page.productId] || {};
  const keys = placeholderKeys(rawBan4 || rawBan3);
  return {
    slug: page.slug,
    path: `${LANDING_PREFIX}/${page.slug}`,
    saved: bundle.copies[page.slug] || null,
    base: voiceDocument(facts, page.tone),
    edition: page.edition === 'cu' || page.edition === 'v3' || page.edition === 'v4' ? page.edition : 'cuon',
    placeholders: keys.map((key) => ({ key, value: fills[key] || '' })),
  };
}

export function saveFills(id, raw) {
  const bundle = readBundle();
  const page = bundle.pages.find((item) => item.id === id);
  if (!page) throw problem(404, 'Không thấy trang này.');
  const facts = pageFacts(page);
  const allowed = new Set(placeholderKeys((page.edition === 'v4' ? ban4Document(facts) : null) || ban3Document(facts, page.tone)));
  const incoming = raw?.fills && typeof raw.fills === 'object' ? raw.fills : {};
  const next = {};
  for (const [key, value] of Object.entries(incoming)) {
    const prompt = clip(key, 180);
    if (!prompt || !allowed.has(prompt)) continue;
    const text = clip(value, 400);
    if (!text) continue;
    if (/thần thánh|số 1|\bri\s*6\b/i.test(text)) throw problem(400, 'Chỗ điền còn từ không dùng.');
    next[prompt] = text;
  }
  if (Object.keys(next).length) bundle.fills[page.productId] = next;
  else delete bundle.fills[page.productId];
  saveBundle(bundle);
  return voiceEditor(id);
}

export function saveVoice(id, raw) {
  const bundle = readBundle();
  const page = bundle.pages.find((item) => item.id === id);
  if (!page) throw problem(404, 'Không thấy trang này.');
  bundle.copies[page.slug] = sanitizeVoice(raw);
  saveBundle(bundle);
  return bundle.copies[page.slug];
}

export function clearVoice(id) {
  const bundle = readBundle();
  const page = bundle.pages.find((item) => item.id === id);
  if (!page) throw problem(404, 'Không thấy trang này.');
  delete bundle.copies[page.slug];
  saveBundle(bundle);
  return voiceEditor(id);
}

function productLd(page, offer, image, path) {
  return {
    '@type': 'Product',
    name: page.name,
    image: absoluteUrl(image || ''),
    brand: { '@type': 'Brand', name: 'Mộc Quả' },
    offers: {
      '@type': 'Offer',
      priceCurrency: 'VND',
      price: offer.price,
      availability: offer.oos ? 'https://schema.org/OutOfStock' : 'https://schema.org/InStock',
      url: absoluteUrl(path),
    },
  };
}

function faqLd(faqs) {
  return {
    '@type': 'FAQPage',
    mainEntity: faqs.map((item) => ({
      '@type': 'Question',
      name: item.q,
      acceptedAnswer: { '@type': 'Answer', text: item.a },
    })),
  };
}

function crumbLd(page, path) {
  return {
    '@type': 'BreadcrumbList',
    itemListElement: [
      { '@type': 'ListItem', position: 1, name: 'Mộc Quả', item: absoluteUrl('/') },
      { '@type': 'ListItem', position: 2, name: page.name, item: absoluteUrl(path) },
    ],
  };
}

function prose(text) {
  return String(text || '').split(/\n+/).map((line) => line.trim()).filter(Boolean).map((line) => `<p>${esc(line)}</p>`).join('');
}

export function publicLandingPaths() {
  const bundle = readBundle();
  if (!bundle.enabled) return [];
  return bundle.pages.filter((page) => page.status === 'published').map((page) => `${LANDING_PREFIX}/${page.slug}`);
}

// Chỉ trang bán đã đăng và khách xem được, để bot lấy đúng link landing từ danh mục live.
export function publicLandingMap() {
  const bundle = readBundle();
  if (!bundle.enabled) return [];
  const rows = [];
  for (const page of bundle.pages) {
    if (page.status !== 'published') continue;
    const product = productById(page.productId);
    if (!product) continue;
    const row = { slug: page.slug, productId: String(product.id || page.productId) };
    // Giá riêng ghi trên landing (nếu chủ shop đặt); giỏ hàng vẫn tính theo giá danh mục.
    if (Number.isInteger(page.priceOverride) && page.priceOverride > 0) {
      const offer = offerOf(product, page.sku, dealBySku(catalog()));
      row.price = page.priceOverride;
      if (offer?.price > 0) row.catalogPrice = offer.price;
      if (offer?.sku) row.sku = String(offer.sku);
    }
    rows.push(row);
  }
  // Trang ăn vặt thường dùng trước trang theo mùa.
  return rows.sort((a, b) => Number(b.slug.endsWith('-anvat')) - Number(a.slug.endsWith('-anvat')));
}

export function appendLandingSitemap(xml) {
  const paths = publicLandingPaths();
  if (!paths.length) return xml;
  const extra = paths.map((pathname) => `  <url><loc>${esc(absoluteUrl(pathname))}</loc></url>`).join('\n');
  return String(xml).replace('</urlset>', `${extra}\n</urlset>`);
}

export function noteWithLanding(req, customer) {
  const hit = landingCookie(req);
  if (!hit) return customer;
  const tag = `[trang:${hit.slug}${hit.utm ? ` utm:${hit.utm}` : ''}]`;
  const note = `${customer.note ? `${customer.note} ` : ''}${tag}`.slice(0, 400);
  return { ...customer, note, landingSlug: hit.slug, landingUtm: hit.utm };
}

export function recordLandingSale(slug, total) {
  if (!slug) return;
  const bundle = readBundle();
  if (!bundle.enabled) return;
  const page = bundle.pages.find((item) => item.slug === slug && item.status === 'published');
  if (!page) return;
  page.orders += 1;
  page.revenue += Math.max(0, Math.floor(Number(total) || 0));
  saveBundle(bundle);
}

function landingCookie(req) {
  const raw = String(req.headers?.cookie || '');
  const match = raw.match(/(?:^|;\s*)mq_land=([^;]+)/);
  if (!match) return null;
  let value = match[1];
  try { value = decodeURIComponent(value); } catch { /* giữ nguyên */ }
  const [slugRaw, utmRaw] = value.split('|');
  const slug = slugify(slugRaw);
  const utm = UTM_OK.has(utmRaw) ? utmRaw : '';
  if (!slug) return null;
  return { slug, utm };
}

function safeImage(value) {
  const src = String(value || '').trim();
  if (!src) return '';
  if (!/^\/(assets|media)\/[A-Za-z0-9._~/-]+$/.test(src.split('?')[0])) return '';
  if (src.includes('..')) return '';
  return src.slice(0, 240);
}

function clip(value, max, { lines = false } = {}) {
  const text = lines
    ? String(value ?? '').replace(/[ \t]+\n/g, '\n').replace(/\n{3,}/g, '\n\n').trim()
    : String(value ?? '').replace(/\s+/g, ' ').trim();
  return text.slice(0, max);
}
