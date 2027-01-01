import { esc, vnd } from './format.js';
import { brandOrder, replacementsFor } from './catalog.js';
import { STATUSES, getSettings } from './db.js';
import { bannerText, isComboProduct, ORDER_TIERS, promoTiers, tierTitle, shortMoney } from './promo.js';
import { chooserOptions, giftBox, listGiftBoxes, swapPool } from './giftbox.js';
import { quoteBox } from '../web/js/giftbox-core.js';
import { shopContact } from './contact.js';
import { dealBySku } from './deals.js';
import { bankConfig } from './vietqr.js';
import { aiHealthUrl } from './warmup.js';
import { PAGE_SEO, faqBlock, headTags, homeJsonLd, homeSeo, jsonLdTag, pageCopy, productDescription, productFaqs, productJsonLd, productTitle, shopSeo } from './seo.js';
import { getSiteCopy } from './content.js';
import { dressAlts, premiumTruth, previewTag, showCopy } from './copy-preview.js';
import { readWholesaleTiers } from './wholesale.js';

const PROC = ['deo', 'thanghoa', 'gion', 'kho'];
// Câu mở đầu cho băng tiêu đề từng nhóm ở /cua-hang (chỉ trang Cửa hàng dùng).
const CAT_INTRO = {
  deo: 'Dẻo mềm, ngọt chua tự nhiên của trái chín: xoài, mít, thơm, mãng cầu.',
  thanghoa: 'Sấy lạnh thăng hoa: giòn tan, giữ trọn màu và mùi trái chín, nổi nhất là sầu riêng.',
  gion: 'Giòn rụm, ít ngọt, món nhâm nhi bán chạy, đứng đầu là mít Thái.',
  kho: 'Sấy khô truyền thống, vị đậm, để được lâu.',
  omai: 'Ô mai, xí muội chua cay mặn ngọt, vị Tết và vị tuổi thơ.',
  set: 'Set quà và hộp mứt Tết đóng sẵn, gói đẹp để biếu.',
  hat: 'Hạt dinh dưỡng rang mộc: mắc ca, điều, hạt sen, dẻ cười.',
};
const BAND_MIN = 4;
const EXTRA = ['omai', 'set', 'hat'];
// Nổi bật lấy từ danh mục (featured = thứ tự). Món đang khuyến mãi mà chưa có số thì xếp sau.

const NOINDEX_PAGES = new Set(['admin', 'cart', 'checkout', 'order', 'track', 'offline', 'error']);
const PAGE_PATH = {
  home: '/',
  shop: '/cua-hang',
  combo: '/combo',
  cart: '/gio-hang',
  checkout: '/thanh-toan',
  track: '/tra-cuu',
  admin: '/admin',
  compare: '/so-sanh',
  catalog: '/danh-muc',
  offline: '/offline',
  gift: '/hop-qua',
};

const EDIT_PAGES = new Set(['home', 'shop', 'catalog', 'combo', 'gift', 'product']);

function layout({ title, description, page, body, scripts = [], styles = [], seo = {} }) {
  const tags = ['/static/js/store.js', '/static/js/pwa.js?v=61', ...(EDIT_PAGES.has(page) ? ['/static/js/edit-shortcut.js'] : []), ...scripts]
    .map((src) => `<script type="module" src="${src}"></script>`)
    .join('');
  const noindex = seo.noindex ?? NOINDEX_PAGES.has(page);
  const meta = headTags({
    title,
    description,
    path: seo.path || PAGE_PATH[page] || '/',
    image: seo.image,
    type: seo.type || 'website',
    price: seo.price,
    noindex,
  });
  return `<!doctype html>
<html lang="vi">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
${meta}
<meta name="theme-color" content="#F7F1E8">
<meta name="mq-ai-health" content="${esc(getSettings().aiWarmup === true ? aiHealthUrl() : '')}" data-enabled="${getSettings().aiWarmup === true ? 'true' : 'false'}">
<meta name="mobile-web-app-capable" content="yes">
<meta name="apple-mobile-web-app-capable" content="yes">
<meta name="apple-mobile-web-app-title" content="Mộc Quả">
<meta name="apple-mobile-web-app-status-bar-style" content="default">
<title>${esc(title)}</title>
<meta name="description" content="${esc(description)}">
<link rel="manifest" href="/manifest.webmanifest">
<link rel="icon" href="/favicon.svg" type="image/svg+xml">
<link rel="apple-touch-icon" href="/icons/apple-touch-icon.png">
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link href="https://fonts.googleapis.com/css2?family=Be+Vietnam+Pro:wght@400;500;600&display=swap" rel="stylesheet">
<link rel="stylesheet" href="/static/css/shop.css">${styles.map((href) => `<link rel="stylesheet" href="${esc(href)}">`).join('')}
${jsonLdTag(seo.jsonld)}
</head>
<body class="page-${esc(page)}">
<a class="skip" href="#main">Tới nội dung</a>
${header(page)}
${body}
${footer(page)}
${tabBar(page)}
${tags}
</body>
</html>`;
}

function todayICT(now = new Date()) {
  return new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Ho_Chi_Minh', year: 'numeric', month: '2-digit', day: '2-digit' }).format(now);
}

export function monthlyPromoText(copy, now = new Date()) {
  const text = String(copy?.promoText || '').trim();
  if (!text) return '';
  const ends = String(copy?.promoEnds || '').trim();
  if (ends && todayICT(now) > ends) return '';
  if (!ends) return text;
  const [year, month, day] = ends.split('-');
  return `${text} · đến hết ${day}/${month}/${year}`;
}

function promoBar(page) {
  if (page === 'admin') return '';
  let text;
  try {
    const copy = getSiteCopy();
    text = monthlyPromoText(copy) || copy.banner || bannerText(getSettings());
  } catch {
    text = 'Giảm 3% + miễn ship đơn từ 300k · Giảm 7% đơn từ 500k · Giảm 12% đơn từ 1 triệu';
  }
  return `<div class="promobar" role="note"><div class="wrap"><b>${esc(text)}</b> <small>Combo cũng được giảm theo đơn.</small></div></div>`;
}

function header(page) {
  return `${promoBar(page)}<header class="top">
  <div class="wrap top__in">
    <a class="logo" href="/"><span class="logo__row">Mộc Quả${page === 'admin' ? '' : '<span class="logo__online">Cửa hàng trực tuyến</span>'}</span><small>trái cây sấy</small></a>
    <nav class="top__nav" aria-label="Điều hướng">
      <a href="/cua-hang"${page === 'shop' ? ' aria-current="page"' : ''}>Cửa hàng</a>
      <a href="/combo"${page === 'combo' ? ' aria-current="page"' : ''}>Combo</a>
      <a href="/danh-muc"${page === 'catalog' ? ' aria-current="page"' : ''}>Danh mục</a>
      <a href="/so-sanh"${page === 'compare' ? ' aria-current="page"' : ''}>So sánh</a>
      <a href="/tra-cuu"${page === 'track' ? ' aria-current="page"' : ''}>Tra cứu</a>
    </nav>
    <a class="cartbtn" href="/gio-hang">Giỏ <span data-cart-count>0</span></a>
  </div>
</header>`;
}

function footer(page) {
  const bank = bankConfig();
  const phones = shopContact.phones
    .map((p) => `<a href="tel:${esc(p.tel)}">${esc(p.display)}</a>`)
    .join(' · ');
  const zalos = shopContact.phones
    .map((p) => `<a href="https://zalo.me/${esc(p.tel)}" target="_blank" rel="noopener">Zalo ${esc(p.display)}</a>`)
    .join('');
  const bankLine = bank.ready
    ? `<p>Chuyển khoản: ${esc(bank.bankName || 'Ngân hàng')} · STK ${esc(bank.accountNo)} · ${esc(bank.accountName)}</p>`
    : '';
  return `<footer class="foot">
  <div class="wrap foot__in">
    <div>
      <b>Mộc Quả</b>
      ${page === 'admin' ? '' : '<p class="foot__online">Cửa hàng trực tuyến</p>'}
      <p>${esc(getSiteCopy().footerTagline || 'Trái cây sấy.')}</p>
      <p>${esc(shopContact.address)}</p>
      <p>${phones}<br><a href="mailto:${esc(shopContact.email)}">${esc(shopContact.email)}</a><br>${esc(shopContact.hours)}</p>
      ${bankLine}
    </div>
    <nav aria-label="Chân trang">
      <a href="/cua-hang">Cửa hàng</a>
      <a href="/cau-chuyen.html">Câu chuyện</a>
      <a href="/chinh-sach.html">Chính sách</a>
      <a href="/lien-he.html">Liên hệ</a>
      <a href="${esc(shopContact.facebook)}" target="_blank" rel="noopener">Facebook</a>
      <a href="${esc(shopContact.tiktok)}" target="_blank" rel="noopener">TikTok</a>
      ${zalos}
      <a href="/admin">Quản lý đơn</a>
      ${page === 'admin' ? '' : '<button type="button" class="textbtn" data-install-app>Cài app Mộc Quả</button>'}
    </nav>
  </div>
</footer>`;
}

function tabBar(page) {
  if (page === 'admin') return '';
  const zalo = shopContact.phones[0]?.tel || '';
  const item = (href, label, current) => `<a href="${href}"${current ? ' aria-current="page"' : ''}>${label}</a>`;
  return `<nav class="tabbar" aria-label="Điều hướng nhanh">
    ${item('/', 'Trang chủ', page === 'home')}
    ${item('/danh-muc', 'Danh mục', page === 'catalog')}
    ${item('/combo', 'Combo', page === 'combo')}
    <a href="/gio-hang"${page === 'cart' ? ' aria-current="page"' : ''}>Giỏ <span class="tabbar__n" data-cart-count hidden>0</span></a>
    <a href="https://zalo.me/${esc(zalo)}" target="_blank" rel="noopener">Tư vấn</a>
  </nav>`;
}

function jsonScript(id, data) {
  return `<script type="application/json" id="${esc(id)}">${JSON.stringify(data).replace(/</g, '\\u003c')}</script>`;
}

function priceLabel(product) {
  if (product.priceFrom == null) return 'Liên hệ';
  return (product.priceVaries ? 'từ ' : '') + vnd(product.priceFrom);
}

function priceHtml(product) {
  const lead = product.variants.find((v) => v.sku === product.defaultSku);
  if (lead?.limited && lead.price) return esc(vnd(lead.price));
  const text = esc(priceLabel(product));
  const from = product.variants.find((v) => v.price === product.priceFrom);
  if (!(from?.compareAt > from?.price)) return text;
  const was = ` <span class="was"><s>${esc(vnd(from.compareAt))}</s></span>`;
  const badge = from.promo?.label ? ` <span class="kmbadge">${esc(from.promo.label)}</span>` : '';
  return text + was + badge;
}

// Combo: gắn { sum, save } của mã mặc định (tổng giá lẻ thật − giá combo) để thẻ hiện nhãn tiết kiệm + "mua lẻ" gạch ngang.
// Combo có nhiều giá (vd. 2 vị / 3 vị) thì không gắn, vì giá "từ …" không khớp với số tiết kiệm của mã mặc định.
function attachDeals(catalog) {
  if (catalog.dealsAttached) return catalog;
  const deals = dealBySku(catalog);
  for (const p of catalog.products) {
    const d = deals.get(p.defaultSku);
    p.deal = d && !p.priceVaries ? { sum: d.sum, save: d.save } : null;
  }
  catalog.dealsAttached = true;
  return catalog;
}

const saveWord = (p) => (p?.superSave ? 'Siêu tiết kiệm' : 'Tiết kiệm');
const saveBadge = (save, cls = '', p = null) => (save > 0 ? `<span class="savebadge${cls ? ` ${cls}` : ''}${p?.superSave ? ' savebadge--super' : ''}">${saveWord(p)} ${esc(kShort(save))}</span>` : '');
// Nhãn góc ảnh thẻ combo: combo "Siêu tiết kiệm" luôn hiện số tiết kiệm so với mua lẻ (kể cả khi đang khuyến mãi đặc biệt, nhãn KM nằm cạnh giá).
const comboCornerBadge = (p, save, cls = '') => (p?.superSave ? saveBadge(save, cls, p) : specialOf(p) ? `<span class="savebadge${cls ? ` ${cls}` : ''}">${esc(specialTag(specialOf(p)))}</span>` : saveBadge(save, cls));
const wasPrice = (sum) => (sum > 0 ? `<span class="was">mua lẻ <s>${esc(vnd(sum))}</s></span>` : '');
// Khuyến mãi đặc biệt đặt sẵn trong dữ liệu: giá gốc gạch ngang là compareAt (không phải tổng mua lẻ), kèm nhãn giảm tính động.
const specialOf = (p) => {
  const lead = (p.variants || []).find((v) => v.sku === p.defaultSku) || (p.variants || [])[0];
  return lead?.promo?.special && lead.compareAt > lead.price ? lead : null;
};
const specialTag = (lead) => String(lead?.promo?.label || '').split(' · ')[0].trim() || 'Khuyến mãi đặc biệt';
const specialWas = (lead) => `<span class="was"><s>${esc(vnd(lead.compareAt))}</s></span> <span class="kmbadge">${esc(lead.promo.label)}</span>`;

