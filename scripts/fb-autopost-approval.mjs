// Duyệt bài Fanpage qua Telegram. Không đăng nếu bản mới nhất bị bấm "Bỏ".
// Không phản hồi hoặc bấm "Duyệt" thì tới giờ đăng sẽ đăng bản mới nhất.

export const DRAFT_CRONS = {
  '45 0 * * *': 'morning',
  '45 3 * * *': 'noon',
  '15 12 * * *': 'evening',
};

export const SLOT_TIME = { morning: '08:30', noon: '11:30', evening: '20:00' };
export const DRAFT_TIME = { morning: '07:45', noon: '10:45', evening: '19:15' };

const SLOT_MINUTES = { morning: 8 * 60 + 30, noon: 11 * 60 + 30, evening: 20 * 60 };

export function vnParts(now = new Date()) {
  const vn = new Date(now.getTime() + 7 * 3600 * 1000);
  return {
    date: vn.toISOString().slice(0, 10),
    weekday: vn.getUTCDay(),
    minutes: vn.getUTCHours() * 60 + vn.getUTCMinutes(),
  };
}

export function resolveMode({ scheduled = '', forcedMode = '', forcedSlot = '', now = new Date() } = {}) {
  if (scheduled && DRAFT_CRONS[scheduled]) return { mode: 'draft', slot: DRAFT_CRONS[scheduled] };
  if (forcedMode === 'draft' || forcedMode === 'plan' || forcedMode === 'test') {
    return { mode: forcedMode, slot: forcedSlot && forcedSlot !== 'auto' ? forcedSlot : '' };
  }
  return { mode: 'post', slot: '' };
}

export function slotInstant(dateStr, slot) {
  const mins = SLOT_MINUTES[slot];
  const hh = String(Math.floor(mins / 60)).padStart(2, '0');
  const mm = String(mins % 60).padStart(2, '0');
  return Date.parse(dateStr + 'T' + hh + ':' + mm + ':00+07:00');
}

export function draftsOf(state) {
  return Array.isArray(state?.drafts) ? state.drafts : [];
}

export function latestDraft(state, dateStr, slot) {
  const list = draftsOf(state).filter((d) => d && d.date === dateStr && d.slot === slot && d.status !== 'superseded');
  if (!list.length) return null;
  return list.slice().sort((a, b) => (a.version || 0) - (b.version || 0)).at(-1);
}

export function draftDecision(draft) {
  if (!draft) return 'missing';
  if (draft.status === 'rejected') return 'rejected';
  if (draft.status === 'posted') return 'posted';
  if (draft.status === 'expired') return 'expired';
  if (draft.status === 'approved') return 'approved';
  return 'pending';
}

export function shouldPublish(draft, now = new Date()) {
  const decision = draftDecision(draft);
  if (decision === 'rejected' || decision === 'posted' || decision === 'expired' || decision === 'missing') return false;
  if (!draft.sentAt) return false;
  const sent = Date.parse(draft.sentAt);
  if (!Number.isFinite(sent)) return false;
  if (now.getTime() - sent > 24 * 3600 * 1000 && decision === 'pending') return false;
  const slotAt = slotInstant(draft.date, draft.slot);
  if (now.getTime() - slotAt > 24 * 3600 * 1000) return false;
  return decision === 'approved' || decision === 'pending';
}

export function expireDrafts(state, now = new Date()) {
  for (const draft of draftsOf(state)) {
    if (!draft || ['posted', 'rejected', 'superseded', 'expired'].includes(draft.status)) continue;
    const slotAt = slotInstant(draft.date, draft.slot);
    const sent = Date.parse(draft.sentAt || '');
    const tooOld = (Number.isFinite(sent) && now.getTime() - sent > 24 * 3600 * 1000) || now.getTime() - slotAt > 24 * 3600 * 1000;
    if (tooOld && draft.status !== 'approved') draft.status = 'expired';
    if (draft.status === 'approved' && now.getTime() - slotAt > 24 * 3600 * 1000) draft.status = 'expired';
  }
}

export function callbackAction(data) {
  const m = String(data || '').match(/^mq:(a|r|w):([a-z0-9-]{6,48})$/);
  if (!m) return null;
  return { action: { a: 'approve', r: 'reject', w: 'rewrite' }[m[1]], id: m[2] };
}

export function ownerChatIds(raw) {
  return String(raw || '').split(',').map((s) => s.trim()).filter(Boolean);
}

export function isOwnerChat(chatId, allowed) {
  return allowed.includes(String(chatId));
}

