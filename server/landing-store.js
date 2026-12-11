// Kho trang bán: một JSON trong bảng settings, cùng chỗ giá và ảnh.
// durable.js đưa khối này vào store.json trên nhánh catalog-live.
import { getDb } from './db.js';

const KEY = 'landings';

export function readLandingRow() {
  const row = getDb().prepare(`SELECT value FROM settings WHERE key = ?`).get(KEY);
  if (!row) return null;
  try {
    const data = JSON.parse(row.value);
    return data && typeof data === 'object' ? data : null;
  } catch {
    return null;
  }
}

export function writeLandingRow(data) {
  const json = JSON.stringify(data);
  const db = getDb();
  const existing = db.prepare(`SELECT key FROM settings WHERE key = ?`).get(KEY);
  if (existing) db.prepare(`UPDATE settings SET value = ? WHERE key = ?`).run(json, KEY);
  else db.prepare(`INSERT INTO settings (key, value) VALUES (?, ?)`).run(KEY, json);
  return readLandingRow();
}
