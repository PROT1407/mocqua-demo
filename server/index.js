import path from 'node:path';
import { fileURLToPath } from 'node:url';
import express from 'express';
import dotenv from 'dotenv';
import { ROOT } from './paths.js';
import { problem } from './format.js';
import { getShopCatalog, getProductPage, getRawProduct, adminProducts, defaultGallery, normalizeGallery, skuExists, lookupSku, replacementsFor } from './catalog.js';
import { priceItems, ORDER_TIERS } from './promo.js';
import { dealBySku } from './deals.js';

// { mã combo: { sum, save } } cho thẻ combo ở /danh-muc (tiết kiệm = tổng giá lẻ thật − giá combo).
const dealsForClient = (catalog) => Object.fromEntries([...dealBySku(catalog)].map(([sku, d]) => [sku, { sum: d.sum, save: d.save }]));
import { placeOrder, readCustomer } from './orders.js';
import { applyBackup, getOrder, getOverrides, getSettings, isStatus, listAllOrders, listGalleryGroups, listOrders, listProductOverrideRows, listVariantFlagRows, listVariantPriceRows, saveSettings, setGallery, setProductOverride, setVariantFlag, setVariantPrice, STATUSES, updateOrderStatus } from './db.js';
import { BACKUP_VERSION, backupStamp, ordersToCsv, parseBackup } from './backup.js';
import { bankConfig, vietqrFor } from './vietqr.js';
import { adminPasswordIssue, checkPassword, clearLoginFailures, isAdmin, loginBlocked, loginCookie, logoutCookie, passwordConfigured, recordLoginFailure, requireAdmin } from './auth.js';
import { COPY_KEYS, COPY_LABELS, normalizeCopyPreview, readCopyPreview } from './copy-preview.js';
import { readWholesaleTiers, saveWholesaleTiers } from './wholesale.js';
import { createPriceRef, deletePriceRef, importPriceRefs, listPriceRefs, parseCsv, priceRefsToCsv, updatePriceRef } from './pricerefs.js';
import { catalogData, catalogWithPrices, importCatalogPrices, listCatalogPrices, setCatalogPrice } from './danhmuc.js';
import { catalogBuyMap, catalogCodeForShopSku, withShopLinks } from './dm-buy.js';
import { COMBO_SLOTS_BY_SKU } from './deals.js';
import { adminSameOrigin, securityHeaders } from './guard.js';
import { aiHealthUrl } from './warmup.js';
import { adminPage, cartPage, checkoutPage, errorPage, homePage, offlinePage, orderPage, productPage, shopPage, trackPage, comparePage, catalogPage, comboPage, giftIndexPage, giftBuilderPage } from './pages.js';
import { catalogStorageStatus, checkCatalogStorage, durableConfig, hydrateEdits, persistEdits, storageLogLine } from './durable.js';
import { decodeImage, readMedia, removeMedia, saveUpload } from './media.js';
import { indexingEnabled, robotsTxt, shopSitemap } from './seo.js';
import { applyContentToCatalog, getProductCopy, getSiteCopy, listContentVersions, previewing, publicContent, restoreContentVersion, saveProductCopy, saveSiteCopy } from './content.js';
import { notifyNewOrder } from './telegram.js';
import { notifySheets, sendTestNotifications } from './sheets.js';
import { mountLanding } from './landing-routes.js';
import { appendLandingSitemap, noteWithLanding, publicLandingMap, recordLandingSale } from './landing.js';
import {
  findOccurrence, holidayPreviewId, normalizeHolidayPatch, publicHoliday, readHolidaySettings, runHolidayContext,
  upcomingOccurrences, vnDay,
} from './holiday.js';

dotenv.config({ path: path.join(ROOT, '.env') });

const LEGACY = [
  'cau-chuyen.html',
  'chinh-sach.html',
  'lien-he.html',
  'hop-qua.html',
  'goc-am-thuc.html',
  'bai-viet.html',
  '404.html',
  'yeu-thich.html',
  'tai-khoan.html',
  'favicon.svg',
  'CREDITS.md',
];

function limiter(max, windowMs) {
  const hits = new Map();
  return (req, res, next) => {
    const now = Date.now();
    const ip = req.ip || 'local';
    const recent = (hits.get(ip) || []).filter((t) => now - t < windowMs);
    if (recent.length >= max) {
      res.status(429).json({ error: 'Bạn thao tác hơi nhanh. Đợi một lát rồi thử lại.' });
      return;
    }
    recent.push(now);
    hits.set(ip, recent);
    next();
  };
}

const wrap = (fn) => (req, res, next) => Promise.resolve(fn(req, res, next)).catch(next);

