// Khuyến mãi dịp lễ: lịch trong server/data/holiday-calendar.json, cài đặt của chủ shop trong store.json (catalog-live).
// Giá chỉ giảm khi hiển thị/tính giỏ; không ghi đè giá lưu, giá gốc (compareAt) luôn giữ riêng.
import fs from 'node:fs';
import path from 'node:path';
import { AsyncLocalStorage } from 'node:async_hooks';
import { ROOT } from './paths.js';
import { getSettings } from './db.js';

export const CALENDAR = JSON.parse(fs.readFileSync(path.join(ROOT, 'server', 'data', 'holiday-calendar.json'), 'utf8'));

const DAY = 86400000;
const ctx = new AsyncLocalStorage();

export function vnDay(now = new Date()) {
  const t = now instanceof Date ? now.getTime() : Date.parse(now);
  return new Date((Number.isFinite(t) ? t : Date.now()) + 7 * 3600000).toISOString().slice(0, 10);
}

export function addDays(day, n) {
  return new Date(Date.parse(day + 'T00:00:00Z') + n * DAY).toISOString().slice(0, 10);
}

const validDay = (s) => typeof s === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(s) && new Date(s + 'T00:00:00Z').toISOString().slice(0, 10) === s;
const clampPct = (n, fallback = CALENDAR.defaultPct) => {
  const v = Number(n);
  if (!Number.isInteger(v)) return fallback;
  return Math.min(CALENDAR.maxPct, Math.max(CALENDAR.minPct, v));
};

// Các lần diễn ra của mọi dịp trong năm y (giờ VN).
export function occurrencesForYear(y) {
  const out = [];
  for (const o of CALENDAR.occasions) {
    let first;
    let last;
    let main;
    if (o.lunar) {
      const tet = CALENDAR.tetNguyenDan[String(y)];
      if (!tet) continue;
      first = tet;
      last = addDays(tet, o.daysAfter ?? 3);
      main = addDays(tet, o.mainOffset ?? 0);
    } else {
      first = y + '-' + o.start;
      last = (o.end < o.start ? y + 1 : y) + '-' + o.end;
      main = (o.main < o.start ? y + 1 : y) + '-' + o.main;
    }
    out.push({
      id: o.key + '-' + y,
      key: o.key,
      year: y,
      name: o.name,
      short: o.short,
      label: 'Giá khuyến mãi ' + o.short,
      firstDay: first,
      lastDay: last,
      mainDay: main,
      defaultStart: addDays(first, -(o.leadDays ?? 4)),
      defaultEnd: last,
      defaultPct: clampPct(o.pct),
    });
  }
  return out;
}

export function allOccurrences(fromYear, toYear) {
  const out = [];
  for (let y = fromYear; y <= toYear; y++) out.push(...occurrencesForYear(y));
  return out.sort((a, b) => a.defaultStart.localeCompare(b.defaultStart));
}

export function findOccurrence(id) {
  const m = String(id || '').match(/^([a-z0-9-]+)-(\d{4})$/);
  if (!m) return null;
  return occurrencesForYear(Number(m[2])).find((o) => o.id === id) || null;
}

// Cài đặt đã lưu: { [id]: { enabled, pct, start, end, scope: 'all'|'viza'|'custom', products: [id] } }
export function readHolidaySettings(settings = getSettings()) {
  const raw = settings.holidayPromo && typeof settings.holidayPromo === 'object' ? settings.holidayPromo : {};
  const out = {};
  for (const [id, v] of Object.entries(raw)) {
    if (!findOccurrence(id) || !v || typeof v !== 'object') continue;
    out[id] = {
      enabled: v.enabled === true,
      pct: clampPct(v.pct),
      start: validDay(v.start) ? v.start : '',
      end: validDay(v.end) ? v.end : '',
      scope: ['all', 'viza', 'custom'].includes(v.scope) ? v.scope : 'all',
      products: Array.isArray(v.products) ? v.products.filter((p) => typeof p === 'string').slice(0, 400) : [],
    };
  }
  return out;
}

export function occurrenceConfig(occ, saved = readHolidaySettings(), now = new Date()) {
  const s = saved[occ.id] || {};
  const start = s.start || occ.defaultStart;
  const end = s.end || occ.defaultEnd;
  const endDay = start <= end ? end : occ.defaultEnd;
  return {
    ...occ,
    // Bật chỉ có nghĩa khi dịp chưa kết thúc: qua ngày kết thúc thì công tắc tự về Tắt.
    enabled: s.enabled === true && endDay >= vnDay(now),
    savedEnabled: s.enabled === true,
    pct: s.pct ?? occ.defaultPct,
    start: start <= end ? start : occ.defaultStart,
    end: start <= end ? end : occ.defaultEnd,
    scope: s.scope || 'all',
    products: s.products || [],
  };
}

export function windowOf(cfg) {
  // Từ 00:00 ngày bắt đầu đến hết 23:59:59 ngày kết thúc, giờ VN.
  return {
    startMs: Date.parse(cfg.start + 'T00:00:00+07:00'),
    endMs: Date.parse(addDays(cfg.end, 1) + 'T00:00:00+07:00'),
  };
}

export function inWindow(cfg, now = new Date()) {
  const day = vnDay(now);
  return day >= cfg.start && day <= cfg.end;
}

function ms(now) {
  return now instanceof Date ? now.getTime() : Date.parse(now);
}

// Dịp đang chạy thật cho khách: bật và trong khung ngày. Nếu chồng nhau, lấy dịp giảm nhiều hơn.
export function liveOccasion(now = new Date(), saved = readHolidaySettings()) {
  const y = Number(vnDay(now).slice(0, 4));
  const list = allOccurrences(y - 1, y + 1).map((o) => occurrenceConfig(o, saved, now)).filter((c) => c.enabled && inWindow(c, now));
  list.sort((a, b) => b.pct - a.pct);
  return list[0] || null;
}

