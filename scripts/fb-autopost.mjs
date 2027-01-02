#!/usr/bin/env node
// Tự đăng 3 bài ảnh mỗi ngày (08:30, 11:30 và 20:00) lên Fanpage Mộc Quả, chạy trong GitHub Actions (.github/workflows/fb-autopost.yml).
// - Đọc công tắc "Tự đăng bài lên Facebook (Fanpage)" từ store.json trên nhánh catalog-live (không đánh thức Render). Mặc định TẮT.
// - Lấy sản phẩm, giá, ảnh từ mã nguồn nhánh main + store.json / media trên nhánh catalog-live.
// - Gemini viết caption; lỗi thì dùng mẫu có sẵn.
// - Ghi lịch sử đăng vào fb-autopost-state.json trên nhánh riêng fb-autopost-state (không đụng main nên không deploy lại Render).
// Không bao giờ in token.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import {
  SITE, THEME_LABELS, chooseProduct, productFacts, vnDate, writeWithGemini, recentOpeners, openerOf, variedTemplateCaption,
} from './fb-autopost-lib.mjs';
import { hasPendingVizaLandings, landingCandidates, pickLiveLanding, retainPostHistory } from './fb-autopost-landing.mjs';
import { storyDue, chooseStory, storyStateFields } from './fb-autopost-story.mjs';
import { resolveSlot, slotTheme, postedInSlot, themeUsedToday, SLOT_LABELS } from './fb-autopost-slots.mjs';
import {
  DRAFT_CRONS, SLOT_TIME, resolveMode, latestDraft, draftDecision, shouldPublish, expireDrafts,
  callbackAction, isOwnerChat, ownerChatIds, applyCallback, draftKeyboard, draftMessage, statusLabel,
  retainDrafts, selectionState, nextDates, mondayOfNextWeek, vnParts,
} from './fb-autopost-approval.mjs';
import { telegramConfig, telegramCall, webhookBlocksPolling } from './fb-autopost-telegram.mjs';
import { STORY_STYLES } from './fb-autopost-story.mjs';
import { scheduledTarget, validTarget, draftAt, postAt, repairMisdatedEvening, dateVN, endsAt } from './fb-autopost-time.mjs';
import { addSeasonalGreeting, recentSeasonal, NEWYEAR_MESSAGE, messageKey } from './fb-autopost-season.mjs';
import { GREETING_SLOT } from './fb-autopost-holiday.mjs';
import { remindersDue, reminderText, greetingDue, greetingCaption, renderGreetingCard, greetingDraftId } from './fb-autopost-holiday.mjs';
import { findOccurrence, occurrenceConfig, readHolidaySettings } from '../server/holiday.js';
import { bannedClaim, slotCaptionProblem } from './fb-autopost-lib.mjs';
import { publishWithMessenger, withMessengerLine } from './fb-autopost-cta.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const CATALOG_BRANCH = process.env.FB_CATALOG_BRANCH || 'catalog-live';
const STATE_BRANCH = process.env.FB_STATE_BRANCH || 'fb-autopost-state';
const STATE_FILE = 'fb-autopost-state.json';
const GRAPH = 'https://graph.facebook.com/v21.0';
const MODEL = (process.env.GEMINI_MODEL || 'gemini-3.5-flash-lite').trim();

const args = new Set(process.argv.slice(2));
const DRY = args.has('--dry-run') || /^(1|true|yes)$/i.test(process.env.DRY_RUN || '') || /^(1|true|yes)$/i.test(process.env.INPUT_DRY_RUN || '');
const NO_GIT = args.has('--no-git') || process.env.FB_NO_GIT === '1';

const log = (...a) => console.log(...a);