// "Thường mua kèm": combo chứa món này trước, rồi cùng dòng + cùng loại, rồi cùng loại, rồi quà dễ tặng.
function crossSell(product, catalog) {
  const live = catalog.products.filter((p) => p.id !== product.id && p.priceFrom > 0 && !p.oos && !p.hidden && p.defaultSku);
  const skus = new Set(product.variants.map((v) => v.sku));
  const priceOf = new Map(catalog.products.flatMap((p) => p.variants.map((v) => [v.sku, v.price])));
  const out = [];
  const comboInfo = (p) => {
    if (!p.comboOf.length) return null;
    const def = p.variants.find((v) => v.sku === p.defaultSku);
    const sum = p.comboOf.reduce((t, sku) => t + (priceOf.get(sku) || 0), 0);
    return { save: def && p.comboOf.every((sku) => priceOf.get(sku) > 0) && def.price < sum ? sum - def.price : 0 };
  };
  const push = (p) => { if (p && out.length < 4 && !out.some((o) => o.p.id === p.id)) out.push({ p, combo: comboInfo(p) }); };
  const byKey = (key) => live.find((p) => p.id === key || p.variants.some((v) => v.sku === key));
  (product.kem || []).forEach((key) => push(byKey(key)));
  const combos = live.filter((p) => !p.mixed && p.comboOf.some((sku) => skus.has(sku)));
  combos.sort((a, b) => a.comboOf.length - b.comboOf.length || a.rank - b.rank).slice(0, 2).forEach((p) => push(p));
  if (product.comboOf.length) product.comboOf.forEach((sku) => push(byKey(sku)));
  (product.related || []).forEach((id) => push(byKey(id)));
  const rank = (a, b) => a.rank - b.rank || a.name.localeCompare(b.name, 'vi');
  live.filter((p) => p.brandKey === product.brandKey && p.cat === product.cat).sort(rank).forEach((p) => push(p));
  live.filter((p) => p.cat === product.cat).sort((a, b) => (b.fruit === product.fruit) - (a.fruit === product.fruit) || rank(a, b)).forEach((p) => push(p));
  live.filter((p) => p.cat === 'hat' || p.fruit === 'xoai').sort(rank).forEach((p) => push(p));
  return out;
}

function kemBlock(product, kem) {
  if (!kem.length) return '';
  const k = (n) => Math.round(n / 1000) + 'k';
  const items = kem.map(({ p, combo }) => {
    const href = `/san-pham/${encodeURIComponent(p.id)}`;
    const def = p.variants.find((v) => v.sku === p.defaultSku);
    const price = def?.price || p.priceFrom;
    return `<li class="kem__it${combo ? ' kem__it--combo' : ''}">
      <a class="kem__img" href="${href}"><img src="${esc(p.cardImg || '/assets/img/xoai.jpg')}" alt="${esc(p.name)}" loading="lazy" width="160" height="160"></a>
      <div class="kem__body">
        ${combo ? `<p class="kem__tag">Combo${combo.save ? ` · Tiết kiệm ${k(combo.save)}` : ''}</p>` : ''}
        <a class="kem__name" href="${href}">${esc(p.name)}</a>
        <p class="kem__meta">${esc(def?.w || p.weightLabel)} · <b>${esc(vnd(price))}</b></p>
      </div>
      <button type="button" class="btn btn--small kem__add" data-add-sku="${esc(p.defaultSku)}" aria-label="Thêm ${esc(p.name)} vào giỏ">${combo ? '+ Thêm combo' : '+ Thêm'}</button>
    </li>`;
  }).join('');
  return `<section class="related kem" aria-labelledby="kem-h"><h2 id="kem-h">Thường mua kèm</h2>${product.relatedNote ? `<p class="lead lead--left">${esc(product.relatedNote)}</p>` : ''}<ul class="kem__list">${items}</ul></section>`;
}

// Ảnh thẻ: 4:5 dựng sẵn (-45.jpg) giữ nguyên; ảnh khác tỉ lệ thì dùng ảnh chính ở /danh-muc (cùng ảnh, có bản nhỏ) nếu có.
function imageFits(product) {
  const pathOnly = String(product.cardImg || '').split('?')[0];
  return (product.fit45 || []).includes(pathOnly) || pathOnly.startsWith('/assets/catalog/');
}

function cardImage(product) {
  const img = product.cardImg || '/assets/img/xoai.jpg';
  const thumb = product.cardThumb || '';
  const pathOnly = img.split('?')[0];
  const hero = thumb ? { src: img, thumb } : null;
  return { hero, img, src: thumb || img, native45: /-45\.jpg$/.test(pathOnly) };
}

function onPromo(product) {
  return (product.variants || []).some((variant) => variant.promo && variant.compareAt > variant.price);
}

