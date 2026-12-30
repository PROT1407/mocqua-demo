import { dayNumber } from './fb-autopost-lib.mjs';

export const SLOTS = ['morning', 'noon', 'evening'];
export const SLOT_LABELS = { morning: 'Sáng 08:30', noon: 'Trưa 11:30', evening: 'Tối 20:00' };

function mod(n, m) { return ((n % m) + m) % m; }

export const SCHEDULE_SLOTS = {
  '30 1 * * *': 'morning',
  '30 4 * * *': 'noon',
  '0 13 * * *': 'evening',
};

export function resolveSlot({ forced = '', scheduled = '', now = new Date() } = {}) {
  // Lịch tự động luôn theo cron đã kích hoạt, kể cả khi GitHub chạy trễ.
  if (scheduled) {
    if (!Object.prototype.hasOwnProperty.call(SCHEDULE_SLOTS, scheduled)) throw new Error('Lịch chạy không hợp lệ.');
    return SCHEDULE_SLOTS[scheduled];
  }
  if (forced && forced !== 'auto') {
    if (!SLOTS.includes(forced)) throw new Error('Khung giờ không hợp lệ.');
    return forced;
  }
  const vnHour = new Date(now.getTime() + 7 * 3600 * 1000).getUTCHours();
  if (vnHour < 10) return 'morning';
  if (vnHour < 16) return 'noon';
  return 'evening';
}

export function slotTheme(dateStr, slot) {
  const n = dayNumber(dateStr);
  if (slot === 'morning') return mod(n, 2) === 0 ? 'kien-thuc' : 'binh-luan';
  if (slot === 'noon') return mod(n, 3) === 0 ? 'landing' : 'san-pham';
  if (slot === 'evening') return mod(n, 2) === 0 ? 'qua-tet' : 'tang-ai';
  throw new Error('Khung giờ không hợp lệ.');
}

// Bài cũ trước khi chia khung giờ (bài trang bán ngày 30/12/2026) được tính là bài trưa.
export function postSlot(post) {
  return SLOTS.includes(post?.slot) ? post.slot : 'noon';
}

export function postedInSlot(state, dateStr, slot) {
  return (state?.posts || []).some((p) => p.date === dateStr && postSlot(p) === slot);
}

export function themeUsedToday(state, dateStr, theme) {
  return (state?.posts || []).some((p) => p.date === dateStr && p.theme === theme);
}
