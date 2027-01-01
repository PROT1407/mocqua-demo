// Xác định ngày và khung giờ dự kiến của lịch Fanpage, theo giờ Việt Nam.
export const SLOT_DRAFT = { morning: '07:45', noon: '10:45', evening: '19:15' };
export const SLOT_POST = { morning: '08:30', noon: '11:30', evening: '20:00' };
const ORDER = ['morning', 'noon', 'evening'];

export const CRON_TARGETS = {
  '45 0 * * *': { mode: 'draft', slot: 'morning' },
  '30 1 * * *': { mode: 'post', slot: 'morning' },
  '45 3 * * *': { mode: 'draft', slot: 'noon' },
  '30 4 * * *': { mode: 'post', slot: 'noon' },
  '15 12 * * *': { mode: 'draft', slot: 'evening' },
  '0 13 * * *': { mode: 'post', slot: 'evening' },
};

export function dateVN(ms) {
  return new Date(Number(ms) + 7 * 3600000).toISOString().slice(0, 10);
}
export function addDays(date, n) {
  return new Date(Date.parse(date + 'T00:00:00Z') + n * 86400000).toISOString().slice(0, 10);
}
export function draftAt(t) { return Date.parse(t.date + 'T' + SLOT_DRAFT[t.slot] + ':00+07:00'); }
export function postAt(t) { return Date.parse(t.date + 'T' + SLOT_POST[t.slot] + ':00+07:00'); }
export function endsAt(t) {
  // Bài tối còn thuộc ngày cũ đến 06:00 sáng hôm sau.
  if (t.slot === 'evening') return Date.parse(addDays(t.date, 1) + 'T06:00:00+07:00');
  return postAt({ date: t.date, slot: t.slot === 'morning' ? 'noon' : 'evening' });
}
export function validTarget(t) {
  return Boolean(t && ORDER.includes(t.slot) && /^\d{4}-\d{2}-\d{2}$/.test(t.date || '') &&
    Number.isFinite(Date.parse(t.date + 'T00:00:00Z')) &&
    new Date(t.date + 'T00:00:00Z').toISOString().slice(0, 10) === t.date);
}
export function scheduledTarget(cron, now = new Date()) {
  const target = CRON_TARGETS[cron];
  if (!target) throw new Error('Lịch chạy không hợp lệ.');
  const [minute, hour] = cron.split(' ').map(Number);
  const d = new Date(now);
  let at = Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate(), hour, minute);
  if (at > d.getTime()) at -= 86400000;
  return { ...target, date: dateVN(at) };
}
export function nextTarget(t) {
  const i = ORDER.indexOf(t.slot);
  return i < ORDER.length - 1 ? { date: t.date, slot: ORDER[i + 1] } : { date: addDays(t.date, 1), slot: 'morning' };
}
export function initialTarget(now = new Date()) {
  const ms = new Date(now).getTime();
  const day = dateVN(ms);
  let t = { date: addDays(day, -1), slot: 'evening' };
  for (let i = 0; i < 8; i++) {
    // Chỉ đăng bù trong 2 giờ; sau đó chờ khung kế tiếp.
    if (ms < postAt(t) + 2 * 3600000 && ms < endsAt(t)) return t;
    t = nextTarget(t);
  }
  throw new Error('Không tìm được khung giờ tiếp theo.');
}

export function slotDone(state, t) {
  const posted = (state.posts || []).some((p) => p.date === t.date && (ORDER.includes(p.slot) ? p.slot : 'noon') === t.slot);
  if (posted) return 'posted';
  const d = currentDraft(state, t);
  if (!d) return '';
  if (['posted', 'rejected', 'expired'].includes(d.status)) return d.status;
  return '';
}
export function currentDraft(state, t) {
  return (state.drafts || [])
    .filter((d) => d && d.date === t.date && d.slot === t.slot && d.status !== 'superseded')
    .slice()
    .sort((a, b) => (a.version || 0) - (b.version || 0))
    .at(-1) || null;
}

// Bài tối 31/12 bị GitHub chạy trễ qua nửa đêm nên từng ghi nhầm thành tối 01/01.
export function repairMisdatedEvening(state) {
  const fb = '1441431622387090_122121298299557522';
  let changed = false;
  for (const p of state.posts || []) {
    if (p?.fbPostId === fb && p.date === '2027-01-01' && p.slot === 'evening') {
      p.date = '2026-12-31';
      p.correctedFrom = '2027-01-01';
      changed = true;
    }
  }
  for (const d of state.drafts || []) {
    if (d?.fbPostId === fb && d.date === '2027-01-01' && d.slot === 'evening') {
      d.date = '2026-12-31';
      d.correctedFrom = '2027-01-01';
      if (d.id === '20270101-evening-1') {
        d.originalId = d.id;
        d.id = '20261231-evening-1';
      }
      changed = true;
    }
  }
  return changed;
}