function git(argv, opts = {}) {
  return execFileSync('git', argv, { cwd: ROOT, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'], ...opts });
}

function fetchBranch(branch) {
  try {
    git(['fetch', '--quiet', '--depth', '1', 'origin', `+refs/heads/${branch}:refs/remotes/origin/${branch}`]);
    return true;
  } catch {
    return false;
  }
}

function showFile(branch, file) {
  try {
    return git(['show', `origin/${branch}:${file}`], { encoding: 'buffer', maxBuffer: 64 * 1024 * 1024 });
  } catch {
    return null;
  }
}

function readState() {
  if (process.env.FB_STATE_FILE) {
    try { return normalizeState(JSON.parse(fs.readFileSync(process.env.FB_STATE_FILE, 'utf8'))); } catch { return { posts: [], drafts: [] }; }
  }
  if (!fetchBranch(STATE_BRANCH)) return { posts: [], drafts: [] };
  const raw = showFile(STATE_BRANCH, STATE_FILE);
  if (!raw) return { posts: [], drafts: [] };
  try {
    const j = JSON.parse(raw.toString('utf8'));
    return normalizeState(j);
  } catch {
    return { posts: [], drafts: [] };
  }
}

function normalizeState(j) {
  const state = j && typeof j === 'object' ? j : {};
  const normalized = {
    ...state,
    posts: Array.isArray(state.posts) ? state.posts : [],
    drafts: Array.isArray(state.drafts) ? state.drafts : [],
  };
  if (repairMisdatedEvening(normalized)) log('Đã chuyển bài tối bị ghi nhầm về đúng ngày 2026-12-31.');
  return normalized;
}

function saveState(state) {
  const body = JSON.stringify({
    ...state,
    posts: retainPostHistory(state.posts || []),
    drafts: retainDrafts(state.drafts || []),
  }, null, 2) + '\n';
  if (process.env.FB_STATE_FILE) {
    fs.writeFileSync(process.env.FB_STATE_FILE, body);
    return;
  }
  if (NO_GIT) return;
  // Dùng chính repo đang checkout để giữ thông tin xác thực của actions/checkout.
  // Tạo commit bằng lệnh nội bộ của git, không thay đổi thư mục làm việc.
  let lastError = '';
  for (let attempt = 0; attempt < 3; attempt++) {
    try {
      const exists = fetchBranch(STATE_BRANCH);
      if (STATE_BRANCH === 'main' || STATE_BRANCH === CATALOG_BRANCH) throw new Error('nhánh lịch sử không hợp lệ');
      const blob = execFileSync('git', ['hash-object', '-w', '--stdin'], { cwd: ROOT, input: body, encoding: 'utf8' }).trim();
      const tree = execFileSync('git', ['mktree'], { cwd: ROOT, input: '100644 blob ' + blob + '\t' + STATE_FILE + '\n', encoding: 'utf8' }).trim();
      const identity = {
        ...process.env,
        GIT_AUTHOR_NAME: 'mocqua-fb-autopost',
        GIT_AUTHOR_EMAIL: '41898282+github-actions[bot]@users.noreply.github.com',
        GIT_COMMITTER_NAME: 'mocqua-fb-autopost',
        GIT_COMMITTER_EMAIL: '41898282+github-actions[bot]@users.noreply.github.com',
      };
      const argv = ['commit-tree', tree];
      if (exists) argv.push('-p', git(['rev-parse', 'refs/remotes/origin/' + STATE_BRANCH]).trim());
      argv.push('-m', 'FB autopost ' + (state.posts.at(-1)?.date || '') + ' [skip ci]');
      const commit = execFileSync('git', argv, { cwd: ROOT, env: identity, encoding: 'utf8' }).trim();
      git(['push', '--quiet', 'origin', commit + ':refs/heads/' + STATE_BRANCH]);
      log('Đã ghi lịch sử đăng lên nhánh ' + STATE_BRANCH + '.');
      return true;
    } catch (error) {
      lastError = String(error?.stderr || error?.message || 'error')
        .replace(/https?:\/\/[^\s/@]+@/g, 'https://***@')
        .replace(/[\r\n]+/g, ' ')
        .slice(0, 300);
    }
  }
  log('::error::Không ghi được lịch sử đăng lên nhánh ' + STATE_BRANCH + '. Bài đã đăng; cần ghi lại lịch sử thủ công. ' + lastError);
}

async function loadCatalog() {
  const work = fs.mkdtempSync(path.join(os.tmpdir(), 'fb-catalog-'));
  process.env.DB_PATH = path.join(work, 'shop.sqlite');
  process.env.MEDIA_DIR = path.join(work, 'media');
  fs.mkdirSync(process.env.MEDIA_DIR, { recursive: true });
  let snapshot = null;
  if (process.env.FB_STORE_FILE) {
    snapshot = JSON.parse(fs.readFileSync(process.env.FB_STORE_FILE, 'utf8'));
  } else if (fetchBranch(CATALOG_BRANCH)) {
    const raw = showFile(CATALOG_BRANCH, 'store.json');
    if (raw) snapshot = JSON.parse(raw.toString('utf8'));
    try {
      execFileSync('bash', ['-c', `git archive origin/${CATALOG_BRANCH} media | tar -x -C "${process.env.MEDIA_DIR}" --strip-components=1`], { cwd: ROOT, stdio: 'ignore' });
    } catch { /* không có ảnh tải lên */ }
  }
  const db = await import(path.join(ROOT, 'server', 'db.js'));
  if (snapshot) db.replaceDurableRows(snapshot);
  const { getShopCatalog } = await import(path.join(ROOT, 'server', 'catalog.js'));
  return { catalog: getShopCatalog(), snapshot, mediaDir: process.env.MEDIA_DIR };
}

function localImagePath(imgPath, mediaDir) {
  const clean = decodeURIComponent(String(imgPath).split('?')[0]);
  if (clean.startsWith('/assets/')) return path.join(ROOT, clean.slice(1));
  if (clean.startsWith('/media/')) return path.join(mediaDir, clean.slice('/media/'.length));
  return '';
}

async function imageReachable(url) {
  try {
    const res = await fetch(url, { method: 'GET', headers: { range: 'bytes=0-0' }, signal: AbortSignal.timeout(20000) });
    return { ok: res.ok || res.status === 206, status: res.status, type: res.headers.get('content-type') || '' };
  } catch (error) {
    return { ok: false, status: 0, type: error?.name || 'error' };
  }
}

async function postPhoto({ pageId, token, caption, imageUrl, jpegBytes }) {
  const endpoint = `${GRAPH}/${encodeURIComponent(pageId)}/photos`;
  let res;
  if (jpegBytes) {
    const form = new FormData();
    form.set('caption', caption);
    form.set('access_token', token);
    form.set('source', new Blob([jpegBytes], { type: 'image/jpeg' }), 'mocqua.jpg');
    res = await fetch(endpoint, { method: 'POST', body: form, signal: AbortSignal.timeout(60000) });
  } else {
    const body = new URLSearchParams({ url: imageUrl, caption, access_token: token });
    res = await fetch(endpoint, { method: 'POST', body, signal: AbortSignal.timeout(60000) });
  }
  const data = await res.json().catch(() => ({}));
  if (!res.ok || data.error) {
    const msg = data?.error?.message ? String(data.error.message).slice(0, 300) : 'HTTP ' + res.status;
    throw new Error('Facebook từ chối: ' + msg.replace(token, '***'));
  }
  return data.post_id || data.id || '';
}

// Chạy thử: chỉ đọc thông tin trang và token bằng GET, không bao giờ đăng bài.
async function verifyFacebook({ pageId, token }) {
  const safe = (value) => {
    let out = String(value ?? '');
    for (const secret of [token, encodeURIComponent(token), (process.env.FB_PAGE_ACCESS_TOKEN || '')].filter(Boolean)) {
      out = out.split(secret).join('***');
    }
    return out
      .replace(/(access_token|input_token)=[^&\s]+/gi, '$1=***')
      .replace(/EAA[A-Za-z0-9]+/g, '***')
      .replace(/[\r\n]+/g, ' ')
      .slice(0, 500);
  };
  const time = (value) => {
    if (value === 0) return '0 (không bao giờ hết hạn)';
    if (typeof value !== 'number' || !Number.isFinite(value)) return 'không rõ';
    const vn = new Date((value + 7 * 3600) * 1000).toISOString().slice(0, 16).replace('T', ' ');
    return vn + ' (giờ VN)';
  };
  const get = async (url, headers = {}) => {
    const res = await fetch(url, { method: 'GET', headers, signal: AbortSignal.timeout(20000) });
    const data = await res.json().catch(() => ({}));
    if (!res.ok || data?.error) {
      const err = data?.error;
      const code = err?.code != null ? ' (mã ' + err.code + ')' : '';
      throw new Error('HTTP ' + res.status + code + ': ' + safe(err?.message || 'không có chi tiết'));
    }
    return data || {};
  };

  log('----- KIỂM TRA FACEBOOK (chỉ đọc) -----');
  try {
    const page = await get(GRAPH + '/' + encodeURIComponent(pageId) + '?fields=id,name', { authorization: 'Bearer ' + token });
    log('Trang: ' + safe(page.name) + ' – ID: ' + safe(page.id));
    if (String(page.id || '') !== pageId) log('::warning::ID trang trả về khác với FB_PAGE_ID.');
  } catch (error) {
    log('Không đọc được thông tin trang Facebook: ' + safe(error?.message || error?.name));
  }
  try {
    const query = new URLSearchParams({ input_token: token, access_token: token });
    const { data } = await get(GRAPH + '/debug_token?' + query.toString());
    if (!data || typeof data !== 'object') throw new Error('không có dữ liệu token');
    const scopes = Array.isArray(data.scopes) ? data.scopes.map((x) => safe(x)) : [];
    log('Loại token: ' + safe(data.type || 'không rõ'));
    log('is_valid: ' + String(data.is_valid === true));
    log('expires_at: ' + time(data.expires_at));
    log('data_access_expires_at: ' + time(data.data_access_expires_at));
    log('Quyền (scopes): ' + (scopes.length ? scopes.join(', ') : '(không có)'));
    log('pages_manage_posts: ' + (scopes.includes('pages_manage_posts') ? 'CÓ' : 'THIẾU'));
    if (data.error) log('Lỗi token: ' + safe(data.error.message || data.error.code));
  } catch (error) {
    log('Không kiểm tra được debug_token, bỏ qua bước này: ' + safe(error?.message || error?.name));
  }
  log('---------------------------------------');
}

async function preparePost({ catalog, snapshot, state, today, slot, forced = '', rewrite = null }) {
  const pickState = selectionState(state);
  if (forced && (!DRY || !Object.prototype.hasOwnProperty.call(THEME_LABELS, forced))) {
    log('Bỏ qua chủ đề chỉ định "' + forced.replace(/[^\w-]/g, '') + '": chỉ dùng khi chạy thử và phải là chủ đề hợp lệ.');
  }
  let theme = forced && DRY && Object.prototype.hasOwnProperty.call(THEME_LABELS, forced) ? forced : slotTheme(today, slot);
  if (!(forced && DRY && Object.prototype.hasOwnProperty.call(THEME_LABELS, forced)) && slot === 'noon') {
    const { dealBySku } = await import(path.join(ROOT, 'server', 'deals.js'));
    if (hasPendingVizaLandings({ landings: snapshot?.landings, products: catalog.products || [], deals: dealBySku(catalog) }, pickState, today)) {
      theme = 'landing';
      log('Vẫn còn trang bán Viza Food chưa đăng: đăng trang bán hằng ngày.');
    }
  }
  let facts = null;
  let landingReach = null;
  if (theme === 'landing') {
    const { dealBySku } = await import(path.join(ROOT, 'server', 'deals.js'));
    const candidates = landingCandidates({ landings: snapshot?.landings, products: catalog.products || [], deals: dealBySku(catalog) }, pickState, today);
    const picked = await pickLiveLanding(candidates, { log });
    if (picked) {
      facts = picked.facts;
      landingReach = picked.reach;
      log('Trang bán công khai: ' + facts.url + ' – HTTP 200');
    } else if (forced && DRY && forced === 'landing') {
      log('::error::Không có trang bán công khai nào phù hợp để chạy thử.');
      return { error: true };
    } else {
      theme = 'san-pham';
      log('Không có trang bán công khai phù hợp. Dùng chủ đề thường: ' + THEME_LABELS[theme]);
    }
  }
  if (!(forced && DRY && Object.prototype.hasOwnProperty.call(THEME_LABELS, forced)) && storyDue(pickState, today, slot)) {
    theme = 'cau-chuyen';
  }
  if (theme === 'cau-chuyen' && !chooseProduct(theme, catalog.products || [], pickState, today) && !(forced && DRY && forced === 'cau-chuyen')) {
    theme = slotTheme(today, slot);
    log('Không có sản phẩm phù hợp để kể chuyện. Dùng chủ đề thường: ' + THEME_LABELS[theme]);
  }
  if (themeUsedToday(pickState, today, theme)) {
    if (!DRY) {
      log('Chủ đề ' + THEME_LABELS[theme] + ' đã đăng hôm nay, không đăng lại.');
      return null;
    }
    log('Lưu ý: chủ đề này đã đăng hôm nay.');
  }
  if (!facts) {
    const product = chooseProduct(theme, catalog.products || [], pickState, today);
    if (!product) {
      log('Không tìm được sản phẩm còn bán phù hợp. Bỏ qua hôm nay.');
      return null;
    }
    facts = productFacts(product);
  }
  if (theme === 'cau-chuyen') facts = { ...facts, story: chooseStory(pickState, today) };
  if (rewrite?.story && theme === 'cau-chuyen') {
    const styles = STORY_STYLES.map((x) => x.id);
    const i = Math.max(0, styles.indexOf(rewrite.story.style));
    facts.story = { ...facts.story, style: styles[(i + 1) % styles.length] };
  }
  log(`Chủ đề: ${THEME_LABELS[theme]} (${theme})`);
  if (theme === 'cau-chuyen') log('Lối kể chuyện: ' + facts.story.style + ' – kiểu mở đầu: ' + facts.story.opener);
  log(`Sản phẩm: ${facts.name} – ${facts.weight} – ${facts.priceText}${facts.compareText ? ' (giá gốc ' + facts.compareText + ', ' + facts.promoLabel + ')' : ''}`);

  const recent = recentOpeners(pickState);
  if (rewrite?.opener) recent.push(rewrite.opener);
  const gem = await writeWithGemini({ apiKey: (process.env.GEMINI_API_KEY || '').trim(), model: MODEL, theme, facts, dateStr: today, recent, slot, seasonal: true, seasonRecent: recentSeasonal(state) });
  const baseCaption = gem.caption || variedTemplateCaption(theme, facts, today, recent, slot);
  const seasonal = addSeasonalGreeting(baseCaption, { dateStr: today, slot, theme, facts, generated: gem.greeting || '', recent: recentSeasonal(state), validate: (g) => bannedClaim(g, facts || {}) || slotCaptionProblem(g, slot, facts, theme) });
  const caption = seasonal.caption;
  log(gem.caption ? `Caption: Gemini (${MODEL})` : `Caption: mẫu có sẵn (${gem.reason})`);

  const image = facts.image;
  if (!image) {
    log('Sản phẩm không có ảnh. Bỏ qua hôm nay.');
    return null;
  }
  const reach = landingReach || await imageReachable(image.url);
  log(`Ảnh: ${image.url} – HTTP ${reach.status} ${reach.type}${image.convert ? ' (WebP: sẽ đổi sang JPEG trước khi đăng)' : ''}`);

  log('----- CAPTION -----');
  log(caption);
  log('-------------------');
  log('Link: ' + facts.url);

  return { theme, facts, caption, image, reach, landingReach, seasonalGreeting: seasonal.greeting };
}


async function pollTelegram(state, { rewriteDraft } = {}) {
  const cfg = telegramConfig();
  if (!cfg.enabled) {
    log('Chưa có TELEGRAM_BOT_TOKEN hoặc TELEGRAM_CHAT_ID nên không đọc nút duyệt.');
    return { changed: false, blocked: true };
  }
  try {
    if (await webhookBlocksPolling(cfg.token)) {
      log('::warning::Bot Telegram đang có webhook nên không đọc được nút duyệt bằng getUpdates. Không xoá webhook.');
      return { changed: false, blocked: true };
    }
  } catch (error) {
    log('Không kiểm tra được webhook Telegram: ' + (error?.message || 'lỗi'));
  }
  let changed = false;
  let offset = Number.isInteger(state.telegramOffset) ? state.telegramOffset : undefined;
  for (let page = 0; page < 5; page++) {
    let updates;
    try {
      updates = await telegramCall(cfg.token, 'getUpdates', {
        timeout: 0,
        limit: 50,
        allowed_updates: ['callback_query'],
        ...(offset ? { offset } : {}),
      });
    } catch (error) {
      log('Không đọc được Telegram: ' + (error?.message || 'lỗi'));
      return { changed, blocked: true };
    }
    if (!Array.isArray(updates) || !updates.length) break;
    for (const update of updates) {
      offset = update.update_id + 1;
      state.telegramOffset = offset;
      changed = true;
      const cb = update.callback_query;
      if (!cb) continue;
      const chatId = cb.message?.chat?.id ?? cb.from?.id;
      if (!isOwnerChat(chatId, cfg.chatIds)) continue;
      const parsed = callbackAction(cb.data);
      if (!parsed) {
        await telegramCall(cfg.token, 'answerCallbackQuery', { callback_query_id: cb.id, text: 'Nút không hợp lệ.' }).catch(() => {});
        continue;
      }
      const result = applyCallback(state, { ...parsed, now: new Date() });
      const draft = result.draft;
      let note = 'Đã ghi nhận.';
      if (result.reason === 'approved') note = 'Đã duyệt';
      else if (result.reason === 'rejected') note = 'Đã bỏ';
      else if (result.reason === 'rewrite') note = 'Đang viết lại';
      else if (result.reason === 'superseded') note = 'Bản này đã được thay.';
      else if (result.reason === 'posted') note = 'Bài đã đăng.';
      else if (result.reason === 'expired') note = 'Bản nháp đã hết hạn.';
      else if (result.reason === 'missing') note = 'Không thấy bản nháp.';
      await telegramCall(cfg.token, 'answerCallbackQuery', { callback_query_id: cb.id, text: note }).catch(() => {});
      if (result.ok && result.reason === 'rewrite' && rewriteDraft) {
        await rewriteDraft(draft);
      } else if (draft && cb.message) {
        await showDraftStatus(cfg, draft, cb.message);
      }
    }
    if (updates.length < 50) break;
  }
  return { changed, blocked: false };
}

async function showDraftStatus(cfg, draft, message) {
  const link = draft.fbPostId ? 'https://www.facebook.com/' + draft.fbPostId : '';
  const label = statusLabel(draft.status, link);
  const text = draftMessage(draft, SLOT_LABELS[draft.slot]) + '\n\nTrạng thái: ' + label;
  const chatId = message.chat.id;
  const messageId = message.message_id;
  const keyboard = draft.status === 'approved'
    ? { inline_keyboard: [draftKeyboard(draft.id).inline_keyboard[0].filter((b) => !b.callback_data.startsWith('mq:a:'))] }
    : { inline_keyboard: [] };
  try {
    if (message.photo) {
      await telegramCall(cfg.token, 'editMessageCaption', {
        chat_id: chatId,
        message_id: messageId,
        caption: text.slice(0, 1000),
        reply_markup: keyboard,
      });
    } else {
      await telegramCall(cfg.token, 'editMessageText', {
        chat_id: chatId,
        message_id: messageId,
        text: text.slice(0, 3900),
        reply_markup: keyboard,
        disable_web_page_preview: true,
      });
    }
  } catch (error) {
    log('Không sửa được tin Telegram: ' + (error?.message || 'lỗi'));
  }
}

function makeDraftId(dateStr, slot, version) {
  return dateStr.replaceAll('-', '') + '-' + slot + '-' + version;
}

async function sendDraft(draft) {
  const cfg = telegramConfig();
  if (!cfg.enabled) {
    log('Chưa có secret Telegram nên không gửi bản nháp.');
    return false;
  }
  const text = draftMessage(draft, SLOT_LABELS[draft.slot]);
  const keyboard = draftKeyboard(draft.id);
  let sent = null;
  for (const chatId of cfg.chatIds) {
    try {
      let photoSent = false;
      if (draft.imageUrl && text.length <= 1000) {
        try {
          sent = await telegramCall(cfg.token, 'sendPhoto', {
            chat_id: chatId,
            photo: draft.imageUrl,
            caption: text.slice(0, 1024),
            reply_markup: keyboard,
          });
          draft.telegramKind = 'photo';
          photoSent = true;
        } catch (error) {
          log('Không gửi được ảnh xem trước, gửi bản nháp dạng chữ.');
        }
      }
      if (!photoSent) {
        if (draft.imageUrl) {
          await telegramCall(cfg.token, 'sendPhoto', { chat_id: chatId, photo: draft.imageUrl }).catch(() => null);
        }
        sent = await telegramCall(cfg.token, 'sendMessage', {
          chat_id: chatId,
          text,
          reply_markup: keyboard,
          disable_web_page_preview: false,
        });
        draft.telegramKind = 'text';
      }
      draft.telegramChatIndex = cfg.chatIds.indexOf(chatId);
      draft.telegramMessageId = sent?.message_id;
    } catch (error) {
      log('Không gửi được bản nháp Telegram: ' + (error?.message || 'lỗi'));
      return false;
    }
  }
  draft.sentAt = new Date().toISOString();
  draft.status = 'pending';
  return true;
}

function storeDraft(state, { date, slot, prepared, version }) {
  const facts = prepared.facts;
  const draft = {
    id: makeDraftId(date, slot, version),
    date,
    slot,
    version,
    theme: prepared.theme,
    themeLabel: THEME_LABELS[prepared.theme] || prepared.theme,
    productId: facts.id,
    sku: facts.sku,
    productName: facts.name,
    caption: prepared.caption,
    imageUrl: prepared.image?.url || facts.image?.url || '',
    imagePath: prepared.image?.path || facts.image?.path || '',
    imageConvert: Boolean(prepared.image?.convert || facts.image?.convert),
    link: facts.url,
    facts,
    landingSlug: facts.landingSlug,
    landingId: facts.landingId,
    opener: openerOf(prepared.caption),
    ...(prepared.seasonalGreeting ? { seasonalGreeting: prepared.seasonalGreeting } : {}),
    status: 'pending',
    createdAt: new Date().toISOString(),
    ...storyStateFields(facts),
  };
  state.drafts = state.drafts || [];
  state.drafts.push(draft);
  return draft;
}

async function publishDraft(draft, { catalog, mediaDir, state }) {
  const pageId = (process.env.FB_PAGE_ID || '').trim();
  const token = (process.env.FB_PAGE_ACCESS_TOKEN || '').trim();
  if (!pageId || !token) {
    log('Thiếu secret Facebook, không đăng.');
    return false;
  }
  const facts = draft.facts || {};
  const image = facts.image || { url: draft.imageUrl, path: draft.imagePath, convert: draft.imageConvert };
  if (!image?.url) {
    log('Bản nháp không có ảnh, không đăng.');
    return false;
  }
  const reach = await imageReachable(image.url);
  if (!reach.ok) {
    log('::warning::Ảnh không tải được, không đăng bản nháp ' + draft.id);
    return false;
  }
  let jpegBytes = null;
  if (image.convert && image.remote) {
    const downloaded = await fetch(image.url, { signal: AbortSignal.timeout(30000) });
    if (!downloaded.ok) return false;
    const sharp = (await import('sharp')).default;
    jpegBytes = await sharp(Buffer.from(await downloaded.arrayBuffer())).flatten({ background: '#ffffff' }).jpeg({ quality: 88 }).toBuffer();
  } else if (image.convert) {
    const file = localImagePath(image.path, mediaDir);
    if (!file || !fs.existsSync(file)) {
      log('::warning::Không thấy file ảnh WebP. Không đăng.');
      return false;
    }
    const sharp = (await import('sharp')).default;
    jpegBytes = await sharp(file).flatten({ background: '#ffffff' }).jpeg({ quality: 88 }).toBuffer();
  }
  const postId = await publishWithMessenger({
    graph: GRAPH, pageId, token, caption: draft.caption, link: draft.link || facts.url,
    postPhoto: (caption) => postPhoto({ pageId, token, caption, imageUrl: image.url, jpegBytes }), log,
  });
  draft.status = 'posted';
  draft.fbPostId = postId;
  draft.postedAt = new Date().toISOString();
  state.posts.push({
    date: draft.date,
    slot: draft.slot,
    theme: draft.theme,
    opener: draft.opener || openerOf(draft.caption),
    ...(draft.seasonalGreeting ? { seasonalGreeting: draft.seasonalGreeting } : {}),
    productId: draft.productId,
    sku: draft.sku,
    ...(draft.landingSlug ? { landingId: draft.landingId, landingSlug: draft.landingSlug } : {}),
    fbPostId: postId,
    at: new Date().toISOString(),
    ...(draft.storyStyle ? { storyStyle: draft.storyStyle, storyOpener: draft.storyOpener, storyFruit: draft.storyFruit, storyNextGap: draft.storyNextGap } : {}),
  });
  log('Đã đăng lên Fanpage. Mã bài: ' + postId);
  const cfg = telegramConfig();
  if (cfg.enabled && draft.telegramMessageId && cfg.chatIds[draft.telegramChatIndex || 0]) {
    await showDraftStatus(cfg, draft, {
      chat: { id: cfg.chatIds[draft.telegramChatIndex || 0] },
      message_id: draft.telegramMessageId,
      photo: draft.telegramKind === 'photo' ? [{}] : undefined,
    });
  }
  return true;
}

async function rewriteDraft(state, draft, ctx) {
  const previous = (state.drafts || []).filter((d) => d.date === draft.date && d.slot === draft.slot);
  const version = Math.max(0, ...previous.map((d) => d.version || 0)) + 1;
  for (const item of previous) {
    if (item.status !== 'posted') item.status = 'superseded';
  }
  const prepared = await preparePost({
    catalog: ctx.catalog,
    snapshot: ctx.snapshot,
    state,
    today: draft.date,
    slot: draft.slot,
    rewrite: { opener: draft.opener, story: draft.facts?.story },
  });
  if (!prepared || prepared.error) {
    draft.status = 'pending';
    log('Không viết lại được bản nháp.');
    return;
  }
  const next = storeDraft(state, { date: draft.date, slot: draft.slot, prepared, version });
  const ok = await sendDraft(next);
  if (!ok) {
    next.status = 'superseded';
    draft.status = 'pending';
    log('Bản viết lại chưa gửi được Telegram, giữ bản trước.');
  }
  const cfg = telegramConfig();
  if (cfg.enabled && draft.telegramMessageId) {
    await showDraftStatus(cfg, draft, {
      chat: { id: cfg.chatIds[draft.telegramChatIndex || 0] },
      message_id: draft.telegramMessageId,
      photo: draft.telegramKind === 'photo' ? [{}] : undefined,
    });
  }
}

async function weeklyPlan({ catalog, snapshot, state, today }) {
  const start = mondayOfNextWeek(today);
  const lines = ['Kế hoạch Fanpage Mộc Quả tuần ' + start];
  const sim = selectionState(state);
  sim.posts = [...(sim.posts || [])];
  for (const date of nextDates(start, 7)) {
    for (const slot of ['morning', 'noon', 'evening']) {
      let theme = slotTheme(date, slot);
      if (slot === 'noon') {
        const { dealBySku } = await import(path.join(ROOT, 'server', 'deals.js'));
        if (hasPendingVizaLandings({ landings: snapshot?.landings, products: catalog.products || [], deals: dealBySku(catalog) }, sim, date)) theme = 'landing';
        else if (theme === 'landing') {
          const candidates = landingCandidates({ landings: snapshot?.landings, products: catalog.products || [], deals: dealBySku(catalog) }, sim, date);
          if (!candidates.length) theme = 'san-pham';
        }
      }
      if (storyDue(sim, date, slot)) theme = 'cau-chuyen';
      let name = '';
      if (theme === 'landing') {
        const { dealBySku } = await import(path.join(ROOT, 'server', 'deals.js'));
        const candidates = landingCandidates({ landings: snapshot?.landings, products: catalog.products || [], deals: dealBySku(catalog) }, sim, date);
        const picked = candidates[0];
        name = picked ? picked.name : '';
        if (picked) sim.posts.push({ date, slot, theme, productId: picked.id, landingSlug: picked.landingSlug, landingId: picked.landingId });
      } else {
        const product = chooseProduct(theme, catalog.products || [], sim, date);
        name = product?.name || '';
        if (product) {
          const story = theme === 'cau-chuyen' ? chooseStory(sim, date) : null;
          sim.posts.push({ date, slot, theme, productId: product.id, ...(story ? { storyStyle: story.style, storyOpener: story.opener, storyFruit: product.name, storyNextGap: story.nextGap } : {}) });
        }
      }
      lines.push(date + ' ' + SLOT_TIME[slot] + ' · ' + (THEME_LABELS[theme] || theme) + (name ? ' · ' + name : ''));
    }
  }
  lines.push('Đây là kế hoạch dự kiến. Mỗi bài vẫn gửi bản nháp trước giờ đăng để anh duyệt hoặc bỏ.');
  return lines.join('\n');
}

function slotInstantSafe(draft) {
  const mins = { morning: 8 * 60 + 30, noon: 11 * 60 + 30, evening: 20 * 60 }[draft.slot] || 0;
  const hh = String(Math.floor(mins / 60)).padStart(2, '0');
  const mm = String(mins % 60).padStart(2, '0');
  return Date.parse(draft.date + 'T' + hh + ':' + mm + ':00+07:00');
}

async function publishMessage(today) {
  const pageId = (process.env.FB_PAGE_ID || '').trim();
  const token = (process.env.FB_PAGE_ACCESS_TOKEN || '').trim();
  const safe = (value) => {
    let out = String(value || '');
    for (const secret of [token, process.env.TELEGRAM_BOT_TOKEN || ''].filter(Boolean)) out = out.split(secret).join('***');
    return out.slice(0, 400);
  };
  const custom = String(process.env.FB_MESSAGE_TEXT || '').trim();
  const caption = custom || NEWYEAR_MESSAGE;
  const key = messageKey(custom);
  if (caption.length > 5000) {
    log('::error::Thông điệp quá dài.');
    return 1;
  }
  log('Chế độ: message – thông điệp riêng, không dùng khung giờ đăng tự động.');
  log('----- CAPTION -----');
  log(caption);
  log('-------------------');
  if (DRY) {
    log('Chạy thử xong: không đăng lên Facebook, không ghi lịch sử.');
    return 0;
  }
  if (process.env.GITHUB_EVENT_NAME !== 'workflow_dispatch') {
    log('::error::Thông điệp riêng chỉ được đăng khi chạy tay workflow.');
    return 1;
  }
  if (!pageId || !token || pageId !== '1441431622387090') {
    log('::error::Thiếu secret Facebook hoặc FB_PAGE_ID không phải trang Mộc Quả.');
    return 1;
  }

  // Đọc lịch sử trực tiếp; nếu không đọc được thì dừng để không đăng trùng hoặc ghi đè lịch sử.
  let state;
  try {
    if (!fetchBranch(CATALOG_BRANCH) || !fetchBranch(STATE_BRANCH)) throw new Error('không đọc được nhánh dữ liệu');
    const store = JSON.parse(showFile(CATALOG_BRANCH, 'store.json').toString('utf8'));
    if (store?.fbAutoPost !== true) throw new Error('công tắc tự đăng Fanpage trong admin đang tắt');
    state = normalizeState(JSON.parse(showFile(STATE_BRANCH, STATE_FILE).toString('utf8')));
  } catch (error) {
    log('::error::Không đăng thông điệp: ' + safe(error?.message || error));
    return 1;
  }
  state.messages = Array.isArray(state.messages) ? state.messages : [];
  const existing = state.messages.find((m) => m && m.key === key);
  if (existing) {
    if (existing.status === 'posted') {
      log('Thông điệp này đã đăng, không đăng lại. Link: ' + existing.permalink);
      return 0;
    }
    log('::error::Lần đăng trước của thông điệp này chưa rõ kết quả. Kiểm tra Fanpage trước khi xử lý tiếp.');
    return 1;
  }

  const entry = { key, date: today, theme: 'thong-diep', status: 'publishing', caption, runId: process.env.GITHUB_RUN_ID || '', at: new Date().toISOString() };
  state.messages.push(entry);
  if (!saveState(state)) {
    log('::error::Chưa ghi được lịch sử nên không đăng thông điệp.');
    return 1;
  }

  let res;
  let data;
  try {
    res = await fetch(GRAPH + '/' + encodeURIComponent(pageId) + '/feed', {
      method: 'POST',
      headers: { authorization: 'Bearer ' + token, 'content-type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({ message: caption }),
      signal: AbortSignal.timeout(60000),
    });
    data = await res.json().catch(() => ({}));
  } catch (error) {
    log('::error::Chưa rõ Facebook đã đăng thông điệp hay chưa: ' + safe(error?.message || error?.name));
    return 1;
  }
  if (!res.ok || data.error || !data.id) {
    log('::error::Facebook từ chối thông điệp: ' + safe(data?.error?.message || ('HTTP ' + res.status)));
    // Chỉ cho phép thử lại khi Facebook từ chối rõ ràng.
    if (res.status >= 400 && res.status < 500 && data.error) {
      state.messages = state.messages.filter((m) => m !== entry);
      saveState(state);
    }
    return 1;
  }

  entry.status = 'posted';
  entry.fbPostId = data.id;
  entry.at = new Date().toISOString();
  entry.permalink = 'https://www.facebook.com/' + data.id;
  let saved = saveState(state);
  try {
    const check = await fetch(GRAPH + '/' + encodeURIComponent(data.id) + '?fields=permalink_url', {
      headers: { authorization: 'Bearer ' + token },
      signal: AbortSignal.timeout(20000),
    });
    const info = await check.json().catch(() => ({}));
    if (check.ok && typeof info.permalink_url === 'string' && /^https:\/\/(www\.)?facebook\.com\//.test(info.permalink_url)) {
      entry.permalink = info.permalink_url;
      saved = saveState(state) && saved;
    }
  } catch {
    log('::warning::Không đọc được permalink, dùng link từ mã bài.');
  }
  log('Đã đăng thông điệp lên Fanpage. Mã bài: ' + data.id);
  log('Link bài đăng: ' + entry.permalink);
  if (process.env.GITHUB_STEP_SUMMARY) {
    try { fs.appendFileSync(process.env.GITHUB_STEP_SUMMARY, 'Đã đăng thông điệp Fanpage Mộc Quả: ' + entry.permalink + '\n'); } catch { /* bỏ qua */ }
  }

  const cfg = telegramConfig();
  if (cfg.enabled) {
    for (const chatId of cfg.chatIds) {
      try {
        await telegramCall(cfg.token, 'sendMessage', {
          chat_id: chatId,
          text: (custom ? 'Đã đăng thông điệp lên Fanpage Mộc Quả: ' : 'Đã đăng lời chúc năm mới 2027 lên Fanpage Mộc Quả: ') + entry.permalink,
          disable_web_page_preview: true,
        });
        log('Đã gửi thông báo Telegram.');
      } catch (error) {
        log('::warning::Bài đã đăng nhưng chưa gửi được Telegram: ' + safe(error?.message || error));
      }
    }
  } else {
    log('::warning::Bài đã đăng nhưng chưa cấu hình Telegram.');
  }
  return saved ? 0 : 1;
}


// ---- Khuyến mãi dịp lễ: nhắc Telegram + bài chúc dịp lễ (kèm lượt sáng 07:45 / 08:30) ----
function holidayTelegram() {
  const token = (process.env.MOCQUA_TELEGRAM_BOT_TOKEN || process.env.TELEGRAM_BOT_TOKEN || '').trim();
  const chatIds = String(process.env.MOCQUA_TELEGRAM_CHAT_ID || process.env.TELEGRAM_CHAT_ID || '').split(',').map((s) => s.trim()).filter(Boolean);
  return { token, chatIds, enabled: Boolean(token && chatIds.length) };
}

async function sendTelegramPhotoBytes(token, chatId, bytes, caption, keyboard) {
  const form = new FormData();
  form.set('chat_id', String(chatId));
  form.set('photo', new Blob([bytes], { type: 'image/jpeg' }), 'thiep-chuc.jpg');
  if (caption) form.set('caption', caption.slice(0, 1024));
  if (keyboard) form.set('reply_markup', JSON.stringify(keyboard));
  const res = await fetch('https://api.telegram.org/bot' + token + '/sendPhoto', { method: 'POST', body: form, signal: AbortSignal.timeout(60000) });
  const data = await res.json().catch(() => ({}));
  if (!res.ok || data.ok === false) throw new Error('Telegram không nhận ảnh: HTTP ' + res.status);
  return data.result;
}

function holidaySaved(snapshot) {
  return readHolidaySettings({ holidayPromo: snapshot?.holidayPromo && typeof snapshot.holidayPromo === 'object' ? snapshot.holidayPromo : {} });
}

// Nhắc một lần cho mỗi dịp, ghi vào state.holidayReminders.
async function holidayReminders(state, snapshot, day) {
  const due = remindersDue(day, holidaySaved(snapshot), state);
  if (!due.length) return false;
  const cfg = holidayTelegram();
  if (!cfg.enabled) {
    log('Chưa có Telegram để nhắc khuyến mãi dịp lễ.');
    return false;
  }
  let changed = false;
  for (const c of due) {
    let ok = true;
    for (const chatId of cfg.chatIds) {
      try {
        await telegramCall(cfg.token, 'sendMessage', { chat_id: chatId, text: reminderText(c, day), disable_web_page_preview: true });
      } catch (error) {
        ok = false;
        log('Chưa gửi được nhắc dịp lễ: ' + String(error?.message || 'lỗi').split(cfg.token).join('***'));
      }
    }
    if (ok) {
      state.holidayReminders = { ...(state.holidayReminders || {}), [c.id]: new Date().toISOString() };
      changed = true;
      log('Đã nhắc khuyến mãi dịp lễ: ' + c.name);
    }
  }
  return changed;
}

function greetingDraftText(draft) {
  return [
    'Bản nháp bài chúc dịp lễ – Fanpage Mộc Quả',
    'Đăng lúc 08:30 · ' + draft.date,
    '',
    draft.caption || '',
    '',
    'Không phản hồi sau 45 phút bài sẽ tự đăng.',
    'Bấm ❌ Bỏ để không đăng. Bấm ✅ Duyệt để đăng đúng giờ.',
  ].join('\n');
}

async function sendGreetingDraft(draft, bytes) {
  const cfg = telegramConfig();
  if (!cfg.enabled) return false;
  const keyboard = { inline_keyboard: [draftKeyboard(draft.id).inline_keyboard[0].filter((b) => !b.callback_data.startsWith('mq:w:'))] };
  for (const chatId of cfg.chatIds) {
    try {
      const sent = await sendTelegramPhotoBytes(cfg.token, chatId, bytes, greetingDraftText(draft), keyboard);
      draft.telegramKind = 'photo';
      draft.telegramChatIndex = cfg.chatIds.indexOf(chatId);
      draft.telegramMessageId = sent?.message_id;
    } catch (error) {
      log('Chưa gửi được bản nháp bài chúc: ' + (error?.message || 'lỗi'));
      return false;
    }
  }
  draft.sentAt = new Date().toISOString();
  draft.status = 'pending';
  return true;
}

// Lượt soạn nháp sáng: ngày chính của một dịp thì gửi thêm bản nháp bài chúc (không kèm sản phẩm).
async function holidayGreetingDraft(state, snapshot, day) {
  const c = greetingDue(day, holidaySaved(snapshot));
  if (!c) return false;
  const existing = latestDraft(state, day, GREETING_SLOT);
  if (existing) {
    log('Đã có bản nháp bài chúc cho ' + c.name + ', không gửi trùng.');
    return false;
  }
  const version = (state.drafts || []).filter((d) => d.date === day && d.slot === GREETING_SLOT).length + 1;
  const draft = {
    id: greetingDraftId(day, version),
    date: day,
    slot: GREETING_SLOT,
    version,
    theme: 'loi-chuc',
    themeLabel: 'Lời chúc ' + c.name,
    holidayId: c.id,
    productId: '',
    productName: '',
    caption: withMessengerLine(greetingCaption(c)),
    status: 'pending',
    createdAt: new Date().toISOString(),
  };
  state.drafts = state.drafts || [];
  state.drafts.push(draft);
  const bytes = await renderGreetingCard(c);
  const sent = await sendGreetingDraft(draft, bytes);
  if (!sent) draft.status = 'superseded';
  log(sent ? 'Đã gửi bản nháp bài chúc ' + c.name + '.' : 'Chưa gửi được bản nháp bài chúc ' + c.name + '.');
  return true;
}

// Lượt đăng sáng: đăng bài chúc nếu đã duyệt hoặc không bị bỏ.
async function holidayGreetingPublish(state, day, { telegramBlocked, startedAt }) {
  const draft = latestDraft(state, day, GREETING_SLOT);
  if (!draft || draft.status === 'posted') return false;
  if ((state.posts || []).some((p) => p.date === day && p.slot === GREETING_SLOT)) return false;
  if (telegramBlocked) {
    log('Không đọc được nút Telegram, chưa đăng bài chúc.');
    return false;
  }
  if (draftDecision(draft) === 'rejected') {
    log('Bài chúc đã bị bỏ, không đăng.');
    return false;
  }
  const asMorning = { ...draft, slot: 'morning' };
  if (!shouldPublish(asMorning, startedAt)) return false;
  if (waitingForApproval(state, asMorning, Date.now())) return false;
  const pageId = (process.env.FB_PAGE_ID || '').trim();
  const token = (process.env.FB_PAGE_ACCESS_TOKEN || '').trim();
  if (!pageId || !token || pageId !== '1441431622387090') {
    log('Thiếu secret Facebook hoặc sai trang, không đăng bài chúc.');
    return false;
  }
  const occ = findOccurrence(draft.holidayId);
  if (!occ) return false;
  const bytes = await renderGreetingCard(occurrenceConfig(occ, {}));
  const postId = await postPhoto({ pageId, token, caption: withMessengerLine(draft.caption), jpegBytes: bytes });
  draft.status = 'posted';
  draft.fbPostId = postId;
  draft.postedAt = new Date().toISOString();
  state.posts.push({ date: day, slot: GREETING_SLOT, theme: 'loi-chuc', holidayId: draft.holidayId, fbPostId: postId, at: new Date().toISOString() });
  log('Đã đăng bài chúc ' + occ.name + ' lên Fanpage. Mã bài: ' + postId);
  const cfg = telegramConfig();
  if (cfg.enabled && draft.telegramMessageId && cfg.chatIds[draft.telegramChatIndex || 0]) {
    await showDraftStatus(cfg, draft, { chat: { id: cfg.chatIds[draft.telegramChatIndex || 0] }, message_id: draft.telegramMessageId, photo: draft.telegramKind === 'photo' ? [{}] : undefined }).catch(() => {});
  }
  return true;
}
// ---- hết phần dịp lễ ----

function morningDraftRun(startedAt) {
  const scheduled = (process.env.FB_SCHEDULE || '').trim();
  if (scheduled) return DRAFT_CRONS[scheduled] === 'morning';
  if ((process.env.FB_MODE || '').trim() !== 'draft') return false;
  const slot = (process.env.FB_SLOT || '').trim();
  return slot === 'morning' || !slot || slot === 'auto';
}

async function holidayMorningReminder(snapshot, today, startedAt) {
  if (DRY || !morningDraftRun(startedAt)) return;
  try {
    const st = readState();
    if (await holidayReminders(st, snapshot, today)) saveState(st);
  } catch (error) {
    log('Nhắc dịp lễ lỗi, bỏ qua: ' + (error?.message || 'lỗi'));
  }
}

function automaticExpired(t, now) {
  return t.slot === 'evening' ? now >= endsAt(t) : dateVN(now) !== t.date;
}

function waitingForApproval(state, draft, now) {
  if (draft.status === 'approved') return false;
  const first = (state.drafts || [])
    .filter((d) => d && d.date === draft.date && d.slot === draft.slot && d.sentAt)
    .slice().sort((a, b) => (a.version || 0) - (b.version || 0))[0] || draft;
  const sent = Date.parse(first.sentAt || draft.sentAt || '');
  const target = { date: draft.date, slot: draft.slot };
  return Number.isFinite(sent) && sent > draftAt(target) + 5 * 60000 && now < sent + 45 * 60000;
}

async function main() {
  const startedAt = new Date();
  const initialSchedule = (process.env.FB_SCHEDULE || '').trim();
  const explicitDate = (process.env.FB_TARGET_DATE || '').trim();
  let automatic = null;
  if (initialSchedule) {
    automatic = scheduledTarget(initialSchedule, startedAt);
  } else if (explicitDate) {
    automatic = { date: explicitDate, slot: (process.env.FB_SLOT || '').trim(), mode: (process.env.FB_MODE || '').trim() };
    if (!validTarget(automatic) || !['draft', 'post'].includes(automatic.mode)) {
      throw new Error('Ngày, khung giờ hoặc chế độ được chỉ định không hợp lệ.');
    }
  }
  const today = process.env.FB_DATE || automatic?.date || vnDate(startedAt);
  log(`Tự đăng bài Fanpage Mộc Quả – ngày ${today} (giờ VN)${DRY ? ' – CHẠY THỬ (dry run, không đăng)' : ''}`);

  if (!process.env.FB_SCHEDULE && (process.env.FB_MODE || '').trim() === 'message') return publishMessage(today);
  if (!process.env.FB_SCHEDULE && ['timer', 'check'].includes((process.env.FB_MODE || '').trim())) {
    log('Chế độ này không gửi nháp và không đăng bài.');
    return 0;
  }

  if (automatic && !DRY) {
    if (automaticExpired(automatic, startedAt.getTime())) {
      log('Lượt chạy quá hạn của khung ' + today + ' ' + automatic.slot + '. Bỏ qua, không chuyển sang ngày khác.');
      return 0;
    }
    if (explicitDate && !initialSchedule) {
      const due = automatic.mode === 'draft' ? draftAt(automatic) : postAt(automatic);
      if (startedAt.getTime() < due) {
        log('Chưa đến giờ của khung ' + today + ' ' + automatic.slot + '. Không làm gì.');
        return 0;
      }
    }
  }

  const { catalog, snapshot, mediaDir } = await loadCatalog();
  // Nhắc khuyến mãi dịp lễ: kèm lượt soạn nháp sáng, kể cả khi công tắc tự đăng đang tắt.
  await holidayMorningReminder(snapshot, today, startedAt);
  const enabled = snapshot?.fbAutoPost === true;
  log(`Công tắc "Tự đăng bài lên Facebook (Fanpage)" trong /admin: ${enabled ? 'BẬT' : 'TẮT'}`);
  if (!enabled && !DRY) {
    log('Công tắc đang TẮT nên không đăng bài. Bật trong /admin khi anh muốn bắt đầu tự đăng.');
    return 0;
  }
  if (!enabled && DRY) log('Công tắc đang TẮT: chạy thử vẫn soạn bài để xem trước, nhưng lịch tự động sẽ không đăng.');

  const pageId = (process.env.FB_PAGE_ID || '').trim();
  const token = (process.env.FB_PAGE_ACCESS_TOKEN || '').trim();

  if (DRY && pageId && token) await verifyFacebook({ pageId, token });

  const scheduled = (process.env.FB_SCHEDULE || '').trim();
  const forcedSlot = (process.env.FB_SLOT || '').trim();
  const modeInfo = resolveMode({
    scheduled,
    forcedMode: (process.env.FB_MODE || '').trim(),
    forcedSlot,
    now: startedAt,
  });
  const draftSchedule = Boolean(scheduled && DRAFT_CRONS[scheduled]);
  const slot = modeInfo.slot || resolveSlot({ forced: forcedSlot, scheduled: draftSchedule ? '' : scheduled, now: startedAt });
  log('Chế độ: ' + modeInfo.mode);
  log('Khung giờ: ' + SLOT_LABELS[slot] + ' (' + slot + ')');

  let state;
  if (automatic && !DRY && !process.env.FB_STATE_FILE) {
    if (!fetchBranch(STATE_BRANCH)) throw new Error('Không đọc được lịch sử đăng bài; dừng để tránh đăng trùng.');
    const raw = showFile(STATE_BRANCH, STATE_FILE);
    if (!raw) throw new Error('Thiếu lịch sử đăng bài; dừng để tránh đăng trùng.');
    state = normalizeState(JSON.parse(raw.toString('utf8')));
  } else {
    state = readState();
  }
  expireDrafts(state, startedAt);
  const ctx = { catalog, snapshot, mediaDir };
  let telegramBlocked = false;
  if (!DRY) {
    const polled = await pollTelegram(state, { rewriteDraft: (draft) => rewriteDraft(state, draft, ctx) });
    telegramBlocked = Boolean(polled?.blocked);
  }

  if (modeInfo.mode === 'draft' && !DRY && slot === 'morning') {
    try {
      if (await holidayGreetingDraft(state, snapshot, today)) saveState(state);
    } catch (error) {
      log('Bài chúc dịp lễ lỗi, bỏ qua: ' + (error?.message || 'lỗi'));
    }
  }

  if (modeInfo.mode === 'draft' && !DRY) {
    if (postedInSlot(state, today, slot)) {
      log('Khung giờ này đã đăng, không soạn nháp.');
      saveState(state);
      return 0;
    }
    const existing = latestDraft(state, today, slot);
    if (existing && ((existing.sentAt && existing.status !== 'rejected') || (automatic && ['rejected', 'expired', 'posted'].includes(existing.status)))) {
      log('Đã có bản nháp cho khung này, không gửi trùng.');
      saveState(state);
      return 0;
    }
    const prepared = await preparePost({ catalog, snapshot, state, today, slot });
    if (!prepared || prepared.error) {
      saveState(state);
      return 0;
    }
    const version = (state.drafts || []).filter((d) => d.date === today && d.slot === slot).length + 1;
    const draft = storeDraft(state, { date: today, slot, prepared, version });
    const sent = await sendDraft(draft);
    log(sent ? 'Đã gửi bản nháp Telegram.' : 'Chưa gửi được bản nháp Telegram.');
    if ((automatic ? new Date(today + 'T00:00:00Z').getUTCDay() : vnParts(startedAt).weekday) === 0 && slot === 'evening' && state.weeklyPlanSent !== mondayOfNextWeek(today)) {
      const plan = await weeklyPlan({ catalog, snapshot, state, today });
      const cfg = telegramConfig();
      if (cfg.enabled) {
        for (const chatId of cfg.chatIds) {
          await telegramCall(cfg.token, 'sendMessage', { chat_id: chatId, text: plan, disable_web_page_preview: true });
        }
        state.weeklyPlanSent = mondayOfNextWeek(today);
        log('Đã gửi kế hoạch tuần.');
      }
    }
    saveState(state);
    return 0;
  }

  if (modeInfo.mode === 'test') {
    if (process.env.FB_TELEGRAM_TEST !== '1') {
      log('Chế độ thử không được phép gửi tin và không đăng Facebook.');
      return 0;
    }
    const tomorrow = nextDates(today, 2)[1];
    const testDate = !process.env.FB_DATE && Date.now() >= Date.parse(today + 'T' + SLOT_TIME[slot] + ':00+07:00') ? tomorrow : today;
    const prepared = await preparePost({ catalog, snapshot, state, today: testDate, slot });
    if (!prepared || prepared.error) return 1;
    const draft = storeDraft({ drafts: [] }, { date: testDate, slot, prepared, version: 1 });
    draft.id = 'test-' + draft.id;
    draft.test = true;
    const ok = await sendDraft(draft);
    log(ok ? 'Đã gửi một tin thử Telegram. Không đăng Facebook, không ghi lịch sử.' : 'Không gửi được tin thử Telegram.');
    return ok ? 0 : 1;
  }

  if (modeInfo.mode === 'plan' && !DRY) {
    const plan = await weeklyPlan({ catalog, snapshot, state, today });
    log(plan);
    const cfg = telegramConfig();
    if (cfg.enabled) {
      for (const chatId of cfg.chatIds) {
        await telegramCall(cfg.token, 'sendMessage', { chat_id: chatId, text: plan, disable_web_page_preview: true });
      }
    }
    saveState(state);
    return 0;
  }

  if (!DRY && modeInfo.mode === 'post' && slot === 'morning') {
    try {
      if (await holidayGreetingPublish(state, today, { telegramBlocked, startedAt })) saveState(state);
    } catch (error) {
      log('Đăng bài chúc dịp lễ lỗi, bỏ qua: ' + (error?.message || 'lỗi'));
    }
  }

  if (!DRY && modeInfo.mode === 'post' && (!pageId || !token)) {
    const missing = [!pageId && 'FB_PAGE_ID', !token && 'FB_PAGE_ACCESS_TOKEN'].filter(Boolean).join(', ');
    log('Chưa có secret ' + missing + ' trong GitHub. Không đăng bài.');
    saveState(state);
    return 0;
  }

  if (!DRY && modeInfo.mode === 'post' && telegramBlocked) {
    log('Không đọc được nút Telegram. Không đăng để khỏi bỏ qua nút Bỏ.');
    saveState(state);
    return 0;
  }

  if (!DRY && modeInfo.mode === 'post') {
    const draft = latestDraft(state, today, slot);
    if (postedInSlot(state, today, slot)) {
      log('Khung giờ này đã đăng rồi, không đăng thêm.');
      saveState(state);
      return 0;
    }
    if (!draft) {
      log('Chưa có bản nháp Telegram cho khung này nên không đăng.');
    } else if (draftDecision(draft) === 'rejected') {
      log('Bản nháp đã bị bỏ, không đăng.');
    } else if (!shouldPublish(draft, startedAt)) {
      log('Bản nháp chưa đủ điều kiện đăng: ' + draftDecision(draft));
    } else if (automatic && Date.now() < postAt(automatic)) {
      log('Chưa đến giờ đăng của khung này.');
    } else if (automatic && waitingForApproval(state, draft, Date.now())) {
      log('Bản nháp gửi trễ chưa đủ 45 phút để chủ shop duyệt, chưa đăng.');
    } else {
      await publishDraft(draft, { catalog, mediaDir, state });
    }
    const overdue = (state.drafts || []).filter((d) => {
      if (!d || d.status === 'superseded' || d.slot === GREETING_SLOT) return false;
      if (d.date === today && d.slot === slot) return false;
      if (postedInSlot(state, d.date, d.slot)) return false;
      const latest = latestDraft(state, d.date, d.slot);
      if (!latest || latest.id !== d.id) return false;
      if (slotInstantSafe(d) > startedAt.getTime()) return false;
      if (automatic && (!validTarget(d) || automaticExpired(d, startedAt.getTime()) || waitingForApproval(state, d, Date.now()))) return false;
      return shouldPublish(d, startedAt);
    });
    if (overdue.length) {
      overdue.sort((a, b) => String(a.date + a.slot).localeCompare(String(b.date + b.slot)));
      log('Đăng bù một bản nháp đã qua giờ: ' + overdue[0].id);
      await publishDraft(overdue[0], { catalog, mediaDir, state });
    }
    saveState(state);
    return 0;
  }
  if (!DRY) {
    log('Chế độ này không đăng trực tiếp lên Facebook.');
    saveState(state);
    return 0;
  }
  if (postedInSlot(state, today, slot)) {
    log('Khung giờ ' + SLOT_LABELS[slot] + ' ngày ' + today + ' đã đăng rồi' + (DRY ? '; chạy thử vẫn soạn bài để xem trước.' : ', không đăng thêm.'));
    if (!DRY) return 0;
  }

  const forced = (process.env.FORCE_THEME || process.env.FB_THEME || '').trim();
  if (forced && (!DRY || !Object.prototype.hasOwnProperty.call(THEME_LABELS, forced))) {
    log('Bỏ qua chủ đề chỉ định "' + forced.replace(/[^\w-]/g, '') + '": chỉ dùng khi chạy thử và phải là chủ đề hợp lệ.');
  }
  let theme = forced && DRY && Object.prototype.hasOwnProperty.call(THEME_LABELS, forced) ? forced : slotTheme(today, slot);
  if (!(forced && DRY && Object.prototype.hasOwnProperty.call(THEME_LABELS, forced)) && slot === 'noon') {
    const { dealBySku } = await import(path.join(ROOT, 'server', 'deals.js'));
    if (hasPendingVizaLandings({ landings: snapshot?.landings, products: catalog.products || [], deals: dealBySku(catalog) }, state, today)) {
      theme = 'landing';
      log('Vẫn còn trang bán Viza Food chưa đăng: đăng trang bán hằng ngày.');
    }
  }
  let facts = null;
  let landingReach = null;
  if (theme === 'landing') {
    const { dealBySku } = await import(path.join(ROOT, 'server', 'deals.js'));
    const candidates = landingCandidates({ landings: snapshot?.landings, products: catalog.products || [], deals: dealBySku(catalog) }, state, today);
    const picked = await pickLiveLanding(candidates, { log });
    if (picked) {
      facts = picked.facts;
      landingReach = picked.reach;
      log('Trang bán công khai: ' + facts.url + ' – HTTP 200');
    } else if (forced && DRY && forced === 'landing') {
      log('::error::Không có trang bán công khai nào phù hợp để chạy thử.');
      return 1;
    } else {
      theme = 'san-pham';
      log('Không có trang bán công khai phù hợp. Dùng chủ đề thường: ' + THEME_LABELS[theme]);
    }
  }
  if (!(forced && DRY && Object.prototype.hasOwnProperty.call(THEME_LABELS, forced)) && storyDue(state, today, slot)) {
    theme = 'cau-chuyen';
  }
  if (theme === 'cau-chuyen' && !chooseProduct(theme, catalog.products || [], state, today) && !(forced && DRY && forced === 'cau-chuyen')) {
    theme = slotTheme(today, slot);
    log('Không có sản phẩm phù hợp để kể chuyện. Dùng chủ đề thường: ' + THEME_LABELS[theme]);
  }
  if (themeUsedToday(state, today, theme)) {
    if (!DRY) {
      log('Chủ đề ' + THEME_LABELS[theme] + ' đã đăng hôm nay, không đăng lại.');
      return 0;
    }
    log('Lưu ý: chủ đề này đã đăng hôm nay.');
  }
  if (!facts) {
    const product = chooseProduct(theme, catalog.products || [], state, today);
    if (!product) {
      log('Không tìm được sản phẩm còn bán phù hợp. Bỏ qua hôm nay.');
      return 0;
    }
    facts = productFacts(product);
  }
  if (theme === 'cau-chuyen') facts = { ...facts, story: chooseStory(state, today) };
  log(`Chủ đề: ${THEME_LABELS[theme]} (${theme})`);
  if (theme === 'cau-chuyen') log('Lối kể chuyện: ' + facts.story.style + ' – kiểu mở đầu: ' + facts.story.opener);
  log(`Sản phẩm: ${facts.name} – ${facts.weight} – ${facts.priceText}${facts.compareText ? ' (giá gốc ' + facts.compareText + ', ' + facts.promoLabel + ')' : ''}`);

  const recent = recentOpeners(state);
  const gem = await writeWithGemini({ apiKey: (process.env.GEMINI_API_KEY || '').trim(), model: MODEL, theme, facts, dateStr: today, recent, slot, seasonal: true, seasonRecent: recentSeasonal(state) });
  const baseCaption = gem.caption || variedTemplateCaption(theme, facts, today, recent, slot);
  const seasonal = addSeasonalGreeting(baseCaption, { dateStr: today, slot, theme, facts, generated: gem.greeting || '', recent: recentSeasonal(state), validate: (g) => bannedClaim(g, facts || {}) || slotCaptionProblem(g, slot, facts, theme) });
  const caption = seasonal.caption;
  log(gem.caption ? `Caption: Gemini (${MODEL})` : `Caption: mẫu có sẵn (${gem.reason})`);

  const image = facts.image;
  if (!image) {
    log('Sản phẩm không có ảnh. Bỏ qua hôm nay.');
    return 0;
  }
  const reach = landingReach || await imageReachable(image.url);
  log(`Ảnh: ${image.url} – HTTP ${reach.status} ${reach.type}${image.convert ? ' (WebP: sẽ đổi sang JPEG trước khi đăng)' : ''}`);

  log('----- CAPTION -----');
  log(caption);
  log('-------------------');
  log('Link: ' + facts.url);

  if (DRY) {
    log('Chạy thử xong: không đăng lên Facebook, không ghi lịch sử.');
    return 0;
  }
  if (!reach.ok) {
    log('::warning::Ảnh không tải được từ mocqua.com, bỏ qua hôm nay.');
    return 0;
  }

  let jpegBytes = null;
  if (image.convert && image.remote) {
    const downloaded = await fetch(image.url, { signal: AbortSignal.timeout(30000) });
    if (!downloaded.ok) {
      log('::warning::Không tải được ảnh chia sẻ, bỏ qua hôm nay.');
      return 0;
    }
    const sharp = (await import('sharp')).default;
    jpegBytes = await sharp(Buffer.from(await downloaded.arrayBuffer())).flatten({ background: '#ffffff' }).jpeg({ quality: 88 }).toBuffer();
  } else if (image.convert) {
    const file = localImagePath(image.path, mediaDir);
    if (!file || !fs.existsSync(file)) {
      log('::warning::Không thấy file ảnh WebP trong repo để đổi sang JPEG. Bỏ qua hôm nay.');
      return 0;
    }
    const sharp = (await import('sharp')).default;
    jpegBytes = await sharp(file).flatten({ background: '#ffffff' }).jpeg({ quality: 88 }).toBuffer();
  }

  const postId = await publishWithMessenger({
    graph: GRAPH, pageId, token, caption, link: facts.url,
    postPhoto: (photoCaption) => postPhoto({ pageId, token, caption: photoCaption, imageUrl: image.url, jpegBytes }), log,
  });
  log(`Đã đăng lên Fanpage. Mã bài: ${postId}`);
  state.posts.push({ date: today, slot, theme, opener: openerOf(caption), ...(seasonal.greeting ? { seasonalGreeting: seasonal.greeting } : {}), productId: facts.id, sku: facts.sku, ...(facts.landingSlug ? { landingId: facts.landingId, landingSlug: facts.landingSlug } : {}), fbPostId: postId, at: new Date().toISOString(), ...storyStateFields(facts) });
  saveState(state);
  return 0;
}

main().then((code) => process.exit(code)).catch((error) => {
  console.log('::error::' + (error?.message || 'Lỗi không rõ'));
  process.exit(1);
});
