// Danh mục tra cứu: Thương hiệu → Nhãn → Sản phẩm → Khối lượng.
// Dữ liệu sản phẩm nằm trong server/data/danh-muc.json (sửa bằng tay, có trong git).
// Giá mặc định theo mã nằm luôn trong danh-muc.json (price, priceSource, priceCheckedAt) để không mất khi Render xoá SQLite.
// Giá sửa ở /admin lưu trong SQLite (bảng catalog_prices) và đè lên giá mặc định.
import fs from 'node:fs';
import path from 'node:path';
import { ROOT } from './paths.js';
import { getDb, listVariantFlagRows, withTransaction } from './db.js';
import { problem, specialPromoLabel, vnd } from './format.js';
import { resolveSale } from '../ai-server/src/sale.js';
import { applyHoliday } from './holiday.js';
import { shopProductForCode } from './catalog.js';

const FILE = path.join(ROOT, 'server', 'data', 'danh-muc.json');
let cached;

export function catalogData() {
  if (!cached) cached = JSON.parse(fs.readFileSync(FILE, 'utf8'));
  return cached;
}

export function catalogCodes() {
  return new Set(catalogData().products.flatMap((p) => p.variants.map((v) => v.code)));
}

function priceRows() {
  return getDb().prepare(`SELECT code, price, source, checked_at, updated_at FROM catalog_prices ORDER BY code`).all()
    .map((r) => ({ code: r.code, price: r.price, source: r.source, checkedAt: r.checked_at, updatedAt: r.updated_at }));
}

export function listCatalogPrices() {
  return priceRows();
}

// Gắn giá vào từng khối lượng. Giá/100g tính khi có cả giá và khối lượng.
export function catalogWithPrices(now = new Date()) {
  const data = catalogData();
  const prices = new Map(priceRows().map((r) => [r.code, r]));
  const flags = new Map(listVariantFlagRows().map((row) => [row.sku, row]));
  const products = data.products.map((p) => ({
    ...p,
    variants: p.variants.map((v) => {
      const pr = prices.get(v.code);
      const flag = flags.get(v.code) || null;
      const overridden = Boolean(pr);
      const stored = overridden ? pr.price ?? null : v.price ?? null;
      // Khuyến mãi đặc biệt đặt sẵn (không hạn ngày) không theo lịch khuyến mãi của sản phẩm.
      const specialFixed = v.promoSpecial && !v.promo;
      let sale = overridden || !(stored > 0) || specialFixed
        ? { price: stored, compareAt: null, promo: null }
        : resolveSale({
          price: stored,
          grams: v.weightG,
          listPer100g: p.listPer100g,
          promoEndsAt: p.promoEndsAt,
          promo: v.promo,
        }, now);
      if (!overridden && !flag?.compareAt && sale.compareAt == null && Number.isInteger(v.compareAt) && sale.price > 0 && v.compareAt > sale.price) {
        sale = {
          price: sale.price,
          compareAt: v.compareAt,
          promo: {
            price: sale.price,
            originalPrice: v.compareAt,
            endsAt: '',
            label: v.promoSpecial ? specialPromoLabel(v, sale.price) : 'Khuyến mãi',
            ...(v.promoSpecial ? { special: true } : {}),
          },
        };
      }
      if (Number.isInteger(flag?.compareAt) && flag.compareAt > sale.price) {
        sale = {
          price: sale.price,
          compareAt: flag.compareAt,
          promo: { price: sale.price, originalPrice: flag.compareAt, endsAt: '', label: 'Khuyến mãi' },
        };
      }
      sale = applyHoliday(sale, shopProductForCode(v.code), now);
      const { promo: _storedPromo, compareAt: _storedCompare, promoSpecial: _storedSpecial, promoLabel: _storedLabel, ...rest } = v;
      const priceLocked = overridden || Number.isInteger(flag?.compareAt);
      return {
        ...rest,
        price: sale.price,
        ...(sale.compareAt != null ? { compareAt: sale.compareAt } : {}),
        ...(sale.promo ? { promo: sale.promo } : {}),
        ...(flag && flag.oos != null ? { oos: flag.oos } : {}),
        ...(priceLocked ? { priceLocked: true } : {}),
        per100g: sale.price != null && v.weightG ? Math.round((sale.price * 100) / v.weightG) : null,
        priceSource: pr ? pr.source || '' : v.priceSource || '',
        priceCheckedAt: pr ? pr.checkedAt || '' : v.priceCheckedAt || '',
      };
    }),
  }));
  return { ...data, products };
}

function cleanPrice(input) {
  const raw = input?.price;
  let price = null;
  if (raw !== null && raw !== undefined && String(raw).trim() !== '') {
    price = Number(String(raw).replace(/[.\s,]/g, '').replace(/đ$/i, ''));
    if (!Number.isInteger(price) || price < 0 || price > 100000000) throw problem(400, 'Giá không hợp lệ.');
  }
  const source = String(input?.source ?? '').replace(/[\u0000-\u001f\u007f]/g, ' ').trim();
  if (source.length > 600) throw problem(400, 'Nguồn giá quá dài (tối đa 600 ký tự).');
  const checkedAt = String(input?.checkedAt ?? '').trim();
  if (checkedAt && !/^\d{4}-\d{2}-\d{2}$/.test(checkedAt)) throw problem(400, 'Ngày kiểm phải dạng YYYY-MM-DD.');
  return { price, source, checkedAt };
}

export function setCatalogPrice(code, input) {
  const key = String(code || '').toUpperCase();
  if (!catalogCodes().has(key)) throw problem(404, 'Không có mã này trong danh mục.');
  const r = cleanPrice(input);
  const db = getDb();
  if (r.price == null && !r.source && !r.checkedAt) {
    db.prepare(`DELETE FROM catalog_prices WHERE code = ?`).run(key);
  } else {
    db.prepare(`INSERT INTO catalog_prices (code, price, source, checked_at, updated_at) VALUES (?, ?, ?, ?, ?)
      ON CONFLICT(code) DO UPDATE SET price = excluded.price, source = excluded.source, checked_at = excluded.checked_at, updated_at = excluded.updated_at`)
      .run(key, r.price, r.source, r.checkedAt, new Date().toISOString());
  }
  return { code: key, ...r };
}

// Nhập lại file giá đã xuất. Mã không còn trong danh mục thì bỏ qua.
export function importCatalogPrices(rows) {
  if (!Array.isArray(rows)) throw problem(400, 'File không có danh sách giá.');
  const codes = catalogCodes();
  let saved = 0;
  let skipped = 0;
  withTransaction(() => {
    for (const row of rows) {
      if (!codes.has(String(row?.code || '').toUpperCase())) { skipped += 1; continue; }
      setCatalogPrice(row.code, row);
      saved += 1;
    }
  });
  return { saved, skipped };
}