export function spotlight(catalog) {
  const sorted = catalog.products
    .filter((product) => Number.isInteger(product.featured) || onPromo(product))
    .sort((a, b) => (a.featured ?? 500) - (b.featured ?? 500) || a.name.localeCompare(b.name, 'vi'));
  const seen = new Set();
  return sorted.filter((product) => {
    const key = Number.isInteger(product.featured) ? product.featured : product.id;
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}

export function productCard(product, { eager = false, cls = '', giftTune = false, showPitch = false } = {}) {
  const href = `/san-pham/${encodeURIComponent(product.id)}`;
  const { hero, img } = cardImage(product);
  const srcset = hero?.thumb ? ` srcset="${esc(hero.thumb)} 480w, ${esc(hero.src)} 1000w" sizes="(max-width: 719px) 50vw, (max-width: 979px) 33vw, 300px"` : '';
  const lead = product.variants.find((v) => v.sku === product.defaultSku) || product.variants[0];
  const soldOut = product.oos || lead?.oos;
  const canBuy = product.defaultSku && product.priceFrom > 0 && !soldOut;
  // Ảnh không phải 4:5 dựng sẵn (ảnh vuông/ngang/dọc mượn từ /danh-muc): hiện trọn ảnh, căn giữa trong khung 4:5, không cắt.
  const fit = /-45\.jpg$/.test(img) ? '' : ' card__img--fit';
  return `<article class="card${cls ? ` ${cls}` : ''}">
    <a class="card__img${fit}" href="${href}">
      <img src="${esc(hero?.thumb || img)}"${srcset} alt="${esc(product.name)}" loading="${eager ? 'eager' : 'lazy'}" decoding="async" width="480" height="600">
      <span class="badge badge--${esc(product.cat)}">${esc(product.catShort)}</span>
      ${statusBadge(product, lead, soldOut)}
    </a>
    <div class="card__body">
      <p class="card__brand">${esc(product.brandName)}</p>
      <h3><a href="${href}">${esc(product.name)}</a></h3>
      ${showPitch && product.pitch ? `<p class="card__meta">${esc(product.pitch)}</p>` : ''}
      <p class="card__meta">${esc(lead?.w || product.weightLabel)}${lead?.bags > 1 && lead.price ? ` · ${esc(vnd(Math.round(lead.price / lead.bags)))}/túi` : ''}</p>
      <p class="card__price">${priceHtml(product)}${product.deal && !specialOf(product) ? ` ${wasPrice(product.deal.sum)}` : ''}</p>
      ${canBuy
        ? `<button type="button" class="btn btn--small" data-add-sku="${esc(product.defaultSku)}">Cho vào giỏ</button>`
        : `<a class="btn btn--small btn--ghost" href="${href}">${soldOut ? 'Hết hàng · Xem' : 'Xem chi tiết'}</a>`}
      ${giftTune ? `<a class="textlink" href="/hop-qua/${encodeURIComponent(product.id)}">Đổi vị</a>` : ''}
    </div>
  </article>`;
}

function altCards(items, lead) {
  if (!items?.length) return '';
  return `<h2>Gợi ý thay thế</h2>${lead || ''}<div class="alts__row">${items.map((item) => `<article class="alt">
      <a href="${esc(item.href)}"><img src="${esc(item.img)}" alt="${esc(item.name)}" width="64" height="80" loading="lazy"></a>
      <div><a href="${esc(item.href)}">${esc(item.name)}</a>${item.pitch ? `<small>${esc(item.pitch)}</small>` : ''}<b>${esc(vnd(item.price))}</b></div>
      <button type="button" class="btn btn--small" data-alt-add="${esc(item.sku)}">Đặt ngay</button>
    </article>`).join('')}</div>`;
}

function statusBadge(product, lead, soldOut) {
  // Chủ shop chọn Huy hiệu trong admin thì nhãn góc ảnh theo chủ shop, kể cả khi hết hàng (nút mua vẫn báo hết).
  if (product.badgeOverride && product.badge) return `<span class="badge badge--tag">${esc(product.badge)}</span>`;
  if (soldOut && lead?.limited) return '<span class="badge badge--tag">Phiên bản giới hạn</span><span class="badge badge--oos">Hết hàng</span>';
  if (soldOut) return '<span class="badge badge--oos">Hết hàng</span>';
  if (product.badgeOverride) return product.badge ? `<span class="badge badge--tag">${esc(product.badge)}</span>` : '';
  const onSale = lead?.promo || product.variants.some((v) => v.promo && v.compareAt > v.price);
  if (onSale && specialOf(product)) return `<span class="badge badge--tag">${esc(specialTag(specialOf(product)))}</span>`;
  if (onSale) return '<span class="badge badge--tag">Khuyến mãi</span>';
  if (lead?.limited) return '<span class="badge badge--tag">Phiên bản giới hạn</span>';
  if (product.deal?.save > 0) return '<span class="badge badge--tag">Combo tiết kiệm</span>';
  if (Number.isInteger(product.featured) && product.featured <= 4) return '<span class="badge badge--tag">Bán chạy</span>';
  return '';
}

function homePicks(catalog) {
  const live = (product) => product.priceFrom > 0 && !product.oos && !product.variants.some((v) => v.sku === product.defaultSku && v.oos);
  const all = spotlight(catalog).filter(live);
  const chosen = [];
  const pull = (pred) => {
    const hit = all.find((product) => !chosen.includes(product) && pred(product));
    if (hit) chosen.push(hit);
  };
  pull((product) => product.featured === 1);
  pull((product) => product.featured === 3);
  pull((product) => product.variants.some((v) => v.promo && v.compareAt > v.price));
  const limited = catalog.products.find((product) => live(product) && product.variants.some((v) => v.limited));
  if (limited && !chosen.includes(limited)) chosen.push(limited);
  for (const product of all) {
    if (chosen.length >= 6) break;
    if (!chosen.includes(product)) chosen.push(product);
  }
  return chosen;
}

function tierCopy(catalog) {
  const s = catalog.settings;
  return `${promoTiers(s).map((t) => `Từ ${vnd(t.min)} ${t.pct ? `giảm ${t.pct}%${t.ship ? ' và miễn phí giao' : ''}` : 'miễn phí giao'}`).join(', ')} — tự trừ trong giỏ. Combo cũng được giảm theo đơn và vẫn tính vào mức đơn.`;
}

export function homePage(catalog) {
  attachDeals(catalog);
  const byCat = Object.fromEntries(catalog.cats.map((c) => [c.id, { ...c, count: catalog.products.filter((p) => p.cat === c.id).length }]));
  const tiles = PROC.map((id) => byCat[id]).filter(Boolean);
  const picks = homePicks(catalog);
  const shots = catalog.shelf.map((s, i) => `<button type="button" class="shot" data-shot="${esc(s.src)}" data-cap="${esc(s.cap)}">
      <img src="${esc(s.thumb)}" alt="${esc(s.cap)}" loading="lazy" width="640" height="480">
      <span>${esc(s.cap)}</span>
    </button>`).join('');
  const copy = getSiteCopy();
  const blocks = {
    hero: `<section class="wrap hero">
    <div class="hero__copy">
      <p class="kicker">${esc(copy.heroKicker)}</p>
      <h1>${esc(copy.heroTitle)}</h1>
      <p class="lead">${esc(copy.heroLead)}</p>
      <div class="hero__actions">
        <a class="btn" href="/cua-hang">${esc(copy.heroCta)}</a>
        <a class="btn btn--ghost" href="#tren-ke">${esc(copy.heroSecondary)}</a>
      </div>
      <form class="find" action="/cua-hang" method="get">
        <label class="sr" for="q">Tìm sản phẩm</label>
        <input id="q" name="q" placeholder="Tìm xoài, sầu riêng, mít…" autocomplete="off">
        <button class="btn" type="submit">Tìm</button>
      </form>
    </div>
    <div class="hero__photo">
      <img src="/assets/products/real/xoai-deo-muoi-ot.webp" alt="Xoài sấy dẻo muối ớt, mở túi, chụp tại xưởng" width="1200" height="900">
      <p class="hero__cap">Ảnh thật, mở túi tại xưởng.</p>
      <a class="hero__inset" href="#tren-ke">
        <img src="/assets/shelf/viza-ke-05.webp" alt="Kệ xoài sấy tại siêu thị" width="800" height="600">
        <span>Trên kệ siêu thị</span>
      </a>
    </div>
  </section>`,
    featured: `<section class="wrap" id="noi-bat">
    <div class="band__h">
      <h2>${esc(copy.featuredTitle)}</h2>
      <a href="/cua-hang">Xem tất cả</a>
    </div>
    <div class="grid">${picks.map((p) => productCard(p, { showPitch: true })).join('')}</div>
  </section>`,
    ways: `<section class="wrap band" aria-label="${esc(copy.waysTitle)}">
    <div class="band__h">
      <h2>${esc(copy.waysTitle)}</h2>
      <p>${esc(copy.waysLead)}</p>
    </div>
    <div class="tiles">
      ${tiles.map((t) => `<a class="tile" href="/cua-hang?cat=${esc(t.id)}">
        <img src="${esc(t.img || '/assets/img/xoai.jpg')}" alt="${esc(t.name)}" width="800" height="800">
        <span class="badge badge--${esc(t.id)}">${esc(t.short)}</span>
        <b>${esc(t.name)}</b>
        <small>${esc(t.desc)}</small>
        <em>${t.count} món</em>
      </a>`).join('')}
    </div>
  </section>`,
    offer: `<section class="wrap giftband">
    <div>
      <p class="kicker">${esc(copy.offerKicker)}</p>
      <h2>${esc(copy.offerTitle)}</h2>
      <p>${esc(copy.offerLead || tierCopy(catalog))}</p>
    </div>
  </section>`,
    shelf: `<section class="wrap shelfsec" id="tren-ke">
    <div class="band__h">
      <h2>${esc(copy.shelfTitle)}</h2>
    </div>
    <p class="lead lead--left">${esc(copy.shelfLead)}</p>
    <div class="shots">${shots}</div>
  </section>`,
  };
  const ordered = (copy.sections || []).filter((section) => !section.hidden && blocks[section.id]).map((section) => blocks[section.id]);
  const body = `<main id="main">
  ${ordered.join('\n')}
  <dialog class="shotbox" id="shotbox">
    <form method="dialog"><button class="shotbox__x" aria-label="Đóng">Đóng</button></form>
    <img alt="" aria-hidden="true" id="shotbox-img">
    <p id="shotbox-cap"></p>
  </dialog>
</main>`;
  const seoCopy = homeSeo();
  return layout({
    title: seoCopy.title,
    description: seoCopy.description,
    page: 'home',
    body,
    scripts: ['/static/js/home.js'],
    seo: { path: '/', image: '/assets/products/real/xoai-deo-muoi-ot.webp', jsonld: homeJsonLd() },
  });
}

function shopHref({ cat = '', fruit = '', line = '', q = '', kieu = '' }) {
  const u = new URLSearchParams();
  if (cat) u.set('cat', cat);
  if (fruit) u.set('fruit', fruit);
  if (line) u.set('line', line);
  if (q) u.set('q', q);
  if (kieu === '1' || kieu === '2') u.set('kieu', kieu);
  const s = u.toString();
  return '/cua-hang' + (s ? '?' + s : '');
}

function chip(href, label, on, count) {
  return `<a class="chip${on ? ' is-on' : ''}" href="${href}"${on ? ' aria-current="true"' : ''}>${esc(label)}${count != null ? `<em>${count}</em>` : ''}</a>`;
}

export function shopPage(catalog, query) {
  attachDeals(catalog);
  const q = String(query.q || '').trim().slice(0, 80);
  // Không có query, hoặc ?kieu=2: tạp chí. ?kieu=1: lưới đều. Link lọc/tìm giữ đúng param đang có.
  const asked = String(query.kieu || '');
  const kieuParam = asked === '1' || asked === '2' ? asked : '';
  const kieu = kieuParam === '1' ? '1' : '2';
  const link = (o) => shopHref({ ...o, kieu: kieuParam });
  const nq = q ? q.toLowerCase().normalize('NFD').replace(/\p{M}/gu, '').replace(/đ/g, 'd') : '';
  // Combo trộn vị (mixed) chỉ hiện ở dải "Combo gợi ý" và trang /combo; lưới cửa hàng giữ nguyên.
  let pool = catalog.products.filter((p) => !p.mixed);
  if (nq) {
    pool = pool.filter((p) => [p.name, p.brandName, p.fruitName, p.catName, p.catShort, p.short]
      .join(' ')
      .toLowerCase()
      .normalize('NFD')
      .replace(/\p{M}/gu, '')
      .replace(/đ/g, 'd')
      .includes(nq));
  }
  const catIds = [...PROC, ...EXTRA];
  const wantedCat = catIds.includes(query.cat) ? query.cat : '';
  const afterCat = wantedCat ? pool.filter((p) => p.cat === wantedCat) : pool;
  const fruitMap = new Map();
  for (const p of afterCat) if (p.fruit) fruitMap.set(p.fruit, p.fruitName);
  const fruits = [...fruitMap.entries()].sort((a, b) => a[1].localeCompare(b[1], 'vi'));
  const wantedFruit = fruitMap.has(query.fruit) ? query.fruit : '';
  const afterFruit = wantedFruit ? afterCat.filter((p) => p.fruit === wantedFruit) : afterCat;
  const lineMap = new Map();
  for (const p of afterFruit) {
    const keys = p.lines.length ? p.lines : ['other'];
    for (const key of keys) {
      const name = key === 'mq' ? 'Mộc Quả' : (p.lineNames[p.lines.indexOf(key)] || (key === 'other' ? 'Khác' : p.brandName));
      if (!lineMap.has(key)) lineMap.set(key, name);
    }
  }
  const lines = [...lineMap.entries()].sort((a, b) => brandOrder(a[0]) - brandOrder(b[0]) || a[1].localeCompare(b[1], 'vi'));
  const wantedLine = lineMap.has(query.line) ? query.line : '';
  const final = wantedLine
    ? afterFruit.filter((p) => p.lines.includes(wantedLine) || (wantedLine === 'other' && !p.lines.length) || p.brandKey === wantedLine)
    : afterFruit;

  const catMeta = Object.fromEntries(catalog.cats.map((c) => [c.id, c]));
  const catOrder = [...PROC, ...EXTRA];
  // Mỗi cách sấy là MỘT lưới liền. Trước đây mỗi loại quả là một lưới riêng nên quả chỉ có 1–2 món để lại nửa hàng trống.
  // Trong một cách sấy: món Nổi bật trước, rồi theo quả (quả có món rank tốt nhất lên trước), hãng, rank; combo xếp cuối.
  const featIdx = (p) => (Number.isInteger(p.featured) ? p.featured : 99);
  const fruitRank = new Map();
  for (const p of final) {
    if (isComboProduct(p)) continue;
    const key = p.cat + '|' + (p.fruit || '');
    fruitRank.set(key, Math.min(fruitRank.get(key) ?? 999, p.rank));
  }
  const fruitKey = (p) => (p.fruit === 'mix' ? 900 : (fruitRank.get(p.cat + '|' + (p.fruit || '')) ?? 950));
  const byCat = new Map();
  for (const p of final) {
    if (!byCat.has(p.cat)) byCat.set(p.cat, []);
    byCat.get(p.cat).push(p);
  }
  const cats = [...byCat.keys()].sort((a, b) => {
    const ia = catOrder.indexOf(a);
    const ib = catOrder.indexOf(b);
    return (ia < 0 ? 20 : ia) - (ib < 0 ? 20 : ib);
  });
  const multiCat = cats.length > 1;
  const filtered = !!(q || wantedCat || wantedFruit || wantedLine);
  // Không lọc: mỗi nhóm có băng tiêu đề kiểu tạp chí, mobile vuốt ngang. Đang lọc: lưới thường.
  const editorial = kieu === '2' && !filtered && multiCat;
  const giftIds = wantedCat === 'set' ? new Set(listGiftBoxes().map((box) => box.id)) : new Set();
  const card = (p, extra = {}) => productCard(p, { ...extra, giftTune: giftIds.has(p.id) });
  let bandNo = 0;
  let html = '';
  for (const cat of cats) {
    const items = byCat.get(cat).sort((a, b) => featIdx(a) - featIdx(b)
      || isComboProduct(a) - isComboProduct(b)
      || fruitKey(a) - fruitKey(b)
      || a.fruitName.localeCompare(b.fruitName, 'vi')
      || brandOrder(a.brandKey) - brandOrder(b.brandKey)
      || a.rank - b.rank
      || a.name.localeCompare(b.name, 'vi'));
    const name = catMeta[cat]?.name || cat;
    if (editorial && items.length >= BAND_MIN) {
      // Băng tạp chí: tên nhóm + một câu giới thiệu + ảnh 3 món tiêu biểu (ưu tiên ảnh 4:5 dựng sẵn, không lấy combo).
      const pics = [...items.filter((p) => !isComboProduct(p) && cardImage(p).native45), ...items]
        .filter((p, i, a) => a.indexOf(p) === i).slice(0, 3);
      const all = link({ cat });
      html += `<section class="gband gband--${esc(cat)}" id="nhom-${esc(cat)}" aria-labelledby="gh-${esc(cat)}">
      <div class="gband__txt">
        <p class="gband__k">Nhóm ${String(++bandNo).padStart(2, '0')} · ${items.length} món</p>
        <h2 id="gh-${esc(cat)}">${esc(name)}</h2>
        <p class="gband__intro">${esc(CAT_INTRO[cat] || catMeta[cat]?.desc || '')}</p>
        <a class="gband__all" href="${esc(all)}">Xem tất cả ${items.length} món <span aria-hidden="true">→</span></a>
      </div>
      <div class="gband__pics" aria-hidden="true">${pics.map((p) => `<img src="${esc(cardImage(p).src)}" alt="" loading="lazy" decoding="async" width="480" height="600"${cardImage(p).native45 ? '' : ' class="fit"'}>`).join('')}</div>
    </section>
    ${cat === 'set' ? '<p class="setlink"><a href="/hop-qua">Đổi vị trong hộp</a> — chạm từng ngăn, giá cập nhật ngay. Từ 20 hộp tính giá sỉ.</p>' : ''}
    <div class="grid grid--row">${items.map((p) => card(p)).join('')}<a class="rowmore" href="${esc(all)}">Xem tất cả<br><b>${items.length} món</b> <span aria-hidden="true">→</span></a></div>`;
      continue;
    }
    if (multiCat) html += `<h2 class="ghead" id="nhom-${esc(cat)}">${esc(name)} <small>${items.length} món</small></h2>`;
    if (cat === 'set') html += `<p class="setlink"><a href="/hop-qua">Đổi vị trong hộp</a> — chạm từng ngăn, giá cập nhật ngay. Từ 20 hộp tính giá sỉ.</p>`;
    html += `<div class="grid${editorial ? ' grid--row' : ''}">${items.map((p) => card(p)).join('')}</div>`;
  }
  const featured = filtered ? [] : spotlight(catalog);
  const featHtml = featured.length
    ? `<section class="feat" aria-labelledby="feat-h">
      <div class="feat__h"><h2 id="feat-h">Nổi bật &amp; Khuyến mãi</h2><p>Món bán chạy và món đang giảm, giá lấy từ danh mục.</p></div>
      <div class="grid grid--feat${kieu === '2' ? ' bento' : ''}">${featured.map((p, i) => productCard(p, { eager: i < 4, showPitch: true, cls: kieu !== '2' ? '' : i === 0 ? 'card--hero' : '' })).join('')}</div>
    </section>`
    : '';
  const tierBox = `<ul class="tiers" aria-label="Ưu đãi theo đơn">
      ${promoTiers(catalog.settings).map((t) => `<li><b>${esc(tierTitle(t))}</b><span>đơn từ ${esc(shortMoney(t.min))}</span></li>`).join('')}
    </ul>`;
  if (!final.length) {
    html = `<div class="empty"><h2>Chưa có món nào khớp.</h2><p>Bỏ bớt bộ lọc, hoặc tìm một tên quả khác.</p><a class="btn" href="/cua-hang">Xem tất cả</a></div>`;
  }

  const procChips = chip(link({ q }), 'Tất cả', !wantedCat, pool.length)
    + catOrder
      .filter((id) => catMeta[id] && pool.some((p) => p.cat === id))
      .map((id) => chip(link({ cat: id, q }), catMeta[id].short, wantedCat === id, pool.filter((p) => p.cat === id).length))
      .join('');
  const fruitChips = chip(link({ cat: wantedCat, q }), 'Tất cả', !wantedFruit, afterCat.length)
    + fruits.map(([id, name]) => chip(
      link({ cat: wantedCat, fruit: id, q }),
      name,
      wantedFruit === id,
      afterCat.filter((p) => p.fruit === id).length,
    )).join('');
  const brandChips = chip(link({ cat: wantedCat, fruit: wantedFruit, q }), 'Tất cả', !wantedLine, afterFruit.length)
    + lines.map(([id, name]) => chip(
      link({ cat: wantedCat, fruit: wantedFruit, line: id, q }),
      name,
      wantedLine === id,
      afterFruit.filter((p) => p.lines.includes(id) || (id === 'other' && !p.lines.length) || p.brandKey === id).length,
    )).join('');

  const title = q
    ? `Tìm “${q}”`
    : (wantedCat ? (catMeta[wantedCat]?.name || 'Cửa hàng') : 'Cửa hàng');
  const sub = wantedCat
    ? (catMeta[wantedCat]?.desc || '')
    : 'Chọn cách sấy, rồi đến quả, rồi đến hãng. Một hãng nhiều khối lượng nằm chung một trang.';
  const seoCopy = shopSeo(q ? '' : (wantedCat || ''));

  const body = `<main id="main" class="wrap shop">
    <header class="pagehead">
      <h1>${esc(title)}</h1>
      <nav class="kieu" aria-label="Kiểu bố cục"><a href="${esc(shopHref({ cat: wantedCat, fruit: wantedFruit, line: wantedLine, q }))}"${kieu === '2' ? ' aria-current="true"' : ''}>Kiểu 1 · Tạp chí</a><a href="${esc(shopHref({ cat: wantedCat, fruit: wantedFruit, line: wantedLine, q, kieu: '1' }))}"${kieu === '1' ? ' aria-current="true"' : ''}>Kiểu 2 · Lưới đều</a></nav>
      <p>${esc(sub)}</p>
      ${tierBox}
      <p class="tiers__note">Tự trừ trong giỏ. Combo cũng được giảm theo đơn và vẫn tính vào mức đơn.</p>
    </header>
    <div class="filters">
      <form class="find find--bar" action="/cua-hang" method="get">
        ${wantedCat ? `<input type="hidden" name="cat" value="${esc(wantedCat)}">` : ''}
        ${kieuParam ? `<input type="hidden" name="kieu" value="${esc(kieuParam)}">` : ''}
        <label class="sr" for="sq">Tìm trong cửa hàng</label>
        <input id="sq" name="q" value="${esc(q)}" placeholder="Tìm trong cửa hàng" autocomplete="off">
        <button class="btn btn--small" type="submit">Tìm</button>
      </form>
      <div class="chiprow"><span class="chiprow__k">Cách sấy</span><div class="chiprow__s">${procChips}</div></div>
      <div class="chiprow"><span class="chiprow__k">Loại quả</span><div class="chiprow__s">${fruitChips}</div></div>
      <div class="chiprow"><span class="chiprow__k">Hãng</span><div class="chiprow__s">${brandChips}</div></div>
    </div>
    ${featHtml}
    ${filtered ? '' : comboStrip(catalog)}
    <p class="count">${final.length} món</p>
    ${html}
  </main>`;
  return layout({
    title: q ? `${title} | Mộc Quả` : seoCopy.title,
    description: q ? sub : seoCopy.description,
    page: 'shop',
    body,
    seo: {
      path: q ? '/cua-hang' : (wantedCat ? `/cua-hang?cat=${encodeURIComponent(wantedCat)}` : '/cua-hang'),
      noindex: !!q,
    },
  });
}

function specTable(rows) {
  if (!rows?.length) return '';
  return `<table class="spec"><tbody>${rows.map((r) => `<tr><th>${esc(r[0])}</th><td>${esc(r[1])}</td></tr>`).join('')}</tbody></table>`;
}

function copyLabel(mode, next, fallback) {
  if (!mode) return esc(fallback);
  return `${esc(next)}${previewTag(mode)}`;
}

function wholesaleSentence(tiers) {
  const rows = [...tiers].sort((a, b) => a.minQty - b.minQty);
  if (!rows.length) return '';
  const [first, ...rest] = rows;
  const head = `Từ ${first.minQty} hộp tính giá sỉ −${first.pct}%`;
  const tail = rest.map((row) => `từ ${row.minQty} hộp −${row.pct}%`).join(', ');
  return `${tail ? `${head}, ${tail}` : head} — mỗi mức chỉ một lần, không cộng thêm giảm theo đơn.`;
}

function boxMeta(box) {
  return /\d+\s*(ô|ngăn)/i.test(box.w || '') ? box.w : `${box.w} · ${box.slots.length} ngăn`;
}

function copyLine(mode, inner) {
  if (!mode) return '';
  return `<p class="fine${mode === 'preview' ? ' previewline' : ''}">${inner}${previewTag(mode)}</p>`;
}

function cheersPreviewLine(catalog, mode) {
  const hit = shopSkuIndex(catalog).get('MQ-DXC-200-CHA');
  const variant = hit?.v;
  if (!variant?.price || variant.oos || hit.p?.oos) return '';
  const href = `/san-pham/${encodeURIComponent(hit.p.id)}?sku=${encodeURIComponent(variant.sku)}`;
  return copyLine(mode, `<a href="${href}">Chưa cần cả ba túi? Thử một túi xoài Cheers+ của Shop trước nhé · ${esc(vnd(variant.price))}</a>`);
}

function kitaXmiLine(catalog, mode) {
  if (!mode) return '';
  const target = (catalog.products || []).find((item) => item.id === 'vz-mix-cb-xmi');
  const variant = target?.variants.find((item) => item.sku === target.defaultSku) || target?.variants[0];
  if (!target || !variant?.price || variant.oos || target.oos) return '';
  const href = `/san-pham/${encodeURIComponent(target.id)}?sku=${encodeURIComponent(variant.sku)}`;
  return `<p class="fine trybag trybag--ask${mode === 'preview' ? ' previewline' : ''}" id="pdp-try"><a href="${href}">Bạn chưa sẵn sàng? Vậy hãy thử ủng hộ Shop một combo xoài mít nhé · ${esc(vnd(variant.price))}</a>${previewTag(mode)}</p>`;
}

function sayHand(text, on) {
  return on ? String(text || '').replaceAll('chúng tôi viết tay', 'Shop viết tay') : text;
}

export function productPage(product, catalog, { owner = false } = {}) {
  const imageAlt = `${productTitle(product).replace(/ \| Mộc Quả$/, '')} – bao bì`;
  const crumbs = `<nav class="crumbs" aria-label="Đường dẫn"><a href="/cua-hang">Cửa hàng</a> <a href="/cua-hang?cat=${esc(product.cat)}">${esc(product.catShort)}</a>${product.fruit ? ` <a href="/cua-hang?cat=${esc(product.cat)}&fruit=${esc(product.fruit)}">${esc(product.fruitName)}</a>` : ''}</nav>`;
  const trust = [
    product.own ? 'Đóng túi Mộc Quả, nhìn rõ quả qua cửa sổ' : 'Nguyên bao bì nhà sản xuất, không san chiết',
    'Đổi trong 7 ngày nếu ẩm, mốc hoặc giao sai',
    `Giao toàn quốc · miễn phí từ ${vnd(catalog.settings.freeShip)}`,
    isComboProduct(product)
      ? `Combo cũng được giảm theo đơn: ${promoTiers(catalog.settings).map((t) => `${t.pct ? `−${t.pct}%${t.ship ? ' + miễn ship' : ''}` : 'Miễn ship'} từ ${vnd(t.min)}`).join(' · ')} (tự trừ trong giỏ)`
      : `${promoTiers(catalog.settings).map((t) => `${t.pct ? `−${t.pct}%${t.ship ? ' + miễn ship' : ''}` : 'Miễn ship'} từ ${vnd(t.min)}`).join(' · ')} (tự trừ trong giỏ)`,
  ];
  const settings = catalog.settings;
  const oosMode = showCopy(settings, 'oos', owner);
  const giftMode = showCopy(settings, 'giftbox', owner);
  const hand = (text) => (giftMode && product.cat === 'set' ? sayHand(text, true) : (oosMode ? premiumTruth(text, product, catalog) : text));
  const sections = [
    product.intro ? `<section><h2>Người bán nói</h2><p>${esc(hand(product.intro))}</p></section>` : '',
    ...(product.sections || []).map((s) => `<section><h2>${esc(s.h)}</h2>${(s.p || []).map((p) => `<p>${esc(hand(p))}</p>`).join('')}${s.li ? `<ul>${s.li.map((li) => `<li>${esc(hand(li))}</li>`).join('')}</ul>` : ''}${specTable(s.spec)}</section>`),
    !product.intro && product.long ? `<section><h2>Mô tả</h2><p>${esc(hand(product.long))}</p></section>` : '',
  ].join('');
  const shown = oosMode ? { ...product, short: hand(product.short), relatedNote: hand(product.relatedNote) } : product;
  const kem = crossSell(shown, catalog);
  const dealMap = dealBySku(catalog);
  const deals = Object.fromEntries(product.variants.map((v) => [v.sku, dealMap.get(v.sku)]).filter(([, d]) => d).map(([sku, d]) => [sku, { sum: d.sum, save: d.save }]));
  const tries = mixedTries(product, catalog);
  const cheersMode = product.id === 'vz-ch-cb3x' ? showCopy(settings, 'cheers3', owner) : '';
  const altsMode = showCopy(settings, 'alts', owner);
  const durianAlts = altsMode && product.fruit === 'saurieng' && product.cat === 'thanghoa';
  const dress = (list) => (durianAlts ? dressAlts(list) : list);
  const altsLead = durianAlts ? 'Cùng là sầu riêng thăng hoa, Shop còn những túi này.' : '';
  const client = {
    deals,
    ...(product.superSave ? { superSave: true } : {}),
    id: product.id,
    name: product.name,
    oos: product.oos,
    defaultSku: product.defaultSku,
    packs: product.packs,
    pknote: product.pknote,
    open: product.open,
    shelves: product.shelves || [],
    photos: product.photos || [],
    ...(product.gallery?.length ? { gallery: product.gallery } : {}),
    ...(product.variantGalleries && Object.keys(product.variantGalleries).length ? { variantGalleries: product.variantGalleries } : {}),
    fit45: product.fit45 || [],
    swaps: Object.fromEntries(product.variants.filter((v) => v.oos || product.oos).map((v) => [v.sku, dress(replacementsFor(v.sku, catalog))])),
    ...(altsLead ? { altsLead, altsPreview: altsMode === 'preview' } : {}),
    variants: product.variants.map((v) => ({
      sku: v.sku, w: v.w, g: v.g, price: v.price,
      ...(v.bags ? { bags: v.bags } : {}),
      ...(v.limited ? { limited: true } : {}),
      ...(v.oos ? { oos: true } : {}),
      ...(v.compareAt != null ? { compareAt: v.compareAt } : {}),
      ...(v.promo ? { promo: { label: v.promo.label, endsAt: v.promo.endsAt, price: v.promo.price, originalPrice: v.promo.originalPrice, ...(v.promo.special ? { special: true } : {}) } } : {}),
      pack: v.pack, label: v.label, group: v.group, img: v.img, back: v.back, ...(v.backKind ? { backKind: v.backKind } : {}), ...(v.packSrc ? { packSrc: v.packSrc } : {}),
    })),
    ...(tries ? { tries, ...(MIXED_TRY_LEAD[product.id] ? { tryLead: MIXED_TRY_LEAD[product.id] } : {}) } : {}),
  };
  const body = `<main id="main" class="wrap">
    ${crumbs}
    <article class="pdp">
      <div class="pdp__gallery">
        <div class="pdp__stage">
          <img id="pdp-main"${imageFits(product) ? ' class="is-45"' : ''} src="${esc(product.cardImg || '')}" alt="${esc(imageAlt)}" width="900" height="1125">
          <span class="pdp__kind" id="pdp-kind">Bao bì</span>
          <span class="savebadge savebadge--lg" id="pdp-save" hidden></span>
        </div>
        <div class="pdp__thumbs" id="pdp-thumbs"></div>
      </div>
      <div class="pdp__info">
        <p class="kicker">${esc(product.catName)}${product.flavourName ? ' · ' + esc(product.flavourName) : ''}</p>
        <h1>${esc(product.name)}</h1>
        ${product.badgeOverride && product.badge ? `<p><span class="badge badge--tag">${esc(product.badge)}</span></p>` : ''}
        <p class="brandline">${esc(product.brandName)}${product.makerName && product.makerName !== product.brandName ? ' · ' + esc(product.makerName) : ''}</p>
        <p class="lead lead--left">${esc(shown.short)}</p>
        ${product.cat === 'set' && giftBox(product.id) ? `<p class="setlink"><a href="/hop-qua/${esc(product.id)}">Đổi vị trong hộp</a> — chọn từng ngăn, giá cập nhật ngay.</p>${copyLine(giftMode, 'Chưa chắc người nhận thích vị nào? Chạm từng ngăn, Shop đổi giúp trong hộp.')}` : ''}
        ${product.combo ? `<p class="fine"><a href="/san-pham/${encodeURIComponent(product.combo.id)}">${esc(product.combo.label || 'Xem combo')}</a></p>` : ''}
        ${product.notice ? `<p class="pdp__notice" role="note">${esc(product.notice)}</p>` : ''}
        <p class="price" id="pdp-price"></p>
        <p class="unit" id="pdp-unit"></p>
        ${cheersMode ? cheersPreviewLine(catalog, cheersMode) : singleBagLink(product, catalog)}
        ${mixedTryHtml(tries, product.defaultSku, MIXED_TRY_LEAD[product.id])}
        ${product.id === 'vz-mix-cb4-kita-fh' ? kitaXmiLine(catalog, showCopy(settings, 'kitaxmi', owner)) : ''}
        <fieldset class="choiceset">
          <legend>Khối lượng</legend>
          <div class="choices" id="pdp-weights"></div>
        </fieldset>
        <fieldset class="choiceset" id="pdp-pack-wrap" hidden>
          <legend>Mẫu bao bì</legend>
          <div class="swatches" id="pdp-packs"></div>
          ${product.pknote ? `<p class="fine">${esc(product.pknote)}</p>` : '<p class="fine">Cùng khối lượng thì cùng giá, chỉ khác màu túi.</p>'}
        </fieldset>
        <div class="buyrow">
          <label class="qty"><span class="sr">Số lượng</span><input id="pdp-qty" type="number" min="1" max="99" value="1" inputmode="numeric"></label>
          <button class="btn" type="button" id="pdp-add" data-add>${product.oos ? 'Hết hàng đợt này' : (product.variants.find((v) => v.sku === product.defaultSku)?.oos ? 'Hết hàng' : 'Cho vào giỏ')}</button>
        </div>
        <p class="oosnote${oosMode === 'preview' ? ' previewline' : ''}" id="pdp-oos"${product.oos || product.variants.find((v) => v.sku === product.defaultSku)?.oos ? '' : ' hidden'}>${oosMode ? 'Món này Shop tạm hết. Bạn xem những túi đang còn bên dưới nhé.' : 'Hết hàng. Xóa bỏ lựa chọn này và chọn lại.'}${previewTag(oosMode)}</p>
        <div class="alts" id="pdp-alts"${client.swaps[product.defaultSku]?.length ? '' : ' hidden'}>${altCards(client.swaps[product.defaultSku], altsLead ? copyLine(altsMode, altsLead) : '')}</div>
        ${copyLine(inComboCards(product, catalog) ? showCopy(settings, 'incombo', owner) : '', 'Nếu bạn muốn thêm một vị, Shop gói sẵn combo, nhẹ hơn mua lẻ.')}
        ${inComboCards(product, catalog)}
        <ul class="trust">${trust.map((t) => `<li>${esc(t)}</li>`).join('')}</ul>
      </div>
    </article>
    <div class="prose">${product.descriptionOverride ? `<section><h2>Mô tả</h2><p>${esc(product.descriptionOverride)}</p></section>` : ''}${sections}</div>
    ${faqBlock(productFaqs(product, catalog.settings))}
    ${kemBlock(product, kem)}
    <div class="buysticky">
      <div><b id="pdp-sticky-price"></b><span id="pdp-sticky-label"></span></div>
      <button class="btn" type="button" id="pdp-add-2" data-add>${product.oos || product.variants.find((v) => v.sku === product.defaultSku)?.oos ? 'Hết hàng' : 'Cho vào giỏ'}</button>
    </div>
    ${jsonScript('product-data', client)}
  </main>`;
  const lead = product.variants.find((variant) => variant.sku === product.defaultSku) || product.variants[0];
  return layout({
    title: productTitle(product),
    description: productDescription(product),
    page: 'product',
    body,
    scripts: ['/static/js/product.js'],
    seo: {
      path: `/san-pham/${encodeURIComponent(product.id)}`,
      image: product.cardImg,
      type: 'product',
      price: lead?.price,
      jsonld: productJsonLd(product, catalog.settings),
    },
  });
}

// ---------- Trang /combo: combo trộn vị + combo cùng loại có sẵn ----------
// Chỉ đổi cách trình bày; mã, giá, nút mua là của sản phẩm combo trong js/data.js. Id ẩn/hết hàng thì bỏ qua.
const COMBO_PAGE = {
  hero: 'vz-ym-cb-sr',
  groups: [
    { id: 'an-vat', h: 'Ăn vặt mỗi ngày', p: 'Túi vừa ăn, nhiều vị, để sẵn trên bàn làm việc.', ids: ['vz-gg-cb3-deo', 'vz-mix-cb3-an-vat', 'vz-mix-cb4-kita-fh', 'vz-ch-cb3x', 'combo-xoai-say-deo-100g'] },
    { id: 'cap-doi', h: 'Cặp đôi cùng vị', p: 'Hai túi đi cùng nhau: cùng quả khác vị, hoặc hai vị hợp nhau.', ids: ['vz-gg-cb-xmx', 'vz-mix-cb-xth', 'vz-mix-cb-msr', 'vz-gg-cb-xc', 'vz-mix-cb-ymo', 'vz-mix-cb-mcmo', 'vz-mix-cb-ymmc', 'vz-mix-cb-xmi'] },
    { id: 'qua-bieu', h: 'Quà biếu', p: 'Thăng hoa, hạt hộp giấy, sầu riêng: gói sẵn là thành quà.', ids: ['combo-xoai-mangcut-saurieng', 'vz-mix-cb3-thang-hoa', 'vz-mix-cb-ymmcmo', 'vz-mix-cb3-sr-xoai', 'vz-mix-cb-ch-mit', 'vz-mix-cb3-hat-sr', 'vz-ps-cb3', 'vz-combo-5-hop-hat'] },
  ],
};
// Combo không ghi comboOf (6 túi cùng loại): món lẻ để tính "Tiết kiệm".
const COMBO_ITEMS = { 'combo-xoai-say-deo-100g': Array(6).fill('MQ-DXO-100-GG') };
// Dòng chữ nhỏ dưới giá: "Muốn thử 1 túi trước?". Chỉ combo cùng một món trong
// danh sách này; thêm một dòng id combo → mã túi lẻ khi muốn bật thêm. Giá lấy
// từ SKU đó trong danh mục lúc render. Hết hàng hoặc không có giá thì ẩn link.
// Combo trộn không đưa vào đây — xem MIXED_TRY.
const SINGLE_BAG = {
  'vz-ch-cb3x': 'MQ-DXC-200-CHA',
};
// Combo trộn: một dòng "Bạn muốn thử từng vị?" và link từng túi lẻ.
// Thêm id combo → các túi [mã, tên ngắn]. Nếu từng mã combo khác túi (đổi khối lượng),
// ghi theo mã combo. Giá lấy lúc render; túi hết hàng thì bỏ link đó.
const XMS = (xoai, xoaiLabel) => [
  [xoai, xoaiLabel],
  ['MQ-THMC-100-GG', 'Măng cụt 100g'],
  ['MQ-THSR-080-FH', 'Sầu riêng 80g'],
];
const MIXED_TRY = {
  'combo-xoai-mangcut-saurieng': {
    'MQ-CB3-XMS-100': XMS('MQ-DXO-100-FHV', 'Xoài dẻo 100g'),
    'MQ-CB3-XMS-200-T': XMS('MQ-DXO-200-FHT', 'Xoài dẻo 200g'),
    'MQ-CB3-XMS-200-V': XMS('MQ-DXO-200-FHV', 'Xoài dẻo 200g'),
    'MQ-CB3-XMS-300-T': XMS('MQ-DXO-300-FHT', 'Xoài dẻo 300g'),
    'MQ-CB3-XMS-300-V': XMS('MQ-DXO-300-FHV', 'Xoài dẻo 300g'),
  },
  'vz-mix-cb-xmi': [
    ['MQ-GMI-300-FH', 'Mít thái 300g'],
    ['MQ-DXO-200-FHV', 'Xoài dẻo 200g'],
  ],
  'vz-mix-cb-ymo': [
    ['MQ-THSR-105-YM', 'Sầu riêng Yummy 105g'],
    ['MQ-DXM-200-GG', 'Xoài muối ớt 200g'],
  ],
  'vz-mix-cb-ch-mit': [
    ['MQ-THSR-110-CH', 'Sầu riêng Cheers+ 105g'],
    ['MQ-GMI-300-FH', 'Mít thái 300g'],
  ],
  'vz-mix-cb-mcmo': [
    ['MQ-THMC-100-GG', 'Măng cụt 100g'],
    ['MQ-DXM-200-GG', 'Xoài muối ớt 200g'],
  ],
  'vz-ym-cb-sr': [
    ['MQ-THSR-105-YM', 'Sầu riêng Yummy 105g'],
  ],
};
// Câu dẫn riêng. Combo không có trong đây vẫn dùng "Bạn muốn thử từng vị?".
const MIXED_TRY_LEAD = {
  'vz-ym-cb-sr': 'Bạn đã sẵn sàng chưa? Hay thử ủng hộ Shop gói lẻ nhé',
};

function singleBagLink(product, catalog) {
  const sku = SINGLE_BAG[product.id];
  if (!sku) return '';
  const hit = shopSkuIndex(catalog).get(sku);
  const v = hit?.v;
  if (!v?.price || v.oos || hit.p?.oos) return '';
  const href = `/san-pham/${encodeURIComponent(hit.p.id)}?sku=${encodeURIComponent(v.sku)}`;
  return `<p class="fine trybag"><a href="${href}">Muốn thử 1 túi trước? Xem gói lẻ ${esc(vnd(v.price))} →</a></p>`;
}

function tryItem(sku, label, catalog) {
  const hit = shopSkuIndex(catalog).get(sku);
  const v = hit?.v;
  if (!v?.price || v.oos || hit.p?.oos) return null;
  return {
    sku: v.sku,
    label,
    price: v.price,
    href: `/san-pham/${encodeURIComponent(hit.p.id)}?sku=${encodeURIComponent(v.sku)}`,
  };
}

function mixedTries(product, catalog) {
  const spec = MIXED_TRY[product.id];
  if (!spec) return null;
  const byVariant = Array.isArray(spec)
    ? Object.fromEntries((product.variants || []).map((v) => [v.sku, spec]))
    : spec;
  const tries = {};
  for (const [sku, rows] of Object.entries(byVariant)) {
    const items = rows.map(([id, label]) => tryItem(id, label, catalog)).filter(Boolean);
    if (items.length) tries[sku] = items;
  }
  return Object.keys(tries).length ? tries : null;
}

function mixedTryHtml(tries, sku, lead) {
  if (!tries) return '';
  const items = tries[sku] || [];
  if (!items.length) return `<p class="fine trybag" id="pdp-try" hidden></p>`;
  if (lead && items.length === 1) {
    const item = items[0];
    return `<p class="fine trybag trybag--ask" id="pdp-try"><a href="${esc(item.href)}">${esc(lead)} · ${esc(vnd(item.price))}</a></p>`;
  }
  const links = items.map((item) => `<a href="${esc(item.href)}">${esc(item.label)} · ${esc(vnd(item.price))}</a>`).join(' · ');
  return `<p class="fine trybag" id="pdp-try">Bạn muốn thử từng vị? ${links}</p>`;
}
// Ảnh riêng cho trang /combo khi ảnh sản phẩm có chữ khuyến mãi hoặc món không thuộc combo (ảnh ghép từ ảnh túi lẻ).
const COMBO_IMG = {
  'vz-ch-cb3x': '/assets/products/vz/vz-ch-cb3x-3tui.webp',
  'combo-xoai-say-deo-100g': '/assets/products/vz/combo-xoai-6tui.webp',
};

function shopSkuIndex(catalog) {
  const m = new Map();
  for (const p of catalog.products) for (const v of p.variants) m.set(v.sku, { p, v });
  return m;
}

// Món trong combo, tổng giá lẻ (giá thật đang bán), giá combo, tiết kiệm. Thiếu giá một món thì không ghi tiết kiệm.
function comboInfo(p, idx) {
  const def = p.variants.find((v) => v.sku === p.defaultSku) || p.variants[0];
  const skus = COMBO_ITEMS[p.id] || p.comboOf;
  const lines = [];
  for (const sku of skus) {
    const hit = idx.get(sku);
    const key = hit ? hit.p.id + '|' + hit.v.sku : sku;
    const prev = lines.find((l) => l.key === key);
    if (prev) { prev.n += 1; continue; }
    lines.push({ key, n: 1, sku, price: hit?.v.price || 0, name: hit ? hit.p.name : sku, w: hit ? hit.v.w : '', href: hit ? `/san-pham/${encodeURIComponent(hit.p.id)}` : '' });
  }
  const priced = lines.every((l) => l.price > 0);
  const sum = lines.reduce((t, l) => t + l.price * l.n, 0);
  const price = def?.price || 0;
  return { lines, sum: priced ? sum : 0, price, save: priced && price > 0 && price < sum ? sum - price : 0, count: skus.length, w: def?.w || '' };
}

const kShort = (n) => (n % 1000 === 0 ? `${n / 1000}k` : vnd(n));

function comboImg(p) {
  if (COMBO_IMG[p.id]) return { src: COMBO_IMG[p.id], srcset: '' };
  const { hero, img } = cardImage(p);
  return { src: hero?.thumb || img, srcset: hero?.thumb ? ` srcset="${esc(hero.thumb)} 480w, ${esc(hero.src)} 1200w"` : '' };
}

function comboCard(p, idx, { eager = false, sizes = '(max-width: 719px) 50vw, (max-width: 979px) 33vw, 300px' } = {}) {
  const info = comboInfo(p, idx);
  const href = `/san-pham/${encodeURIComponent(p.id)}`;
  const { src, srcset } = comboImg(p);
  const canBuy = p.defaultSku && info.price > 0 && !p.oos;
  return `<article class="cbcard">
    <a class="cbcard__img" href="${href}"><img src="${esc(src)}"${srcset}${srcset ? ` sizes="${sizes}"` : ''} alt="${esc(p.name)}" loading="${eager ? 'eager' : 'lazy'}" decoding="async" width="480" height="600"><span class="cbcard__n">${info.count} túi</span>${comboCornerBadge(p, info.save)}</a>
    <div class="cbcard__body">
      <h3><a href="${href}">${esc(p.name)}</a></h3>
      <ul class="cbcard__items">${info.lines.map((l) => `<li>${l.n > 1 ? `<b>${l.n} ×</b> ` : ''}${esc(l.name)}${l.w ? ` <span>${esc(l.w)}</span>` : ''}</li>`).join('')}</ul>
      <div class="cbcard__foot">
        <p class="cbcard__price"><b>${esc(vnd(info.price))}</b>${specialOf(p) ? ` ${specialWas(specialOf(p))}` : info.save ? wasPrice(info.sum) : ''}</p>
        ${canBuy ? `<button type="button" class="btn btn--small" data-add-sku="${esc(p.defaultSku)}" aria-label="Thêm ${esc(p.name)} vào giỏ">Thêm combo</button>` : `<a class="btn btn--small btn--ghost" href="${href}">Xem</a>`}
      </div>
    </div>
  </article>`;
}

function comboLive(catalog) {
  const byId = new Map(catalog.products.filter((p) => !p.oos && p.priceFrom > 0).map((p) => [p.id, p]));
  return (id) => byId.get(id);
}

// Dải nhỏ "Combo gợi ý" ở /cua-hang (cả hai kiểu, chỉ khi chưa lọc).
function comboStrip(catalog) {
  const get = comboLive(catalog);
  const idx = shopSkuIndex(catalog);
  const picks = [COMBO_PAGE.hero, ...COMBO_PAGE.groups.map((g) => g.ids[0]), 'vz-gg-cb-xmx'].map(get).filter(Boolean)
    .filter((p, i, a) => a.indexOf(p) === i).slice(0, 4);
  if (!picks.length) return '';
  return `<section class="cbstrip" aria-labelledby="cbstrip-h">
      <div class="cbstrip__h"><h2 id="cbstrip-h">Combo gợi ý</h2><a href="/combo">Xem tất cả combo <span aria-hidden="true">→</span></a></div>
      <div class="cbstrip__list">${picks.map((p) => comboCard(p, idx)).join('')}</div>
    </section>`;
}

// "Có trong combo …" trên trang sản phẩm lẻ: các combo đang bán có chứa một mã của trang này.
function inCombos(product, catalog) {
  if (isComboProduct(product)) return [];
  const skus = new Set(product.variants.map((v) => v.sku));
  return catalog.products.filter((p) => p.id !== product.id && !p.oos && !p.hidden && p.priceFrom > 0
    && (COMBO_ITEMS[p.id] || p.comboOf).some((sku) => skus.has(sku)))
    .sort((a, b) => (b.mixed - a.mixed) || a.rank - b.rank);
}

// Trang món lẻ: thẻ combo nhỏ (ảnh, tên, giá, mua lẻ gạch ngang, nhãn tiết kiệm, nút thêm) thay cho dòng chữ "Có trong combo".
function inComboCards(product, catalog) {
  const list = inCombos(product, catalog).slice(0, 2);
  if (!list.length) return '';
  const idx = shopSkuIndex(catalog);
  return `<section class="incombo" aria-labelledby="incombo-h">
      <p class="incombo__h" id="incombo-h">Có trong combo <a href="/combo">Xem các combo</a></p>
      ${list.map((p) => {
        const info = comboInfo(p, idx);
        const href = `/san-pham/${encodeURIComponent(p.id)}`;
        const { src } = comboImg(p);
        return `<article class="cbmini">
        <a class="cbmini__img" href="${href}"><img src="${esc(src)}" alt="${esc(p.name)}" width="72" height="90" loading="lazy" decoding="async"></a>
        <div class="cbmini__body">
          <a class="cbmini__name" href="${href}">${esc(p.name)}</a>
          ${p.superSave && info.save ? `<span class="cbmini__save">Siêu tiết kiệm ${esc(kShort(info.save))}</span>` : specialOf(p) ? `<span class="cbmini__save">${esc(specialTag(specialOf(p)))}</span>` : info.save ? `<span class="cbmini__save">Tiết kiệm ${esc(kShort(info.save))}</span>` : ''}
          <p class="cbmini__price"><b>${esc(vnd(info.price))}</b>${specialOf(p) ? ` ${specialWas(specialOf(p))}` : info.save ? ` ${wasPrice(info.sum)}` : ''}</p>
        </div>
        <button type="button" class="btn btn--small" data-add-sku="${esc(p.defaultSku)}" aria-label="Thêm ${esc(p.name)} vào giỏ">Thêm</button>
      </article>`;
      }).join('')}
    </section>`;
}

export function comboPage(catalog) {
  const get = comboLive(catalog);
  const idx = shopSkuIndex(catalog);
  const hero = get(COMBO_PAGE.hero);
  let heroHtml = '';
  if (hero) {
    const info = comboInfo(hero, idx);
    const { src } = comboImg(hero);
    const big = hero.variants.find((v) => v.sku === hero.defaultSku)?.img || src;
    heroHtml = `<section class="cbhero" aria-labelledby="cbhero-h">
      <a class="cbhero__img" href="/san-pham/${encodeURIComponent(hero.id)}"><img src="${esc(big)}" alt="${esc(hero.name)}" width="1200" height="1500" fetchpriority="high">${comboCornerBadge(hero, info.save, 'savebadge--lg')}</a>
      <div class="cbhero__txt">
        <p class="kicker">Combo nổi bật · ${info.count} túi</p>
        <h2 id="cbhero-h">${esc(hero.name)}</h2>
        <p class="cbhero__lead">${esc(hero.short)}</p>
        <ul class="cbhero__items">${info.lines.map((l) => `<li><a href="${esc(l.href)}">${esc(l.name)}</a><span>${esc(l.w)} · ${esc(vnd(l.price))}</span></li>`).join('')}</ul>
        <p class="cbhero__price"><b>${esc(vnd(info.price))}</b>${specialOf(hero) ? ` ${specialWas(specialOf(hero))}` : info.save ? ` ${wasPrice(info.sum)}` : ''}</p>
        <div class="cbhero__act">
          <button type="button" class="btn" data-add-sku="${esc(hero.defaultSku)}">Thêm combo vào giỏ</button>
          <a class="btn btn--ghost" href="/san-pham/${encodeURIComponent(hero.id)}">Xem chi tiết</a>
        </div>
      </div>
    </section>`;
  }
  const groups = COMBO_PAGE.groups.map((g) => {
    const items = g.ids.map(get).filter(Boolean);
    if (!items.length) return '';
    return `<section class="cbgroup" id="${esc(g.id)}" aria-labelledby="cbg-${esc(g.id)}">
      <div class="cbgroup__h"><h2 id="cbg-${esc(g.id)}">${esc(g.h)}</h2><p>${esc(g.p)}</p></div>
      <div class="cbgrid">${items.map((p, i) => comboCard(p, idx, { eager: g === COMBO_PAGE.groups[0] && i < 2 })).join('')}</div>
    </section>`;
  }).join('');
  const s = catalog.settings;
  const body = `<main id="main" class="wrap combo">
    <header class="pagehead cbhead">
      <h1>Combo</h1>
      <p>Ghép sẵn từ các túi đang bán ở cửa hàng, nguyên bao bì. Giá combo rẻ hơn tổng giá lẻ, số tiết kiệm tính từ giá lẻ thật. Hộp quà nhiều ngăn thì <a href="/hop-qua">đổi vị từng ngăn</a>.</p>
      <nav class="cbjump" aria-label="Nhóm combo">${COMBO_PAGE.groups.map((g) => `<a href="#${esc(g.id)}">${esc(g.h)}</a>`).join('')}</nav>
    </header>
    ${heroHtml}
    ${groups}
    <p class="cbnote">${esc(bannerText(s))}. Combo cũng được giảm theo đơn và vẫn tính vào mức đơn.</p>
  </main>`;
  return layout({
    title: pageCopy('combo', PAGE_SEO.combo).title,
    description: pageCopy('combo', PAGE_SEO.combo).description,
    page: 'combo',
    body,
  });
}

function cartCopy(owner) {
  const settings = getSettings();
  const copy = {};
  const swap = showCopy(settings, 'cartswap', owner);
  const ship = showCopy(settings, 'freeship', owner);
  const empty = showCopy(settings, 'emptycart', owner);
  const custom = showCopy(settings, 'giftcustom', owner);
  if (swap) copy.nudge = { text: 'Shop thấy ghép combo thì vừa túi, lại nhẹ hơn {save}.', preview: swap === 'preview' };
  if (ship) copy.ship = { text: 'Thêm túi này là đơn được miễn ship, bạn tham khảo nhé.', preview: ship === 'preview' };
  if (empty) copy.empty = { text: 'Giỏ còn trống. Bạn thử một túi yêu thích, hoặc xem combo tiết kiệm của Shop nhé.', preview: empty === 'preview' };
  if (custom) copy.giftcustom = { text: 'Set tùy chọn', preview: custom === 'preview' };
  return copy;
}

export function cartPage({ owner = false } = {}) {
  const body = `<main id="main" class="wrap narrow">
    <h1>Giỏ hàng</h1>
    <div id="cart-body"><p>Đang mở giỏ…</p></div>
    ${jsonScript('cart-copy', cartCopy(owner))}
  </main>`;
  return layout({
    title: 'Giỏ hàng | Mộc Quả',
    description: 'Giỏ hàng Mộc Quả.',
    page: 'cart',
    body,
    scripts: ['/static/js/cart.js'],
  });
}

function stkCard(bank) {
  if (!bank.ready) return '';
  return `<div class="stkcard">
    <p class="stk__bank">${esc(bank.bankName || 'Ngân hàng')}</p>
    <p class="stk__no">${esc(bank.accountNo)}</p>
    <p class="stk__name">${esc(bank.accountName)}</p>
    <p class="fine">Số này để bạn biết trước. Mã QR đúng số tiền nằm ở trang sau.</p>
  </div>`;
}

export function checkoutPage(catalog, { owner = false } = {}) {
  const provinces = catalog.provinces.map((p) => `<option value="${esc(p)}">${esc(p)}</option>`).join('');
  const bank = bankConfig();
  const bankLine = bank.ready
    ? 'Mã QR hiện ngay sau khi đặt, đúng số tiền. Nội dung là mã đơn — giữ nguyên.'
    : 'Shop chưa gắn tài khoản nhận tiền. Bạn vẫn đặt được; shop gửi số tài khoản sau.';
  const cod = catalog.settings.codEnabled
    ? `<label class="radio"><input type="radio" name="pay" value="cod"><span><b>Trả khi nhận hàng</b><small>Shipper thu tiền mặt. Shop gọi xác nhận trước khi gửi.</small></span></label>`
    : '';
  const body = `<main id="main" class="wrap narrow page-checkout">
    <p class="kicker">Một bước</p>
    <h1>Đặt hàng</h1>
    <form id="co-form" novalidate>
      <section>
        <h2>Người nhận</h2>
        <div class="fields">
          <label class="field">Họ tên <input name="name" required autocomplete="name" maxlength="80"></label>
          <label class="field">Điện thoại <input name="phone" required autocomplete="tel" inputmode="tel" placeholder="09xxxxxxxx" maxlength="15"></label>
          <label class="field">Tỉnh thành
            <select name="province" required>
              <option value="">Chọn tỉnh thành</option>
              ${provinces}
            </select>
          </label>
          <label class="field">Phường xã <input name="ward" autocomplete="address-level3" maxlength="80"></label>
          <label class="field">Địa chỉ <input name="address" required autocomplete="street-address" maxlength="180" placeholder="Số nhà, đường"></label>
          <label class="field">Ghi chú <textarea name="note" rows="3" maxlength="400" placeholder="Giờ nhận, lời nhắn trên thiệp…"></textarea></label>
        </div>
      </section>
      <section>
        <h2>Thanh toán</h2>
        <div class="radios">
          <label class="radio"><input type="radio" name="pay" value="vietqr" checked><span><b>Chuyển khoản</b><small>${bankLine}</small></span></label>
          ${stkCard(bank)}
          ${cod}
        </div>
      </section>
      <section>
        <h2>Đơn của bạn</h2>
        <div id="co-summary"><p>Đang tính tiền…</p></div>
        ${jsonScript('cart-copy', cartCopy(owner))}
      </section>
      <p class="formerr" id="co-err" role="alert"></p>
      <div class="paybar">
        <p class="paybar__due"><span>Cần trả</span><b id="co-due">…</b></p>
        <button class="btn" type="submit" id="co-submit">Đặt và hiện mã QR</button>
      </div>
    </form>
  </main>`;
  return layout({
    title: 'Đặt hàng | Mộc Quả',
    description: 'Đặt hàng trái cây sấy Mộc Quả.',
    page: 'checkout',
    body,
    scripts: ['/static/js/checkout.js'],
  });
}

const STATUS_LABEL = Object.fromEntries(STATUSES);

function customerStatus(order) {
  if (order.payMethod === 'cod' && order.status === 'da_nhan') return 'Trả khi nhận hàng';
  const labels = {
    cho_ck: 'Chờ chuyển khoản',
    da_nhan: 'Đã nhận tiền',
    dang_giao: 'Đang giao',
    xong: 'Đã giao',
  };
  return labels[order.status] || STATUS_LABEL[order.status] || order.status;
}

function copyButton(value, label) {
  return `<button type="button" class="btn btn--small btn--ghost" data-copy="${esc(value)}">${esc(label)}</button>`;
}

function contentsNote(item) {
  if (!Array.isArray(item.contents) || !item.contents.length) return '';
  const si = item.wholesalePct ? ` · giá sỉ −${item.wholesalePct}%` : '';
  return `<small class="contents">${esc(item.contents.map((row) => `${row.name} ${row.grams}g`).join(' · '))}${si}</small>`;
}

export function orderPage(order, qr, { owner = false } = {}) {
  const lines = order.items.map((item) => `<li><span><b>${esc(item.name)}</b><small>${esc(item.w)} · × ${item.qty}</small>${contentsNote(item)}</span><b>${vnd(item.line)}</b></li>`).join('');
  const gifts = (order.gifts || []).map((g) => `<li class="giftline"><span><b>${esc(g.name)}</b><small>${esc(g.w)} · × ${g.qty}${g.retail ? ' · giá bán ' + vnd(g.retail) : ''}</small></span><b>0đ</b></li>`).join('');
  const due = `<p class="due"><span>Cần trả</span><b data-amount="${order.summary.total}">${vnd(order.summary.total)}</b></p>`;
  let pay = '';
  if (order.payMethod === 'cod') {
    pay = `<section class="paybox"><h2>Trả khi nhận hàng</h2><p>Bạn không cần chuyển khoản. Shop gọi xác nhận rồi gửi hàng, shipper thu ${vnd(order.summary.total)}.</p></section>`;
  } else if (qr.ready) {
    const bankLabel = qr.bankName || `Ngân hàng BIN ${qr.bin}`;
    pay = `<section class="paybox">
      <h2>Chuyển khoản</h2>
      <ol class="paysteps">
        <li>Quét mã bằng app ngân hàng.</li>
        <li>Kiểm tra số tiền và nội dung. Giữ nguyên nội dung.</li>
        <li>Giữ trang này. Shop đối soát theo mã đơn.</li>
      </ol>
      ${due}
      <div class="paybox__grid">
        <div class="qr"><img src="${esc(qr.url)}" alt="Mã VietQR ${esc(vnd(order.summary.total))}, nội dung ${esc(order.code)}" width="360" height="360"></div>
        <div class="stkcard">
          <p class="fine">Ngân hàng</p>
          <p class="stk__bank">${esc(bankLabel)}</p>
          <p class="fine">Số tài khoản</p>
          <p class="stk__no">${esc(qr.accountNo)}</p>
          ${copyButton(qr.accountNo, 'Chép số tài khoản')}
          <p class="fine">Chủ tài khoản</p>
          <p class="stk__name">${esc(qr.accountName)}</p>
          <p class="fine">Nội dung chuyển khoản</p>
          <p class="stk__code"><code>${esc(order.code)}</code></p>
          ${copyButton(order.code, 'Chép nội dung')}
          ${copyButton(String(order.summary.total), 'Chép số tiền')}
        </div>
      </div>
      <p class="fine">Biên lai gửi shop khi cần. Chưa có chỗ tải ảnh lên web.</p>
    </section>`;
  } else {
    pay = `<section class="paybox">
      <h2>Chờ số tài khoản</h2>
      <p>Đơn đã ghi. Shop chưa gắn tài khoản trên web, nên mã QR chưa hiện. Giữ mã đơn và số tiền — khi shop gửi số, chuyển đúng nội dung là mã đơn.</p>
      ${due}
      <div class="stkcard">
        <p class="fine">Nội dung chuyển khoản</p>
        <p class="stk__code"><code>${esc(order.code)}</code></p>
        ${copyButton(order.code, 'Chép nội dung')}
      </div>
    </section>`;
  }
  const body = `<main id="main" class="wrap narrow">
    <p class="status status--${esc(order.status)}">${esc(customerStatus(order))}</p>
    <h1>Đơn ${esc(order.code)}</h1>
    <p class="lead lead--left">Cảm ơn ${esc(order.customer.name)}.</p>
    ${copyLine(showCopy(getSettings(), 'thanks', owner), `Shop đã nhận đơn. Cần đổi ngày giao hoặc thêm lời chúc trên hộp, bạn nhắn Shop qua <a href="https://zalo.me/${esc(shopContact.phones[0]?.tel || '')}" target="_blank" rel="noopener">Zalo</a> nhé.`)}
    ${order.payMethod === 'cod' ? due : ''}
    ${pay}
    <section>
      <h2>Trong đơn</h2>
      <ul class="lines">${lines}${gifts}</ul>
      <p class="sumrow"><span>Tiền hàng</span><b>${vnd(order.summary.subtotal)}</b></p>
      ${order.summary.discount ? `<p class="sumrow sumrow--discount"><span>Giảm ${order.summary.discountPct ? order.summary.discountPct + '% ' : ''}theo đơn${order.summary.discountBase && order.summary.discountBase < order.summary.subtotal ? '<small> (không áp cho combo)</small>' : ''}</span><b>−${vnd(order.summary.discount)}</b></p>` : ''}
      ${order.summary.siNote ? `<p class="hint">${esc(order.summary.siNote)}</p>` : ''}
      <p class="sumrow"><span>Giao hàng</span><b>${order.summary.ship ? vnd(order.summary.ship) : 'Miễn phí'}</b></p>
      <p class="sumrow sumrow--total"><span>Tổng</span><b>${vnd(order.summary.total)}</b></p>
    </section>
    <section>
      <h2>Giao tới</h2>
      <p>${esc(order.customer.name)} · ${esc(order.customer.phone)}<br>${esc([order.customer.address, order.customer.ward, order.customer.province].filter(Boolean).join(', '))}</p>
      ${order.note ? `<p class="fine">Ghi chú: ${esc(order.note)}</p>` : ''}
    </section>
    <p><a class="btn btn--ghost" href="/cua-hang">Tiếp tục xem hàng</a></p>
  </main>`;
  return layout({
    title: `Đơn ${order.code} | Mộc Quả`,
    description: `Đơn hàng ${order.code} tại Mộc Quả.`,
    page: 'order',
    body,
    scripts: ['/static/js/order.js'],
  });
}

export function trackPage(message = '') {
  const body = `<main id="main" class="wrap narrow">
    <h1>Tra cứu đơn</h1>
    <p class="lead lead--left">Điền mã đơn shop gửi sau khi đặt, dạng MQ251024-AB12CD.</p>
    <form class="find" action="/tra-cuu" method="get">
      <label class="sr" for="code">Mã đơn</label>
      <input id="code" name="code" required placeholder="MQ…" autocapitalize="characters">
      <button class="btn" type="submit">Xem đơn</button>
    </form>
    ${message ? `<p class="formerr">${esc(message)}</p>` : ''}
  </main>`;
  return layout({
    title: 'Tra cứu đơn | Mộc Quả',
    description: 'Tra cứu đơn hàng Mộc Quả.',
    page: 'track',
    body,
  });
}

export function adminPage() {
  const body = `<main id="main" class="wrap admin">
    <section id="login-panel">
      <p class="kicker">Chủ shop</p>
      <h1>Quản lý đơn</h1>
      <p class="lead lead--left">Mật khẩu đặt trong biến môi trường ADMIN_PASSWORD trên máy chủ, không lưu trong trình duyệt của khách.</p>
      <form id="login-form" class="fields">
        <label class="field">Mật khẩu <input type="password" name="password" required autocomplete="current-password"></label>
        <button class="btn" type="submit">Vào</button>
        <p class="formerr" id="login-err" role="alert"></p>
      </form>
    </section>
    <section id="dash" hidden>
      <div class="dashhead">
        <h1>Đơn và giá</h1>
        <button class="btn btn--ghost btn--small" type="button" id="logout">Thoát</button>
      </div>
      <p class="notice" id="bank-warn" hidden>Chưa cấu hình BANK_BIN, ACCOUNT_NO, ACCOUNT_NAME. Khách đặt chuyển khoản vẫn có mã đơn và số tiền, nhưng chưa thấy QR.</p>
      <p class="fine" id="store-status" role="status"></p>
      <button class="btn btn--small btn--ghost" type="button" id="store-check">Kiểm tra kết nối</button>
      <section id="landing-builder" class="backup" hidden></section>
      <section id="copy-preview" class="backup"></section>
      <section id="fb-autopost" class="backup"></section>
      <section id="ai-warmup" class="backup"></section>
      <section id="holiday-promo" class="backup"></section>
      <section id="wholesale-tiers" class="backup"></section>
      <section class="backup">
        <h2>Bản sao đơn</h2>
        <p class="fine" id="backup-note">Gói miễn phí không giữ file. Sau mỗi đợt đơn, và trước khi deploy, xuất JSON rồi cất trên máy. Danh sách bên dưới là 200 đơn mới. File xuất gồm mọi đơn.</p>
        <div class="backup-actions">
          <a class="btn btn--small" href="/api/admin/backup.json">Xuất tất cả (JSON)</a>
          <a class="btn btn--small btn--ghost" href="/api/admin/backup.csv">Xuất đơn (CSV)</a>
          <button class="btn btn--small btn--ghost" type="button" id="tg-test">Gửi thử thông báo</button>
        </div>
        <p class="fine" id="tg-test-msg" role="status"></p>
        <p class="fine">Nút này gửi tin thử lên Telegram và ghi một dòng TEST lên Google Sheet. Không tạo đơn thật.</p>
        <p class="fine">JSON để nhập lại. CSV chỉ để mở bằng Excel.</p>
        <details>
          <summary>Nhập lại từ file JSON</summary>
          <form id="restore-form" class="fields">
            <label class="field">File JSON đã xuất <input type="file" name="file" accept="application/json,.json" required></label>
            <label class="check"><input type="radio" name="mode" value="merge" checked> Thêm đơn còn thiếu</label>
            <label class="check"><input type="radio" name="mode" value="replace"> Thay toàn bộ đơn bằng file</label>
            <label class="check" id="replace-confirm" hidden><input type="checkbox" name="confirm"> Tôi hiểu: đơn hiện tại sẽ bị xoá và thay bằng file này.</label>
            <label class="check"><input type="checkbox" name="restoreShop"> Khôi phục luôn giá đã sửa và cài đặt giao hàng trong file</label>
            <button class="btn btn--small" type="submit">Nhập bản sao</button>
            <p class="fine" id="restore-msg" role="status"></p>
          </form>
        </details>
      </section>
      <div class="tabs" role="tablist">
        <button type="button" data-tab="orders" class="is-on">Đơn hàng</button>
        <button type="button" data-tab="prices">Giá và ảnh</button>
        <button type="button" data-tab="content">Nội dung</button>
        <button type="button" data-tab="promo">Giao hàng &amp; ưu đãi</button>
        <button type="button" data-tab="refs">So sánh giá</button>
        <button type="button" data-tab="catalog">Danh mục</button>
      </div>
      <div id="panel-orders"></div>
      <div id="panel-prices" hidden></div>
      <div id="panel-content" hidden></div>
      <div id="panel-promo" hidden></div>
      <div id="panel-refs" hidden></div>
      <div id="panel-catalog" hidden></div>
    </section>
  </main>`;
  return layout({
    title: 'Quản lý | Mộc Quả',
    description: 'Trang quản trị Mộc Quả.',
    page: 'admin',
    body,
    styles: ['/static/css/landing.css'],
    scripts: ['/static/js/admin.js?v=61', '/static/js/landing-admin.js?v=60'],
  });
}

export function comparePage(rows) {
  const brands = new Set(rows.map((r) => r.brand)).size;
  const priced = rows.filter((r) => r.price != null && r.weightG).length;
  const dates = rows.map((r) => r.checkedAt).filter(Boolean).sort();
  const last = dates.length ? dates[dates.length - 1].split('-').reverse().join('/') : '';
  const body = `<main id="main" class="cmp">
    <section class="cmp-hero">
      <div class="wrap">
        <p class="cmp-kicker">Bảng tham chiếu giá</p>
        <h1>Thương hiệu → Nhãn → Khối lượng</h1>
        <p class="cmp-lead">${esc(brands)} thương hiệu · ${esc(rows.length)} quy cách · ${esc(priced)} có giá${last ? ` · kiểm ${esc(last)}` : ''}. Giá là giá niêm yết trên trang nguồn. Mỗi ô có link và ngày xem.</p>
        <p class="cmp-warn">Khối lượng Mộc Quả là <b>ước lượng</b> theo kích thước hũ, chưa cân thật.</p>
      </div>
    </section>
    <section class="wrap cmp-body">
      <div class="cmp-filters" id="cmp-filters" aria-label="Bộ lọc"></div>
      <p class="cmp-count" id="cmp-count" role="status"></p>
      <div id="cmp-tree" class="cmp-tree"><p class="fine">Đang tải bảng…</p></div>
    </section>
    <div class="cmp-tray" id="cmp-tray" hidden>
      <div class="wrap cmp-tray__in">
        <div class="cmp-tray__items" id="cmp-tray-items"></div>
        <button type="button" class="cmp-btn" id="cmp-open">So sánh</button>
        <button type="button" class="cmp-btn cmp-btn--ghost" id="cmp-clear" aria-label="Bỏ chọn tất cả">Bỏ</button>
      </div>
    </div>
    <dialog class="cmp-dialog" id="cmp-dialog" aria-labelledby="cmp-dialog-title">
      <div class="cmp-dialog__head">
        <h2 id="cmp-dialog-title">So sánh giá / 100g</h2>
        <button type="button" class="cmp-btn cmp-btn--ghost" id="cmp-close">Đóng</button>
      </div>
      <div id="cmp-table"></div>
    </dialog>
    ${jsonScript('price-refs-data', rows)}
  </main>`;
  return layout({
    title: pageCopy('compare', PAGE_SEO.compare).title,
    description: pageCopy('compare', PAGE_SEO.compare).description,
    page: 'compare',
    body,
    scripts: ['/static/js/compare.js'],
  });
}

export function catalogPage(data) {
  const variants = data.products.flatMap((p) => p.variants);
  const own = data.products.filter((p) => data.brands.find((b) => b.id === p.brand)?.kind === 'own').length;
  const verify = data.products.filter((p) => p.verify || p.variants.some((v) => v.verify)).length;
  const labels = new Set(data.products.map((p) => p.label)).size;
  const body = `<main id="main" class="dm">
    <section class="dm-hero">
      <div class="wrap dm-hero__in">
        <div>
          <p class="dm-kicker">Danh mục tra cứu</p>
          <h1>Thương hiệu <i>→</i> Nhãn <i>→</i> Sản phẩm <i>→</i> Khối lượng</h1>
          <p class="dm-slogan">Quả của đất · Quà của tình</p>
        </div>
        <dl class="dm-stats">
          <div><dt>Sản phẩm</dt><dd>${esc(data.products.length)}</dd></div>
          <div><dt>Mã khối lượng</dt><dd>${esc(variants.length)}</dd></div>
          <div><dt>Nhãn</dt><dd>${esc(labels)}</dd></div>
          <div><dt>Mộc Quả</dt><dd>${esc(own)}</dd></div>
          <div class="is-warn"><dt>Cần kiểm tra</dt><dd>${esc(verify)}</dd></div>
        </dl>
      </div>
    </section>
    <section class="dm-bar" aria-label="Tìm và lọc">
      <div class="wrap">
        <div class="dm-bar__row">
          <label class="dm-search"><span class="sr">Tìm sản phẩm</span>
            <input id="dm-q" type="search" placeholder="Tìm tên, nhãn hoặc mã (vd: xoài, VZ-GG, 100g)" autocomplete="off">
          </label>
          <div class="dm-view" role="tablist" aria-label="Kiểu xem">
            <button type="button" role="tab" data-view="grid" class="is-on" aria-selected="true">Danh mục</button>
            <button type="button" role="tab" data-view="compare" aria-selected="false">So sánh</button>
          </div>
        </div>
        <div class="dm-chips" id="dm-brand" aria-label="Thương hiệu"></div>
        <div class="dm-chips" id="dm-cat" aria-label="Nhóm sản phẩm"></div>
        <div class="dm-chips dm-chips--labels" id="dm-label" aria-label="Nhãn"></div>
      </div>
    </section>
    <section class="wrap dm-body">
      <p class="dm-count" id="dm-count" role="status"></p>
      <div id="dm-grid"><p class="fine">Đang tải danh mục…</p></div>
      <div id="dm-compare" hidden></div>
      <section class="dm-gallery" id="dm-gallery" aria-labelledby="dm-gallery-title"></section>
      <p class="dm-foot">Nút “Thêm vào giỏ” dùng giá bán ở cửa hàng và giỏ hàng chung; mã hiện “Liên hệ” chưa bán online (chưa có giá hoặc chưa có trong cửa hàng), nhắn Zalo để hỏi. Không ghi giá khuyến mãi trên tem. Giá thị trường chỉ so với các hãng bên ngoài như dacsancaocap; Viza Food là đối tác phân phối độc quyền của Mộc Quả, không phải đối thủ. Mã: ${esc(data.codeScheme)}</p>
    </section>
    <dialog class="dm-lb" id="dm-lb" aria-labelledby="dm-lb-title">
      <div class="dm-lb__head"><div><small id="dm-lb-sub"></small><h2 id="dm-lb-title"></h2></div><span class="dm-lb__count" id="dm-lb-count" aria-live="polite"></span><button type="button" class="dm-lb__x" id="dm-lb-x">Đóng</button></div>
      <div class="dm-lb__stage">
        <div class="dm-lb__track" id="dm-lb-track" tabindex="0" aria-label="Ảnh sản phẩm, vuốt ngang để xem tiếp"></div>
        <button type="button" class="dm-lb__nav dm-lb__nav--prev" id="dm-lb-prev" aria-label="Ảnh trước">‹</button>
        <button type="button" class="dm-lb__nav dm-lb__nav--next" id="dm-lb-next" aria-label="Ảnh sau">›</button>
      </div>
      <p class="dm-lb__cap" id="dm-lb-cap"></p>
      <div class="dm-lb__thumbs" id="dm-lb-thumbs"></div>
    </dialog>
    ${jsonScript('dm-data', { ...data, contact: `https://zalo.me/${shopContact.phones[0]?.tel || ''}` })}
  </main>`;
  return layout({
    title: pageCopy('catalog', PAGE_SEO.catalog).title,
    description: pageCopy('catalog', PAGE_SEO.catalog).description,
    page: 'catalog',
    body,
    scripts: ['/static/js/danh-muc.js'],
    styles: ['/static/css/danh-muc.css'],
  });
}

export function offlinePage() {
  const body = `<main id="main" class="wrap narrow">
    <p class="kicker">Mộc Quả</p>
    <h1>Đang không có mạng</h1>
    <p class="lead lead--left">Giỏ vẫn nằm trên máy. Khi có mạng, mở lại cửa hàng để tính tiền và đặt. Mã chuyển khoản cần mạng.</p>
    <p><a class="btn" href="/">Thử lại</a></p>
  </main>`;
  return layout({
    title: 'Không có mạng | Mộc Quả',
    description: 'Mộc Quả cần mạng để đặt hàng.',
    page: 'offline',
    body,
  });
}

function giftPayload(box, options, wholesaleTiers) {
  return {
    id: box.id,
    sku: box.sku,
    name: box.name,
    listed: box.listed,
    baseFruit: box.baseFruit,
    tiers: ORDER_TIERS.map((tier) => ({ min: tier.min, pct: tier.pct })),
    wholesaleTiers,
    slots: box.slots.map((slot) => ({
      i: slot.i,
      label: slot.label,
      grams: slot.grams,
      kind: slot.kind,
      locked: slot.locked,
      sku: slot.sku,
      name: slot.name,
      img: slot.img,
      w: slot.w,
      price: slot.price,
      packGrams: slot.packGrams,
      retail: slot.retail,
    })),
    options,
  };
}

export function giftIndexPage({ owner = false } = {}) {
  const settings = getSettings();
  const tiers = readWholesaleTiers(settings);
  const addMode = showCopy(settings, 'giftadd', owner);
  const optMode = showCopy(settings, 'giftopt', owner);
  const boxes = listGiftBoxes();
  const cards = boxes.map((box) => `<article class="card">
    <a class="card__img" href="/hop-qua/${esc(box.id)}"><img src="${esc(box.img)}" alt="${esc(box.name)}" width="480" height="600"></a>
    <div class="card__body">
      <h3><a href="/hop-qua/${esc(box.id)}">${esc(box.name)}</a></h3>
      <p class="card__meta">${esc(boxMeta(box))}</p>
      <p class="card__price">${esc(vnd(box.listed))}</p>
      <div class="card__actions">
        <button type="button" class="btn btn--small${addMode === 'preview' ? ' previewline' : ''}" data-add-sku="${esc(box.sku)}">${copyLabel(addMode, 'Thêm set này vào giỏ', 'Cho vào giỏ')}</button>
        <a class="btn btn--small btn--ghost${optMode === 'preview' ? ' previewline' : ''}" href="/hop-qua/${esc(box.id)}">${copyLabel(optMode, 'Đổi vị (tùy chọn)', 'Đổi vị')}</a>
      </div>
    </div>
  </article>`).join('');
  const body = `<main id="main" class="wrap giftbox">
    <header class="pagehead">
      <p class="kicker">Set quà</p>
      <h1>Đổi vị trong hộp</h1>
      ${copyLine(showCopy(settings, 'giftbox', owner), 'Chưa chắc người nhận thích vị nào? Chạm từng ngăn, Shop đổi giúp trong hộp.')}
      <p>Chạm một ngăn để đổi túi cùng loại. Ảnh hộp giữ nguyên. Giá lấy từ danh mục đang bán. ${esc(wholesaleSentence(tiers))}</p>
    </header>
    <div class="grid">${cards}</div>
    <p class="fine">Đơn công ty, in logo hoặc xuất VAT: xem <a href="/chinh-sach.html#khuyen-mai">giá sỉ trong chính sách</a>.</p>
    ${copyLine(showCopy(getSettings(), 'wholesale', owner), 'Mua một hộp biếu, hay cần Shop tính giá sỉ cho cả nhóm? Từ 20 hộp đã có giá sỉ, xem trong <a href="/chinh-sach.html#khuyen-mai">chính sách</a>.')}
  </main>`;
  return layout({
    title: pageCopy('gift', PAGE_SEO.gift).title,
    description: pageCopy('gift', PAGE_SEO.gift).description,
    page: 'gift',
    body,
  });
}

export function giftBuilderPage(id, { owner = false } = {}) {
  const pool = swapPool();
  const box = giftBox(id, pool);
  if (!box) return null;
  const options = chooserOptions(pool, [box]);
  const wholesaleTiers = readWholesaleTiers();
  const view = quoteBox({ unit: box.listed, qty: 1, tiers: ORDER_TIERS, wholesaleTiers });
  const each = Math.round(view.pay / view.qty);
  const resetMode = showCopy(getSettings(), 'giftreset', owner);
  const slots = box.slots.map((slot) => `<li class="gslot" data-slot="${slot.i}">
    <span class="gslot__img">${slot.img ? `<img src="${esc(slot.img)}" alt="${esc(slot.name)}" width="64" height="64">` : ''}</span>
    <span>
      <b>${esc(slot.name)}</b>
      <small>${esc(slot.locked ? `${slot.label} · ${slot.grams}g` : `${slot.w} · ngăn ${slot.grams}g`)}</small>
    </span>
    ${slot.locked
      ? '<span class="gslot__lock">Giữ nguyên</span>'
      : `<button type="button" class="btn btn--small" data-swap="${slot.i}">Đổi vị</button>`}
  </li>`).join('');
  const body = `<main id="main" class="wrap giftbox">
    <nav class="crumbs" aria-label="Đường dẫn"><a href="/hop-qua">Hộp quà</a> <a href="/san-pham/${esc(box.id)}">${esc(box.name)}</a></nav>
    <div class="giftbox__top">
      <div class="pdp__stage"><img src="${esc(box.img)}" alt="${esc(box.name)}" width="900" height="1125"></div>
      <div class="giftbox__buy">
        <p class="kicker">Hộp quà</p>
        <h1>${esc(box.name)}</h1>
        ${copyLine(showCopy(getSettings(), 'giftbox', owner), 'Chưa chắc người nhận thích vị nào? Chạm từng ngăn, Shop đổi giúp trong hộp.')}
        <p class="giftbox__lead">${esc(box.w)}. Ảnh hộp không đổi khi đổi vị.</p>
        <ul class="gslots">${slots}</ul>
        <div class="qtyrow">
          <div class="stepper">
            <button type="button" data-qty-dec aria-label="Giảm số hộp">−</button>
            <input id="gift-qty" type="number" min="1" max="99" value="1" inputmode="numeric" aria-label="Số hộp">
            <button type="button" data-qty-inc aria-label="Tăng số hộp">+</button>
          </div>
          <div class="qchips">
            <button type="button" data-qty="1">1</button>
            ${[...wholesaleTiers].sort((a, b) => a.minQty - b.minQty).map((row) => `<button type="button" data-qty="${row.minQty}">${row.minQty} · sỉ</button>`).join('')}
          </div>
        </div>
        <p class="giftbox__prices" aria-live="polite">
          <span>Đơn giá <b id="gift-unit">${esc(vnd(each))}</b> <s id="gift-was"${view.pct > 0 ? '' : ' hidden'}>${view.pct > 0 ? esc(vnd(view.unit)) : ''}</s></span>
          <span>Thành tiền <b id="gift-line">${esc(vnd(view.pay))}</b></span>
        </p>
        <p class="giftnote" id="gift-note">${esc(view.note)}</p>
        <button class="btn" type="button" id="gift-add">Cho hộp này vào giỏ</button>
        <button class="btn btn--ghost${resetMode === 'preview' ? ' previewline' : ''}" type="button" id="gift-reset">${copyLabel(resetMode, 'Về set gốc', 'Đặt lại')}</button>
        <p class="fine">Đơn công ty, in logo hoặc xuất VAT: xem <a href="/chinh-sach.html#khuyen-mai">giá sỉ trong chính sách</a>.</p>
        ${copyLine(showCopy(getSettings(), 'wholesale', owner), 'Mua một hộp biếu, hay cần Shop tính giá sỉ cho cả nhóm? Từ 20 hộp đã có giá sỉ, xem trong <a href="/chinh-sach.html#khuyen-mai">chính sách</a>.')}
      </div>
    </div>
    <dialog class="chooser" id="gift-chooser" aria-labelledby="gift-chooser-title">
      <form method="dialog" class="chooser__bar"><h2 id="gift-chooser-title">Đổi vị</h2><button value="cancel">Đóng</button></form>
      <input id="gift-q" placeholder="Tìm vị" aria-label="Tìm vị">
      <div id="gift-options" class="chooser__list"></div>
    </dialog>
    ${jsonScript('gift-data', giftPayload(box, options, wholesaleTiers))}
  </main>`;
  return layout({
    title: `${box.name} — đổi vị | Mộc Quả`,
    description: `Đổi vị trong ${box.name}. Giá tính từ danh mục đang bán.`,
    page: 'gift',
    body,
    scripts: ['/static/js/giftbox.js'],
  });
}

export function errorPage(message, status = 404) {
  const body = `<main id="main" class="wrap narrow">
    <h1>${status === 404 ? 'Không thấy trang' : 'Có lỗi'}</h1>
    <p class="lead lead--left">${esc(message)}</p>
    <p><a class="btn" href="/">Về trang chủ</a></p>
  </main>`;
  return layout({
    title: 'Mộc Quả',
    description: message,
    page: 'error',
    body,
  });
}

export { bankConfig };