export function applyCallback(state, { action, id, now = new Date() }) {
  const draft = draftsOf(state).find((d) => d.id === id);
  if (!draft) return { ok: false, reason: 'missing' };
  const latest = latestDraft(state, draft.date, draft.slot);
  if (!latest || latest.id !== draft.id || draft.status === 'superseded') return { ok: false, reason: 'superseded', draft };
  if (draft.status === 'posted') return { ok: false, reason: 'posted', draft };
  if (draft.status === 'expired') return { ok: false, reason: 'expired', draft };
  if (action === 'reject') {
    draft.status = 'rejected';
    draft.decidedAt = now.toISOString();
    return { ok: true, reason: 'rejected', draft };
  }
  if (action === 'approve') {
    if (draft.status === 'rejected') return { ok: false, reason: 'rejected', draft };
    draft.status = 'approved';
    draft.decidedAt = now.toISOString();
    return { ok: true, reason: 'approved', draft };
  }
  if (action === 'rewrite') {
    if (draft.status === 'rejected') return { ok: false, reason: 'rejected', draft };
    return { ok: true, reason: 'rewrite', draft };
  }
  return { ok: false, reason: 'unknown', draft };
}

export function draftKeyboard(id) {
  return {
    inline_keyboard: [[
      { text: '✅ Duyệt', callback_data: 'mq:a:' + id },
      { text: '❌ Bỏ', callback_data: 'mq:r:' + id },
      { text: '🔄 Viết lại', callback_data: 'mq:w:' + id },
    ]],
  };
}

export function draftMessage(draft, slotLabel) {
  const lines = [
    draft.test ? 'TIN THỬ – bản nháp này sẽ không đăng lên Facebook' : 'Bản nháp Fanpage Mộc Quả',
    'Khung: ' + (slotLabel || draft.slot) + ' · ' + draft.date + (draft.version > 1 ? ' · bản ' + draft.version : ''),
    'Chủ đề: ' + (draft.themeLabel || draft.theme),
    'Sản phẩm: ' + (draft.productName || ''),
    '',
    draft.caption || '',
    '',
    draft.link ? 'Link: ' + draft.link : '',
    draft.imageUrl ? 'Ảnh: ' + draft.imageUrl : '',
    '',
    'Không phản hồi sau 45 phút bài sẽ tự đăng.',
    'Bấm ❌ Bỏ để không đăng. Bấm ✅ Duyệt để đăng đúng giờ. Bấm 🔄 Viết lại để nhận bản khác.',
  ];
  return lines.filter((line, i, arr) => line !== '' || (i > 0 && arr[i - 1] !== '')).join('\n').slice(0, 3900);
}

export function statusLabel(status, link = '') {
  if (status === 'approved') return 'Đã duyệt';
  if (status === 'rejected') return 'Đã bỏ';
  if (status === 'posted') return 'Đã đăng' + (link ? ' ' + link : '');
  if (status === 'superseded') return 'Đã thay bằng bản mới';
  if (status === 'expired') return 'Đã hết hạn';
  return 'Chờ duyệt';
}

export function retainDrafts(drafts, now = new Date(), limit = 40) {
  const keep = (drafts || []).filter((d) => {
    const t = Date.parse(d?.sentAt || d?.createdAt || '');
    return !Number.isFinite(t) || now.getTime() - t < 14 * 24 * 3600 * 1000;
  });
  return keep.slice(-limit);
}

export function selectionState(state) {
  const posts = [...(state?.posts || [])];
  const seen = new Set(posts.map((p) => p.date + '|' + (p.slot || '') + '|' + (p.theme || '')));
  const groups = new Map();
  for (const draft of draftsOf(state)) {
    if (!draft || draft.status === 'superseded' || draft.status === 'rejected' || draft.status === 'expired') continue;
    const key = draft.date + '|' + draft.slot;
    const prev = groups.get(key);
    if (!prev || (draft.version || 0) >= (prev.version || 0)) groups.set(key, draft);
  }
  for (const draft of groups.values()) {
    if (draft.status === 'posted') continue;
    const key = draft.date + '|' + draft.slot + '|' + draft.theme;
    if (seen.has(key)) continue;
    posts.push({
      date: draft.date,
      slot: draft.slot,
      theme: draft.theme,
      productId: draft.productId,
      storyStyle: draft.storyStyle,
      storyOpener: draft.storyOpener,
      storyFruit: draft.storyFruit,
      storyNextGap: draft.storyNextGap,
      landingSlug: draft.landingSlug,
      landingId: draft.landingId,
      opener: draft.opener,
    });
  }
  return { ...state, posts };
}

export function nextDates(startDate, days) {
  const out = [];
  const start = Date.parse(startDate + 'T00:00:00Z');
  for (let i = 0; i < days; i++) out.push(new Date(start + i * 86400000).toISOString().slice(0, 10));
  return out;
}

export function mondayOfNextWeek(dateStr) {
  const d = new Date(dateStr + 'T00:00:00Z');
  const day = d.getUTCDay();
  const add = day === 0 ? 1 : 8 - day;
  return new Date(d.getTime() + add * 86400000).toISOString().slice(0, 10);
}