// Dịp áp dụng cho lần đọc giá hiện tại: dịp đang chạy, hoặc dịp chủ shop đang xem thử.
export function effectiveOccasion(now = new Date()) {
  const c = ctx.getStore();
  if (c?.skip) return null;
  if (c?.previewId) {
    const occ = findOccurrence(c.previewId);
    return occ ? { ...occurrenceConfig(occ), preview: true } : null;
  }
  return liveOccasion(now);
}

export function runHolidayContext(store, fn) {
  return ctx.run(store || {}, fn);
}

export function holidayPreviewId() {
  const c = ctx.getStore();
  return c?.previewId && findOccurrence(c.previewId) ? c.previewId : '';
}

export function productInScope(cfg, product) {
  if (!cfg) return false;
  if (cfg.scope === 'all' || !cfg.scope) return true;
  if (!product) return false;
  if (cfg.scope === 'custom') return cfg.products.includes(product.id);
  if (cfg.scope === 'viza') return product.maker === 'viza';
  return true;
}

// Giá dịp lễ. Không giảm chồng lên khuyến mãi sẵn có:
// - mã đang khuyến mãi: tính % trên giá gốc (compareAt), lấy mức thấp hơn giữa giá đó và giá khuyến mãi hiện tại;
// - mã không khuyến mãi: tính % trên giá cửa hàng đang bán.
// Làm tròn xuống hàng nghìn. Giá gốc gạch ngang giữ nguyên (giá gốc cũ, hoặc giá cửa hàng nếu trước đó không gạch).
export function holidayPrice(sale, pct) {
  if (!sale || !(sale.price > 0)) return null;
  const onPromo = sale.compareAt > sale.price;
  const basis = onPromo ? sale.compareAt : sale.price;
  const cut = Math.floor((basis * (100 - pct)) / 100 / 1000) * 1000;
  const price = onPromo ? Math.min(cut, sale.price) : cut;
  if (!(price > 0) || !(price < sale.price)) return null;
  return { price, compareAt: onPromo ? sale.compareAt : sale.price };
}

export function applyHoliday(sale, product, now = new Date()) {
  if (!sale || !(sale.price > 0)) return sale;
  const cfg = effectiveOccasion(now);
  if (!cfg || !productInScope(cfg, product)) return sale;
  const next = holidayPrice(sale, cfg.pct);
  if (!next) return sale;
  return {
    price: next.price,
    compareAt: next.compareAt,
    promo: {
      price: next.price,
      originalPrice: next.compareAt,
      endsAt: new Date(windowOf(cfg).endMs).toISOString(),
      label: cfg.label,
      holiday: cfg.id,
      ...(sale.promo?.special ? { special: true } : {}),
      ...(cfg.preview ? { preview: true } : {}),
    },
  };
}

export function normalizeHolidayPatch(id, patch, current = readHolidaySettings()) {
  const occ = findOccurrence(id);
  if (!occ) throw Object.assign(new Error('Không có dịp lễ này.'), { status: 400, expose: true });
  const prev = occurrenceConfig(occ, current);
  const next = { enabled: prev.enabled, pct: prev.pct, start: current[id]?.start || '', end: current[id]?.end || '', scope: prev.scope, products: prev.products };
  const bad = (msg) => Object.assign(new Error(msg), { status: 400, expose: true });
  if (patch.enabled != null) next.enabled = patch.enabled === true;
  if (patch.pct != null) {
    const v = Number(patch.pct);
    if (!Number.isInteger(v) || v < CALENDAR.minPct || v > CALENDAR.maxPct) throw bad('Mức giảm phải từ 15% đến 30%.');
    next.pct = v;
  }
  if (patch.start != null) {
    if (patch.start !== '' && !validDay(patch.start)) throw bad('Ngày bắt đầu chưa đúng.');
    next.start = patch.start;
  }
  if (patch.end != null) {
    if (patch.end !== '' && !validDay(patch.end)) throw bad('Ngày kết thúc chưa đúng.');
    next.end = patch.end;
  }
  const s = next.start || occ.defaultStart;
  const e = next.end || occ.defaultEnd;
  if (s > e) throw bad('Ngày bắt đầu phải trước ngày kết thúc.');
  if (patch.scope != null) {
    if (!['all', 'viza', 'custom'].includes(patch.scope)) throw bad('Phạm vi sản phẩm chưa đúng.');
    next.scope = patch.scope;
  }
  if (patch.products != null) {
    if (!Array.isArray(patch.products)) throw bad('Danh sách sản phẩm chưa đúng.');
    next.products = [...new Set(patch.products.map((p) => String(p)).filter((p) => /^[a-z0-9-]{1,80}$/.test(p)))].slice(0, 400);
  }
  return { ...current, [id]: next };
}

// Danh sách cho admin: dịp đang diễn ra hoặc sắp tới.
export function upcomingOccurrences(now = new Date(), count = 8) {
  const day = vnDay(now);
  const y = Number(day.slice(0, 4));
  const saved = readHolidaySettings();
  return allOccurrences(y - 1, y + 2).map((o) => occurrenceConfig(o, saved, now)).filter((c) => c.end >= day).slice(0, count);
}

export function publicHoliday(now = new Date()) {
  const live = liveOccasion(now);
  if (!live) return null;
  return {
    id: live.id,
    name: live.name,
    label: live.label,
    pct: live.pct,
    start: live.start,
    end: live.end,
    endsAt: new Date(windowOf(live).endMs).toISOString(),
    scope: live.scope,
    ...(live.scope === 'custom' ? { products: live.products } : {}),
  };
}