function html(res, status, body) {
  if (res.locals.holidayPreview && typeof body === 'string' && body.includes('</body>')) {
    const occ = findOccurrence(res.locals.holidayPreview);
    const bar = '<div class="holiday-preview" style="position:sticky;top:0;z-index:9999;background:#fff4d6;color:#5a3b00;padding:8px 14px;font:14px/1.4 system-ui,sans-serif;text-align:center;border-bottom:1px solid #e6c98a">'
      + 'Xem thử giá ' + String(occ?.name || 'dịp lễ').replace(/[<>&"]/g, '') + ' — chỉ mình anh thấy, khách chưa thấy. '
      + '<a href="?xem=le-tat" style="color:inherit;text-decoration:underline">Thoát xem thử</a> · <a href="/admin#holiday-promo" style="color:inherit;text-decoration:underline">Về admin</a></div>';
    body = body.replace(/<body([^>]*)>/, (m) => m + bar);
  }
  res.status(status).set('Cache-Control', 'no-store').set('Vary', 'Cookie').type('html').send(body);
}

function intField(value, { min, max, label }) {
  const n = Number(value);
  if (!Number.isInteger(n) || n < min || n > max) {
    throw problem(400, `${label} chưa đúng.`);
  }
  return n;
}

function buildBackup() {
  return {
    version: BACKUP_VERSION,
    shop: 'Mộc Quả',
    exportedAt: new Date().toISOString(),
    note: 'Bản sao đơn Mộc Quả. Nhập lại ở /admin. Thêm đơn còn thiếu thì giữ đơn đang có. Thay toàn bộ thì xoá đơn hiện tại rồi ghi file này.',
    orders: listAllOrders(),
    settings: getSettings(),
    variantPrices: listVariantPriceRows(),
    productOverrides: listProductOverrideRows(),
    variantFlags: listVariantFlagRows(),
    galleries: listGalleryGroups(),
  };
}

function todayICT() {
  return new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Ho_Chi_Minh' }).format(new Date());
}

function mirrorSku(sku, { price = null, clearPrice = false, flag = null } = {}) {
  const code = catalogCodeForShopSku(sku);
  if (code) {
    if (clearPrice) setCatalogPrice(code, { price: null, source: '', checkedAt: '' });
    else if (price != null) setCatalogPrice(code, { price, source: 'admin', checkedAt: todayICT() });
  }
  if (flag && code && code !== sku) setVariantFlag(code, flag);
}

function sendBackup(res, body, filename, type) {
  res.set('Cache-Control', 'no-store');
  res.set('Content-Disposition', `attachment; filename="${filename}"`);
  res.type(type);
  res.send(body);
}

function baseGallery(product, sku) {
  const overrides = getOverrides();
  if (!sku) {
    const shared = overrides.galleries.get(product.id) || [];
    return shared.length ? shared : defaultGallery(product);
  }
  const own = overrides.variantGalleries.get(product.id)?.get(sku) || [];
  if (own.length) return own;
  const shared = overrides.galleries.get(product.id) || [];
  if (shared.length) return shared;
  return defaultGallery(product, sku);
}

function gallerySkus(product, input) {
  if (!Array.isArray(input) || !input.length) return [''];
  const known = new Set((product.variants || []).map((variant) => variant.sku).filter(Boolean));
  const skus = [];
  for (const value of input) {
    const sku = String(value || '');
    if (!known.has(sku)) throw problem(400, 'Không thấy mẫu này.');
    if (!skus.includes(sku)) skus.push(sku);
  }
  return skus;
}

export function createApp() {
  const app = express();
  app.disable('x-powered-by');
  app.set('trust proxy', 1);
  const parseJson = express.json({ limit: '200kb' });
  const parseBackupBody = express.json({ limit: '8mb' });
  const parsePhoto = express.json({ limit: '6mb' });
  const catalogReady = hydrateEdits();
  app.use((req, res, next) => {
    if (req.path === '/healthz' || req.path === '/api/health') return next();
    catalogReady.then(() => next(), () => next());
  });
  app.use((req, res, next) => {
    if (req.method === 'POST' && (req.path === '/api/admin/backup' || req.path === '/api/admin/price-refs/import' || req.path === '/api/admin/catalog-prices/import' || /^\/api\/admin\/products\/[^/]+\/photos$/.test(req.path))) return next();
    return parseJson(req, res, next);
  });
  // Khuyến mãi dịp lễ: trang quản trị và /api/danh-muc khi chủ shop mở (tab Danh mục trong admin) luôn thấy giá cửa hàng/giá gốc.
  // Chủ shop xem thử giá dịp lễ bằng ?xem=le-<mã dịp> (giữ bằng cookie tới khi mở ?xem=le-tat). Khách không xem thử được.
  app.use((req, res, next) => {
    const p = req.path;
    const owner = isAdmin(req);
    const adminArea = p === '/admin' || p.startsWith('/admin/') || p.startsWith('/api/admin/');
    if (adminArea || (p === '/api/danh-muc' && owner)) return runHolidayContext({ skip: true }, next);
    if (!owner) return next();
    const xem = String(req.query.xem || '');
    const secure = req.secure ? '; Secure' : '';
    if (xem === 'le-tat') {
      res.append('Set-Cookie', 'mq_le_xem=; HttpOnly; SameSite=Lax; Path=/; Max-Age=0' + secure);
      return runHolidayContext({}, next);
    }
    let previewId = '';
    if (xem === 'le' || xem.startsWith('le-')) {
      const wanted = xem === 'le' ? (upcomingOccurrences()[0]?.id || '') : xem.slice(3);
      if (findOccurrence(wanted)) {
        previewId = wanted;
        res.append('Set-Cookie', 'mq_le_xem=' + previewId + '; HttpOnly; SameSite=Lax; Path=/; Max-Age=7200' + secure);
      }
    } else {
      const raw = String(req.headers.cookie || '').split(/;\s*/).find((c) => c.startsWith('mq_le_xem='));
      const saved = raw ? raw.slice('mq_le_xem='.length) : '';
      if (findOccurrence(saved)) previewId = saved;
    }
    if (previewId) res.locals.holidayPreview = previewId;
    return runHolidayContext(previewId ? { previewId } : {}, next);
  });
  app.use(securityHeaders);
  app.use(adminSameOrigin);
  app.use((req, res, next) => {
    if (!indexingEnabled()) res.set('X-Robots-Tag', 'noindex, nofollow');
    next();
  });

  app.get('/manifest.webmanifest', (req, res) => {
    res.set('Cache-Control', 'no-cache');
    res.type('application/manifest+json');
    res.sendFile(path.join(ROOT, 'web', 'manifest.webmanifest'));
  });
  app.get('/sw.js', (req, res) => {
    res.set('Cache-Control', 'no-cache');
    res.type('application/javascript; charset=utf-8');
    res.sendFile(path.join(ROOT, 'web', 'sw.js'));
  });
  app.use('/icons', express.static(path.join(ROOT, 'web', 'icons'), { index: false, maxAge: '7d' }));

  app.get('/robots.txt', (req, res) => {
    res.set('Cache-Control', 'public, max-age=3600');
    res.type('text/plain').send(robotsTxt());
  });
  app.get('/sitemap.xml', (req, res) => {
    const updated = catalogData()?.updated;
    res.set('Cache-Control', 'public, max-age=3600');
    res.type('application/xml').send(appendLandingSitemap(shopSitemap(getShopCatalog(), updated)));
  });

  app.get('/healthz', (req, res) => {
    res.set('Cache-Control', 'no-store');
    res.status(200).json({ ok: true });
  });

  app.get('/api/health', (req, res) => {
    res.json({ ok: true, bankReady: bankConfig().ready });
  });

  app.post('/api/quote', wrap((req, res) => {
    try {
      const priced = priceItems(req.body?.items, { allowEmpty: true, extras: true });
      res.json(priced);
    } catch (err) {
      if (err.expose && /hết hàng/.test(err.message)) {
        const items = Array.isArray(req.body?.items) ? req.body.items : [];
        const sku = items.map((item) => item?.sku).find((code) => {
          const hit = lookupSku(code);
          return hit && (hit.product.oos || hit.variant?.oos);
        });
        err.alts = replacementsFor(sku);
      }
      throw err;
    }
  }));

  app.post('/api/orders', limiter(30, 60 * 60 * 1000), wrap((req, res) => {
    const catalog = getShopCatalog();
    const customer = noteWithLanding(req, readCustomer(req.body, catalog.provinces));
    const order = placeOrder({
      items: req.body?.items,
      customer,
      pay: req.body?.pay,
    });
    recordLandingSale(customer.landingSlug, order.summary.total);
    notifyNewOrder(order);
    notifySheets(order);
    const qr = vietqrFor(order.summary.total, order.code);
    res.status(201).json({
      code: order.code,
      url: '/don/' + order.code,
      total: order.summary.total,
      pay: order.payMethod,
      vietqr: qr,
    });
  }));

  app.get('/api/orders/:code', wrap((req, res) => {
    const code = String(req.params.code || '').toUpperCase();
    const order = getOrder(code);
    if (!order) throw problem(404, 'Không thấy đơn này.');
    res.json({
      code: order.code,
      status: order.status,
      payMethod: order.payMethod,
      summary: order.summary,
      createdAt: order.createdAt,
    });
  }));

  app.post('/api/admin/login', (req, res) => {
    if (!passwordConfigured()) {
      res.status(503).json({ error: 'Chưa đặt ADMIN_PASSWORD trên máy chủ.' });
      return;
    }
    if (loginBlocked(req)) {
      res.status(429).json({ error: 'Nhập sai quá nhiều lần. Đợi khoảng 15 phút rồi thử lại.' });
      return;
    }
    if (!checkPassword(req.body?.password || '')) {
      recordLoginFailure(req);
      res.status(401).json({ error: 'Mật khẩu chưa đúng.' });
      return;
    }
    clearLoginFailures(req);
    res.set('Set-Cookie', loginCookie(req)).json({ ok: true });
  });

  app.post('/api/admin/logout', (req, res) => {
    res.set('Set-Cookie', logoutCookie(req)).json({ ok: true });
  });

  app.get('/api/admin/me', (req, res) => {
    if (!isAdmin(req)) {
      res.status(401).json({ error: 'Bạn cần đăng nhập.' });
      return;
    }
    const bank = bankConfig();
    res.json({
      ok: true,
      bankReady: bank.ready,
      bankName: bank.bankName || '',
      durable: durableConfig().enabled,
      storage: catalogStorageStatus(),
    });
  });

  app.post('/api/admin/catalog-store/check', requireAdmin, wrap(async (_req, res) => {
    const storage = await checkCatalogStorage();
    res.json({ ok: true, storage });
  }));

  app.post('/api/admin/telegram-test', requireAdmin, wrap(async (_req, res) => {
    res.json(await sendTestNotifications());
  }));

  app.get('/api/admin/orders', requireAdmin, (req, res) => {
    res.json({ statuses: STATUSES, orders: listOrders() });
  });

  app.get('/api/admin/backup.json', requireAdmin, (req, res) => {
    const body = JSON.stringify(buildBackup(), null, 2);
    sendBackup(res, body, `mocqua-backup-${backupStamp()}.json`, 'application/json; charset=utf-8');
  });

  app.get('/api/admin/backup.csv', requireAdmin, (req, res) => {
    sendBackup(res, ordersToCsv(listAllOrders()), `mocqua-orders-${backupStamp()}.csv`, 'text/csv; charset=utf-8');
  });

  app.post('/api/admin/backup', requireAdmin, parseBackupBody, wrap((req, res) => {
    const mode = String(req.query.mode || '');
    if (mode !== 'merge' && mode !== 'replace') {
      throw problem(400, 'Chọn thêm đơn còn thiếu, hoặc thay toàn bộ đơn.');
    }
    if (mode === 'replace' && req.query.confirm !== 'THAY-HET') {
      throw problem(400, 'Muốn thay toàn bộ đơn thì cần xác nhận. Tick ô xác nhận trên trang quản trị rồi nhập lại.');
    }
    const restoreShop = req.query.restoreShop === '1' || req.query.restoreShop === 'true';
    const data = parseBackup(req.body, { restoreShop });
    const result = applyBackup(data, { mode, restoreShop });
    res.json({ ok: true, mode, ...result });
  }));

  // Bảng so sánh giá: Thương hiệu → Nhãn → Khối lượng
  const refId = (req) => intField(req.params.id, { min: 1, max: 1e9, label: 'Mã dòng' });
  app.get('/api/price-refs', (req, res) => {
    res.set('Cache-Control', 'no-store');
    res.json({ rows: listPriceRefs() });
  });
  app.get('/api/admin/price-refs', requireAdmin, (req, res) => {
    res.json({ rows: listPriceRefs() });
  });
  app.get('/api/admin/price-refs.json', requireAdmin, (req, res) => {
    const body = JSON.stringify({ kind: 'mocqua-price-refs', version: 1, exportedAt: new Date().toISOString(), rows: listPriceRefs() }, null, 2);
    sendBackup(res, body, `mocqua-so-sanh-gia-${backupStamp()}.json`, 'application/json; charset=utf-8');
  });
  app.get('/api/admin/price-refs.csv', requireAdmin, (req, res) => {
    sendBackup(res, priceRefsToCsv(listPriceRefs()), `mocqua-so-sanh-gia-${backupStamp()}.csv`, 'text/csv; charset=utf-8');
  });
  app.post('/api/admin/price-refs/import', requireAdmin, parseBackupBody, wrap((req, res) => {
    const mode = String(req.query.mode || '');
    if (mode !== 'merge' && mode !== 'replace') throw problem(400, 'Chọn gộp vào bảng, hoặc thay toàn bộ bảng.');
    if (mode === 'replace' && req.query.confirm !== 'THAY-HET') {
      throw problem(400, 'Muốn thay toàn bộ bảng thì cần tick ô xác nhận.');
    }
    const body = req.body || {};
    const rows = typeof body.csv === 'string' ? parseCsv(body.csv) : (Array.isArray(body) ? body : body.rows);
    const result = importPriceRefs(rows, mode);
    res.json({ ok: true, mode, ...result });
  }));
  app.post('/api/admin/price-refs', requireAdmin, wrap((req, res) => {
    res.status(201).json({ row: createPriceRef(req.body) });
  }));
  app.put('/api/admin/price-refs/:id', requireAdmin, wrap((req, res) => {
    res.json({ row: updatePriceRef(refId(req), req.body) });
  }));
  app.patch('/api/admin/price-refs/:id', requireAdmin, wrap((req, res) => {
    res.json({ row: updatePriceRef(refId(req), req.body) });
  }));
  app.delete('/api/admin/price-refs/:id', requireAdmin, wrap((req, res) => {
    deletePriceRef(refId(req));
    res.json({ ok: true });
  }));
  app.get(['/so-sanh', '/so-sanh.html'], (req, res) => {
    html(res, 200, comparePage(listPriceRefs()));
  });

  function catalogLandings() {
    try { return { landings: publicLandingMap() }; } catch { return {}; }
  }

  // Thành phần combo (mã túi lẻ trong danh mục) để bot tính mức tiết kiệm so với mua từng túi.
  function catalogCombos() {
    try {
      const out = [];
      for (const product of getShopCatalog().products) {
        for (const variant of product.variants || []) {
          let slots = COMBO_SLOTS_BY_SKU[variant.sku] || null;
          if (!slots && variant.sku === product.defaultSku && product.comboOf?.length) slots = product.comboOf.map((sku) => [sku]);
          if (!slots) continue;
          const parts = slots.map((refs) => catalogCodeForShopSku(refs[0])).filter(Boolean);
          const sku = catalogCodeForShopSku(variant.sku);
          if (sku && parts.length === slots.length) out.push({ sku, parts });
        }
      }
      return { combos: out, orderTiers: ORDER_TIERS.map((t) => ({ min: t.min, pct: t.pct })) };
    } catch {
      return {};
    }
  }

  // Danh mục tra cứu. Không gắn limiter của đơn hàng: ai-server gọi GET này.
  // Cache ngắn để Cloudflare trước onrender.com giữ bản vừa tải, đỡ trả 429 cho máy cùng cụm.
  app.get('/api/danh-muc', (req, res) => {
    const settings = getSettings();
    res.set('Cache-Control', 'public, max-age=120');
    const copy = getSiteCopy();
    res.json({
      ...applyContentToCatalog(withShopLinks(catalogWithPrices())),
      shipping: { shipFee: settings.shipFee, freeShip: settings.freeShip },
      ...catalogLandings(),
      ...catalogCombos(),
      promo: { text: copy.promoText || '', endsAt: copy.promoEnds || '', banner: copy.banner || '' },
      holiday: publicHoliday(),
    });
  });
  app.get('/api/admin/catalog-prices.json', requireAdmin, (req, res) => {
    const body = JSON.stringify({ kind: 'mocqua-catalog-prices', version: 1, exportedAt: new Date().toISOString(), rows: listCatalogPrices() }, null, 2);
    sendBackup(res, body, `mocqua-gia-danh-muc-${backupStamp()}.json`, 'application/json; charset=utf-8');
  });
  app.post('/api/admin/catalog-prices/import', requireAdmin, parseBackupBody, wrap((req, res) => {
    const body = req.body || {};
    res.json({ ok: true, ...importCatalogPrices(Array.isArray(body) ? body : body.rows) });
  }));
  app.put('/api/admin/catalog-prices/:code', requireAdmin, wrap((req, res) => {
    res.json({ row: setCatalogPrice(req.params.code, req.body) });
  }));
  app.get(['/danh-muc', '/danh-muc.html'], (req, res) => {
    const data = catalogWithPrices();
    html(res, 200, catalogPage({ ...data, buy: catalogBuyMap(data), deals: dealsForClient(getShopCatalog()) }));
  });

  app.patch('/api/admin/orders/:code', requireAdmin, wrap((req, res) => {
    const code = String(req.params.code || '').toUpperCase();
    const status = String(req.body?.status || '');
    if (!isStatus(status)) throw problem(400, 'Trạng thái không có trong danh sách.');
    const order = updateOrderStatus(code, status);
    if (!order) throw problem(404, 'Không thấy đơn này.');
    res.json({ order });
  }));

  app.get('/api/noi-dung', (req, res) => {
    res.set('Cache-Control', 'public, max-age=120');
    res.json(publicContent());
  });
  app.get('/api/admin/content', requireAdmin, (req, res) => {
    res.json({
      site: publicContent().site,
      versions: listContentVersions(),
      products: adminProducts().map((product) => ({
        id: product.id,
        name: product.catalogName || product.name,
        pitch: product.catalogPitch || product.pitch || '',
        badge: product.catalogBadge || '',
        featured: product.catalogFeatured,
        mixed: !!product.mixed,
        copy: getProductCopy(product.id) || { name: '', pitch: '', description: '', seoTitle: '', seoDescription: '', badge: null, featured: null },
      })),
    });
  });
  app.put('/api/admin/content/site', requireAdmin, wrap(async (req, res) => {
    const site = saveSiteCopy(req.body || {});
    res.json({ ok: true, site, versions: listContentVersions(), ...(await persistEdits()) });
  }));
  app.put('/api/admin/content/products/:id', requireAdmin, wrap(async (req, res) => {
    const id = String(req.params.id || '');
    if (!getRawProduct(id) || getRawProduct(id).soon) throw problem(404, 'Không thấy sản phẩm.');
    const copy = saveProductCopy(id, req.body || {});
    res.json({ ok: true, copy, versions: listContentVersions(), ...(await persistEdits()) });
  }));
  app.post('/api/admin/content/restore', requireAdmin, wrap(async (req, res) => {
    const site = restoreContentVersion(req.body?.index);
    res.json({ ok: true, site, versions: listContentVersions(), ...(await persistEdits()) });
  }));
  app.post('/api/admin/content/preview', requireAdmin, wrap((req, res) => {
    const html = previewing(req.body || {}, () => homePage(getShopCatalog()));
    res.json({ html });
  }));

  app.get('/api/admin/products', requireAdmin, (req, res) => {
    res.json({ products: adminProducts() });
  });

  app.patch('/api/admin/variants/:sku', requireAdmin, wrap(async (req, res) => {
    const sku = String(req.params.sku || '');
    if (!skuExists(sku)) throw problem(404, 'Không thấy mã này trong danh mục.');
    const body = req.body || {};
    let price = null;
    let clearPrice = false;
    if (Object.prototype.hasOwnProperty.call(body, 'price')) {
      if (body.price == null || body.price === '') {
        setVariantPrice(sku, null);
        clearPrice = true;
      } else {
        price = intField(body.price, { min: 1000, max: 100000000, label: 'Giá' });
        setVariantPrice(sku, price);
      }
    }
    let flag = null;
    if (Object.prototype.hasOwnProperty.call(body, 'oos') || Object.prototype.hasOwnProperty.call(body, 'compareAt')) {
      flag = {};
      if (Object.prototype.hasOwnProperty.call(body, 'oos')) flag.oos = body.oos == null ? null : !!body.oos;
      if (Object.prototype.hasOwnProperty.call(body, 'compareAt')) {
        flag.compareAt = body.compareAt == null || body.compareAt === ''
          ? null
          : intField(body.compareAt, { min: 1000, max: 100000000, label: 'Giá gốc' });
      }
      setVariantFlag(sku, flag);
    }
    mirrorSku(sku, { price, clearPrice, flag });
    res.json({ ok: true, ...(await persistEdits()) });
  }));

  app.patch('/api/admin/products/:id', requireAdmin, wrap(async (req, res) => {
    const id = String(req.params.id || '');
    const known = adminProducts().some((p) => p.id === id);
    if (!known) throw problem(404, 'Không thấy sản phẩm.');
    const patch = {};
    if (req.body?.hidden != null) patch.hidden = !!req.body.hidden;
    if (req.body?.short != null) {
      const short = String(req.body.short).trim().slice(0, 280);
      patch.short = short || null;
    }
    setProductOverride(id, patch);
    res.json({ ok: true, ...(await persistEdits()) });
  }));

  app.post('/api/admin/products/:id/photos', requireAdmin, parsePhoto, wrap(async (req, res) => {
    const id = String(req.params.id || '');
    const product = getRawProduct(id);
    if (!product || product.soon) throw problem(404, 'Không thấy sản phẩm.');
    const decoded = decodeImage(req.body?.data);
    const saved = saveUpload(id, decoded);
    const replace = String(req.body?.replace || '');
    const skus = gallerySkus(product, req.body?.skus);
    const uploaded = { file: `upload:${saved.name}`, label: 'Ảnh mới', alt: product.name, hero: false };
    const plans = skus.map((sku) => {
      const base = baseGallery(product, sku).map((item) => ({ ...item }));
      if (replace) {
        const index = base.findIndex((item) => item.file === replace);
        if (index < 0) {
          removeMedia(saved.name);
          throw problem(400, 'Không thấy ảnh cần đổi.');
        }
        base[index] = { ...uploaded, label: base[index].label, alt: base[index].alt, hero: !!base[index].hero };
      } else {
        base.push({ ...uploaded, hero: false });
        if (!base.some((item) => item.hero)) base[0].hero = true;
      }
      return { sku, base };
    });
    const removed = [];
    for (const plan of plans) removed.push(...setGallery(id, plan.base, plan.sku));
    for (const name of removed) removeMedia(name);
    res.json({ ok: true, file: uploaded.file, ...(await persistEdits({ uploads: [saved], removals: removed })) });
  }));

  app.put('/api/admin/products/:id/gallery', requireAdmin, wrap(async (req, res) => {
    const id = String(req.params.id || '');
    const product = getRawProduct(id);
    if (!product || product.soon) throw problem(404, 'Không thấy sản phẩm.');
    const items = normalizeGallery(product, req.body?.items);
    const skus = gallerySkus(product, req.body?.skus);
    const removed = [];
    if (!items.length && skus.some(Boolean)) {
      const shared = getOverrides().galleries.get(id) || [];
      if (shared.length) {
        const keep = (product.variants || []).map((variant) => variant.sku).filter((sku) => sku && !skus.includes(sku));
        for (const sku of keep) {
          if (!getOverrides().variantGalleries.get(id)?.get(sku)?.length) setGallery(id, shared, sku);
        }
        removed.push(...setGallery(id, [], ''));
      }
    }
    for (const sku of skus) removed.push(...setGallery(id, items, sku));
    for (const name of removed) removeMedia(name);
    res.json({ ok: true, ...(await persistEdits({ removals: removed })) });
  }));

  app.get('/api/admin/settings', requireAdmin, (req, res) => {
    res.json({ settings: getSettings() });
  });

  app.put('/api/admin/settings', requireAdmin, wrap((req, res) => {
    const body = req.body || {};
    // Quà tặng đã bỏ (31/10/2026): các trường gift* chỉ giữ để tương thích file sao lưu cũ; thiếu thì giữ giá trị đang lưu.
    const cur = getSettings();
    const pick = (key) => (body[key] === undefined || body[key] === '' ? cur[key] : body[key]);
    const next = {
      giftMin: intField(pick('giftMin'), { min: 0, max: 100000000, label: 'Mức cũ (không dùng)' }),
      giftPair: intField(pick('giftPair'), { min: 1, max: 20, label: 'Mức cũ (không dùng)' }),
      giftMinG: intField(pick('giftMinG'), { min: 1, max: 5000, label: 'Mức cũ (không dùng)' }),
      giftMax: intField(pick('giftMax'), { min: 0, max: 10, label: 'Mức cũ (không dùng)' }),
      freeShip: intField(body.freeShip, { min: 0, max: 100000000, label: 'Mức miễn phí giao' }),
      shipFee: intField(body.shipFee, { min: 0, max: 500000, label: 'Phí giao' }),
      giftSku: String(pick('giftSku') || '').trim(),
      giftProductId: String(pick('giftProductId') || '').trim(),
      codEnabled: !!body.codEnabled,
    };
    if (!skuExists(next.giftSku)) next.giftSku = cur.giftSku;
    res.json({ settings: saveSettings(next) });
  }));

  app.get('/api/admin/copy-preview', requireAdmin, (req, res) => {
    res.json({ copyPreview: readCopyPreview(), labels: COPY_LABELS });
  });

  app.patch('/api/admin/copy-preview', requireAdmin, wrap(async (req, res) => {
    const next = { ...readCopyPreview() };
    const body = req.body || {};
    for (const key of COPY_KEYS) {
      if (Object.prototype.hasOwnProperty.call(body, key)) next[key] = body[key] === true;
    }
    saveSettings({ copyPreview: normalizeCopyPreview(next) });
    res.json({ copyPreview: readCopyPreview(), ...(await persistEdits()) });
  }));

  app.get('/api/admin/fb-autopost', requireAdmin, (_req, res) => {
    res.json({ enabled: getSettings().fbAutoPost === true });
  });

  app.patch('/api/admin/fb-autopost', requireAdmin, wrap(async (req, res) => {
    saveSettings({ fbAutoPost: req.body?.enabled === true });
    res.json({ enabled: getSettings().fbAutoPost === true, ...(await persistEdits()) });
  }));

  app.get('/api/admin/ai-warmup', requireAdmin, (_req, res) => {
    res.json({ enabled: getSettings().aiWarmup === true, url: aiHealthUrl() });
  });

  app.patch('/api/admin/ai-warmup', requireAdmin, wrap(async (req, res) => {
    if (typeof req.body?.enabled !== 'boolean') {
      res.status(400).json({ error: 'Trạng thái công tắc không hợp lệ.' });
      return;
    }
    saveSettings({ aiWarmup: req.body.enabled });
    res.json({ enabled: getSettings().aiWarmup === true, ...(await persistEdits()) });
  }));

  // Khuyến mãi dịp lễ: danh sách dịp sắp tới + sản phẩm để chọn phạm vi.
  function holidayAdminView() {
    const products = runHolidayContext({ skip: true }, () => adminProducts())
      .filter((p) => !p.hidden)
      .map((p) => ({ id: p.id, name: p.name, brandName: p.brandName || '', viza: p.maker === 'viza' }))
      .sort((a, b) => Number(b.viza) - Number(a.viza) || a.name.localeCompare(b.name, 'vi'));
    const live = publicHoliday();
    return {
      today: vnDay(),
      live: live ? live.id : null,
      occasions: upcomingOccurrences().map((c) => ({
        id: c.id, name: c.name, label: c.label, mainDay: c.mainDay, firstDay: c.firstDay, lastDay: c.lastDay,
        enabled: c.enabled, pct: c.pct, start: c.start, end: c.end, scope: c.scope, products: c.products,
        defaultStart: c.defaultStart, defaultEnd: c.defaultEnd, defaultPct: c.defaultPct,
        active: !!live && live.id === c.id,
      })),
      products,
    };
  }
  app.get('/api/admin/holiday-promo', requireAdmin, (_req, res) => {
    res.json(holidayAdminView());
  });
  app.patch('/api/admin/holiday-promo/:id', requireAdmin, wrap(async (req, res) => {
    const id = String(req.params.id || '');
    const body = req.body && typeof req.body === 'object' ? req.body : {};
    const next = normalizeHolidayPatch(id, body);
    const occ = findOccurrence(id);
    const cfg = next[id];
    const end = cfg.end || occ.defaultEnd;
    if (body.enabled === true && end < vnDay()) {
      res.status(400).json({ error: 'Dịp này đã kết thúc, không bật được.' });
      return;
    }
    if (cfg.scope === 'custom' && body.products != null) {
      const known = new Set(adminProducts().map((p) => p.id));
      next[id] = { ...cfg, products: cfg.products.filter((pid) => known.has(pid)) };
    }
    saveSettings({ holidayPromo: next });
    res.json({ ...holidayAdminView(), ...(await persistEdits()) });
  }));

  app.get('/api/admin/wholesale-tiers', requireAdmin, (_req, res) => {
    res.json({ tiers: readWholesaleTiers() });
  });

  app.put('/api/admin/wholesale-tiers', requireAdmin, wrap(async (req, res) => {
    const tiers = saveWholesaleTiers(req.body?.tiers);
    res.json({ tiers, ...(await persistEdits()) });
  }));

  app.get('/', (req, res) => {
    html(res, 200, homePage(getShopCatalog()));
  });
  app.get(['/cua-hang', '/cua-hang.html'], (req, res) => {
    html(res, 200, shopPage(getShopCatalog(), req.query));
  });
  app.get('/hop-qua', (req, res) => {
    html(res, 200, giftIndexPage({ owner: isAdmin(req) }));
  });
  app.get('/hop-qua/:id', (req, res) => {
    const page = giftBuilderPage(String(req.params.id || ''), { owner: isAdmin(req) });
    if (!page) {
      html(res, 404, errorPage('Hộp này không đổi vị được.'));
      return;
    }
    html(res, 200, page);
  });
  app.get('/combo', (req, res) => {
    html(res, 200, comboPage(getShopCatalog()));
  });
  app.get('/san-pham.html', (req, res) => {
    const id = String(req.query.id || '');
    if (!/^[a-z0-9-]+$/.test(id)) {
      res.redirect(302, '/cua-hang');
      return;
    }
    const sku = req.query.sku ? '?sku=' + encodeURIComponent(String(req.query.sku)) : '';
    res.redirect(301, '/san-pham/' + id + sku);
  });
  app.get('/san-pham/:id', (req, res) => {
    const id = String(req.params.id || '');
    if (!/^[a-z0-9-]+$/.test(id)) {
      html(res, 404, errorPage('Không thấy sản phẩm này.'));
      return;
    }
    const found = getProductPage(id);
    if (found.redirect && found.redirect !== id) {
      const sku = req.query.sku ? '?sku=' + encodeURIComponent(String(req.query.sku)) : '';
      res.redirect(301, '/san-pham/' + found.redirect + sku);
      return;
    }
    if (!found.product) {
      html(res, 404, errorPage('Không thấy sản phẩm này.'));
      return;
    }
    html(res, 200, productPage(found.product, getShopCatalog(), { owner: isAdmin(req) }));
  });
  app.get(['/gio-hang', '/gio-hang.html'], (req, res) => {
    html(res, 200, cartPage({ owner: isAdmin(req) }));
  });
  app.get(['/thanh-toan', '/thanh-toan.html'], (req, res) => {
    html(res, 200, checkoutPage(getShopCatalog(), { owner: isAdmin(req) }));
  });
  app.get('/don/:code', (req, res) => {
    const code = String(req.params.code || '').toUpperCase();
    const order = getOrder(code);
    if (!order) {
      html(res, 404, errorPage('Không thấy đơn này. Kiểm tra lại mã đơn.'));
      return;
    }
    html(res, 200, orderPage(order, vietqrFor(order.summary.total, order.code), { owner: isAdmin(req) }));
  });
  app.get('/tra-cuu', (req, res) => {
    const code = String(req.query.code || '').trim().toUpperCase();
    if (!code) {
      html(res, 200, trackPage());
      return;
    }
    if (!/^MQ\d{6}-[A-Z0-9]{6}$/.test(code) || !getOrder(code)) {
      html(res, 404, trackPage('Không thấy đơn này. Kiểm tra lại mã.'));
      return;
    }
    res.redirect(302, '/don/' + code);
  });
  app.get('/media/:name', (req, res) => {
    const file = readMedia(String(req.params.name || ''));
    if (!file) {
      res.status(404).end();
      return;
    }
    res.set('Cache-Control', 'public, max-age=86400');
    res.type(file.mime).send(file.bytes);
  });

  app.get('/admin', (req, res) => {
    html(res, 200, adminPage());
  });
  app.get('/offline', (req, res) => {
    html(res, 200, offlinePage());
  });
  app.get('/index.html', (req, res) => res.redirect(302, '/'));

  app.use('/static', express.static(path.join(ROOT, 'web'), { index: false }));
  app.use('/assets', express.static(path.join(ROOT, 'assets'), { index: false, maxAge: '7d' }));
  app.use('/css', express.static(path.join(ROOT, 'css'), { index: false }));
  app.use('/js', express.static(path.join(ROOT, 'js'), { index: false }));

  for (const file of LEGACY) {
    app.get('/' + file, (req, res) => {
      res.sendFile(path.join(ROOT, file));
    });
  }

  mountLanding(app, { html, isAdmin, requireAdmin, wrap });

  app.use((req, res) => {
    if (req.path.startsWith('/api/')) {
      res.status(404).json({ error: 'Không thấy đường dẫn này.' });
      return;
    }
    html(res, 404, errorPage('Không thấy trang này.'));
  });

  app.use((err, req, res, next) => {
    const status = err.status || 500;
    if (status >= 500) console.error(err);
    let message = err.expose ? err.message : 'Có lỗi trên máy chủ. Bạn thử lại giúp.';
    if (status === 413) message = 'Dữ liệu gửi lên quá lớn.';
    if (err.type === 'entity.parse.failed') message = 'Không đọc được JSON. Dùng file Xuất tất cả (JSON) để nhập lại.';
    if (req.path.startsWith('/api/') || req.headers.accept?.includes('application/json')) {
      res.status(status).json({ error: message, ...(Array.isArray(err.alts) ? { alts: err.alts } : {}) });
      return;
    }
    html(res, status, errorPage(message, status));
  });

  return app;
}

const isMain = process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);

if (isMain) {
  const issue = adminPasswordIssue();
  if (issue) {
    console.error(issue);
    process.exit(1);
  }
  if (!process.env.ADMIN_SECRET) {
    console.warn('ADMIN_SECRET đang trống, cookie quản trị ký bằng ADMIN_PASSWORD. Nên đặt ADMIN_SECRET riêng trên Render.');
  }
  console.log(storageLogLine());
  checkCatalogStorage().catch(() => {});
  const port = Number(process.env.PORT) || 3000;
  createApp().listen(port, '0.0.0.0', () => {
    console.log(`Mộc Quả đang chạy tại http://localhost:${port}`);
  });
}
