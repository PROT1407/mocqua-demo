// Mức giá sỉ hộp quà. Máy chủ tính từ bản đã lưu; không tin số gửi từ trình duyệt.
import { getSettings, saveSettings } from './db.js';
import { problem } from './format.js';

export const DEFAULT_WHOLESALE_TIERS = Object.freeze([
  Object.freeze({ minQty: 20, pct: 12 }),
  Object.freeze({ minQty: 50, pct: 15 }),
]);

export function normalizeWholesaleTiers(input) {
  if (!Array.isArray(input) || !input.length) throw problem(400, 'Cần ít nhất một mức giá sỉ.');
  if (input.length > 12) throw problem(400, 'Tối đa 12 mức giá sỉ.');
  const rows = input.map((row) => {
    const minQty = Number(row?.minQty);
    const pct = Number(row?.pct);
    if (!Number.isInteger(minQty) || minQty < 1 || minQty > 999) throw problem(400, 'Số hộp của mỗi mức phải là số nguyên từ 1 đến 999.');
    if (!Number.isInteger(pct) || pct <= 0 || pct > 50) throw problem(400, 'Phần trăm giảm phải là số nguyên từ 1 đến 50.');
    return { minQty, pct };
  });
  rows.sort((a, b) => a.minQty - b.minQty);
  for (let i = 1; i < rows.length; i += 1) {
    if (rows[i].minQty === rows[i - 1].minQty) throw problem(400, 'Mỗi mức phải có số hộp khác nhau, xếp từ ít đến nhiều.');
  }
  return rows;
}

export function readWholesaleTiers(settings = getSettings()) {
  try {
    if (!settings.wholesaleTiers) return DEFAULT_WHOLESALE_TIERS.map((row) => ({ ...row }));
    return normalizeWholesaleTiers(settings.wholesaleTiers);
  } catch {
    return DEFAULT_WHOLESALE_TIERS.map((row) => ({ ...row }));
  }
}

export function saveWholesaleTiers(input) {
  const tiers = normalizeWholesaleTiers(input);
  saveSettings({ wholesaleTiers: tiers });
  return readWholesaleTiers();
}
