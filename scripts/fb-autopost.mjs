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
    try { return JSON.parse(fs.readFileSync(process.env.FB_STATE_FILE, 'utf8')); } catch { return { posts: [] }; }
  }
  if (!fetchBranch(STATE_BRANCH)) return { posts: [] };
  const raw = showFile(STATE_BRANCH, STATE_FILE);
  if (!raw) return { posts: [] };
  try {
    const j = JSON.parse(raw.toString('utf8'));
    return { posts: Array.isArray(j.posts) ? j.posts : [] };
  } catch {
    return { posts: [] };
  }
}

function saveState(state) {
  const body = JSON.stringify({ posts: retainPostHistory(state.posts) }, null, 2) + '\n';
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
      return;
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

async function main() {
  const startedAt = new Date();
  const today = process.env.FB_DATE || vnDate(startedAt);
  log(`Tự đăng bài Fanpage Mộc Quả – ngày ${today} (giờ VN)${DRY ? ' – CHẠY THỬ (dry run, không đăng)' : ''}`);

  const { catalog, snapshot, mediaDir } = await loadCatalog();
  const enabled = snapshot?.fbAutoPost === true;
  log(`Công tắc "Tự đăng bài lên Facebook (Fanpage)" trong /admin: ${enabled ? 'BẬT' : 'TẮT'}`);
  if (!enabled && !DRY) {
    log('Công tắc đang TẮT nên không đăng bài. Bật trong /admin khi anh muốn bắt đầu tự đăng.');
    return 0;
  }
  if (!enabled && DRY) log('Công tắc đang TẮT: chạy thử vẫn soạn bài để xem trước, nhưng lịch tự động sẽ không đăng.');

  const pageId = (process.env.FB_PAGE_ID || '').trim();
  const token = (process.env.FB_PAGE_ACCESS_TOKEN || '').trim();
  if (!DRY && (!pageId || !token)) {
    const missing = [!pageId && 'FB_PAGE_ID', !token && 'FB_PAGE_ACCESS_TOKEN'].filter(Boolean).join(', ');
    log(`Chưa có secret ${missing} trong GitHub (Settings → Secrets and variables → Actions). Bỏ qua, không đăng bài.`);
    return 0;
  }

  if (DRY && pageId && token) await verifyFacebook({ pageId, token });

  const slot = resolveSlot({ forced: (process.env.FB_SLOT || '').trim(), scheduled: (process.env.FB_SCHEDULE || '').trim(), now: startedAt });
  log('Khung giờ: ' + SLOT_LABELS[slot] + ' (' + slot + ')');

  const state = readState();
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
  const gem = await writeWithGemini({ apiKey: (process.env.GEMINI_API_KEY || '').trim(), model: MODEL, theme, facts, dateStr: today, recent, slot });
  const caption = gem.caption || variedTemplateCaption(theme, facts, today, recent, slot);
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

  const postId = await postPhoto({ pageId, token, caption, imageUrl: image.url, jpegBytes });
  log(`Đã đăng lên Fanpage. Mã bài: ${postId}`);
  state.posts.push({ date: today, slot, theme, opener: openerOf(caption), productId: facts.id, sku: facts.sku, ...(facts.landingSlug ? { landingId: facts.landingId, landingSlug: facts.landingSlug } : {}), fbPostId: postId, at: new Date().toISOString(), ...storyStateFields(facts) });
  saveState(state);
  return 0;
}

main().then((code) => process.exit(code)).catch((error) => {
  console.log('::error::' + (error?.message || 'Lỗi không rõ'));
  process.exit(1);
});
