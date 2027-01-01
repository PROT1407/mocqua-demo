// Bot Messenger Mộc Quả trên Cloudflare Workers.
// Dùng lại nguyên logic của ai-server (ai-server/src/*.js). Khác biệt:
// - Webhook trả 200 ngay, xử lý tin chạy nền trong Durable Object.
// - Mỗi khách (PSID) là một Durable Object SQLite: lịch sử, tạm dừng, giới hạn lượt, đơn đã báo.
// - Cụm tin chờ 4 giây được lưu bền và trả lời bằng alarm của Durable Object.
import { DurableObject } from 'cloudflare:workers';
import { createCatalogSource } from '../../../ai-server/src/catalog.js';
import { createMessenger, facebookReady, facebookSettings, verifyChallenge } from '../../../ai-server/src/facebook.js';
import { generateReply, resolveModel } from '../../../ai-server/src/gemini.js';
import { notifyOwner, ownerSettings } from '../../../ai-server/src/telegram.js';
import { attachLandings, createLandingSource } from '../../../ai-server/src/landings.js';
import bundleData from '../../../server/data/danh-muc.json';
import { validSignatureWeb } from './signature.js';
import { handleLanding } from './landing.js';

const WEBHOOK_PATH = '/webhook/facebook';
const MAX_BODY_BYTES = 256 * 1024;
const STATE_KEY = 'state';
const BURSTS_KEY = 'bursts';
const ALARM_SLACK_MS = 250;
const COMMENT_DO_NAME = 'feed-comments';
const COMMENT_REPLIES_KEY = 'commentReplies';
const INBOX_DONE_KEY = 'inboxDone';

function json(data, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: { 'content-type': 'application/json; charset=utf-8' },
  });
}

function psidOf(event) {
  if (!event || event.delivery || event.read) return '';
  if (event.message?.is_echo) {
    if (event.message.metadata === 'mocqua-bot') return '';
    return String(event.recipient?.id || '');
  }
  if (event.postback || event.message || event.referral) return String(event.sender?.id || '');
  return '';
}

// Chia payload theo khách để mỗi khách vào đúng Durable Object của mình, giữ nguyên thứ tự tin.
function splitByPsid(payload) {
  const groups = new Map();
  if (payload?.object !== 'page') return groups;
  for (const entry of payload.entry || []) {
    // standby: tin của khách khi app không phải bên đang giữ cuộc trò chuyện (Conversation Routing / hộp thư Page).
    for (const event of [...(entry.messaging || []), ...(entry.standby || [])]) {
      const psid = psidOf(event);
      if (!psid) continue;
      if (!groups.has(psid)) groups.set(psid, []);
      groups.get(psid).push({ entryId: entry.id, time: entry.time, event });
    }
  }
  return groups;
}

// Bình luận vào bài viết của Page đến dưới dạng entry.changes (field feed), không phải messaging.
function feedComments(payload) {
  const out = [];
  if (payload?.object !== 'page') return out;
  for (const entry of payload.entry || []) {
    const pageId = String(entry.id || '');
    for (const change of entry.changes || []) {
      const value = change?.value;
      if (change?.field !== 'feed' || !value || value.item !== 'comment' || value.verb !== 'add') continue;
      const commentId = String(value.comment_id || '');
      const text = typeof value.message === 'string' ? value.message.trim() : '';
      const fromId = String(value.from?.id || '');
      if (!commentId || !text) continue;
      if (fromId && pageId && fromId === pageId) continue; // Page tự bình luận / trả lời
      if (value.from?.id && String(value.sender_id || '') === pageId) continue;
      out.push({ commentId, text, postId: String(value.post_id || ''), fromId, pageId });
    }
  }
  return out;
}

function payloadFor(items) {
  const entries = [];
  for (const item of items) {
    const last = entries[entries.length - 1];
    if (last && last.id === item.entryId) last.messaging.push(item.event);
    else entries.push({ id: item.entryId, time: item.time, messaging: [item.event] });
  }
  return { object: 'page', entry: entries };
}

export default {
  async scheduled(event, env, ctx) {
    if (String(env.INBOX_POLL || '') !== 'on') return;
    const stub = env.CONVERSATIONS.get(env.CONVERSATIONS.idFromName(COMMENT_DO_NAME));
    ctx.waitUntil(stub.pollInbox());
  },

  async fetch(request, env, ctx) {
    const url = new URL(request.url);
    const path = url.pathname.replace(/\/+$/, '') || '/';

    if (path === '/api/landing-copy') return handleLanding(request, env);

    if (path === '/' || path === '/health') {
      if (request.method !== 'GET' && request.method !== 'HEAD') return new Response('Method Not Allowed', { status: 405 });
      if (path === '/health') return json({ ok: true });
      return json({ ok: true, service: 'mocqua-messenger' });
    }

    if (path !== WEBHOOK_PATH) return new Response('Not Found', { status: 404 });
    const settings = facebookSettings(env);

    if (request.method === 'GET') {
      const query = Object.fromEntries(url.searchParams);
      const result = verifyChallenge(query, settings);
      if (!result.ok) return new Response('Forbidden', { status: 403 });
      return new Response(result.challenge, { status: 200, headers: { 'content-type': 'text/plain; charset=utf-8' } });
    }

    if (request.method !== 'POST') return new Response('Method Not Allowed', { status: 405 });

    if (!facebookReady(settings)) return json({ ok: true, skipped: true });

    const raw = await request.arrayBuffer();
    if (raw.byteLength > MAX_BODY_BYTES) return new Response('Payload Too Large', { status: 413 });
    if (!(await validSignatureWeb(raw, request.headers.get('x-hub-signature-256'), settings.appSecret))) {
      return new Response('Forbidden', { status: 403 });
    }
    let payload = {};
    try {
      payload = JSON.parse(new TextDecoder().decode(raw) || '{}');
    } catch {
      return json({ ok: true });
    }

    const comments = feedComments(payload);
    if (comments.length) {
      ctx.waitUntil((async () => {
        try {
          const stub = env.CONVERSATIONS.get(env.CONVERSATIONS.idFromName(COMMENT_DO_NAME));
          await stub.handleComments(comments);
        } catch (error) {
          console.error('facebook comment', String(error?.message || 'error').replace(/access_token=[^&\s]+/gi, 'access_token=<hidden>'));
        }
      })());
    }
    const groups = splitByPsid(payload);
    if (groups.size) {
      ctx.waitUntil(Promise.all([...groups].map(async ([psid, items]) => {
        try {
          const stub = env.CONVERSATIONS.get(env.CONVERSATIONS.idFromName(psid));
          await stub.handleEvents(psid, payloadFor(items));
        } catch (error) {
          console.error('facebook', String(error?.message || 'error').replace(/access_token=[^&\s]+/gi, 'access_token=<hidden>'));
        }
      })));
    }
    return json({ ok: true });
  },
};

export class Conversation extends DurableObject {
  constructor(ctx, env) {
    super(ctx, env);
    this.messenger = null;
    this.pendingBurstSave = Promise.resolve();
  }

  storage() {
    return this.ctx.storage;
  }

  messengerFor() {
    if (!this.loading) {
      this.loading = this.loadMessenger().catch((error) => {
        this.loading = null;
        throw error;
      });
    }
    return this.loading;
  }

  // Giới hạn lượt gọi /api/landing-copy theo IP, dùng Durable Object riêng (tên landing-rate:<ip>).
  async takeLandingSlot(max, windowMs) {
    const storage = this.storage();
    const now = Date.now();
    const recent = ((await storage.get('landingRates')) || []).filter((t) => now - t < windowMs);
    if (recent.length >= max) return false;
    recent.push(now);
    await storage.put('landingRates', recent);
    await storage.setAlarm(now + windowMs);
    return true;
  }

  async loadMessenger() {
    const env = this.env;
    const origin = String(env.SHOP_PUBLIC_URL || 'https://mocqua.com').replace(/\/$/, '');
    const loadCatalogRaw = createCatalogSource({
      url: env.MOCQUA_CATALOG_URL || undefined,
      origin,
      bundleData,
    });
    // Trang landing /m/... đang đăng, để bot dẫn khách vào landing của món Viza Food khi có.
    const loadLandingSlugs = createLandingSource({ origin });
    const loadCatalog = async () => {
      const catalog = await loadCatalogRaw();
      // Web mới gửi kèm bảng landing chính xác; bản cũ thì đọc sitemap.
      if (catalog?.landingsLive || !catalog?.items?.length) return catalog;
      const slugs = await loadLandingSlugs();
      if (!slugs.length) return catalog;
      return { ...catalog, items: attachLandings(catalog.items, slugs, origin) };
    };
    let model = 'gemini-3.5-flash-lite';
    try { model = resolveModel(env.GEMINI_MODEL); } catch { model = 'gemini-3.5-flash-lite'; }
    const telegram = ownerSettings(env);
    const messenger = createMessenger({
      settings: facebookSettings(env),
      generate: generateReply,
      loadCatalog,
      sendOwner: (text) => notifyOwner(text, { settings: telegram }),
      apiKey: env.GEMINI_API_KEY || '',
      model,
      env,
      durableBursts: true,
      onBurstChange: (bursts) => {
        this.pendingBurstSave = this.storage().put(BURSTS_KEY, bursts).catch(() => {});
        return this.pendingBurstSave;
      },
    });
    const [state, bursts] = await Promise.all([
      this.storage().get(STATE_KEY),
      this.storage().get(BURSTS_KEY),
    ]);
    messenger.importState(state);
    messenger.restoreBursts(bursts);
    this.messenger = messenger;
    return messenger;
  }

  async save(messenger) {
    await this.pendingBurstSave;
    await this.storage().put({
      [STATE_KEY]: messenger.exportState(),
      [BURSTS_KEY]: messenger.exportBursts(),
    });
    const due = messenger.nextBurstDueAt();
    if (due != null) await this.storage().setAlarm(Math.max(due, Date.now() + ALARM_SLACK_MS));
    else await this.storage().deleteAlarm();
  }

  async postText(postId, token) {
    if (!postId || !token) return '';
    try {
      const response = await fetch(`https://graph.facebook.com/v21.0/${encodeURIComponent(postId)}?fields=message&access_token=${encodeURIComponent(token)}`);
      if (!response.ok) return '';
      const data = await response.json();
      return typeof data?.message === 'string' ? data.message : '';
    } catch {
      return '';
    }
  }


  // Dự phòng: Meta không gửi webhook cho một số cuộc trò chuyện (ví dụ khách nhắn từ bài viết khi hộp thư Page
  // đang giữ cuộc trò chuyện, hoặc app chưa đăng ký standby). Mỗi 5 phút đọc các hội thoại Messenger của Page
  // và trả lời tin khách chưa được trả lời. Chỉ xét tin từ INBOX_POLL_SINCE trở đi.
  async pollInbox() {
    const token = facebookSettings(this.env).pageToken;
    if (!token) return;
    const pageId = String(this.env.FB_PAGE_ID || '1441431622387090');
    const since = Date.parse(String(this.env.INBOX_POLL_SINCE || '')) || Date.now();
    const url = `https://graph.facebook.com/v21.0/${pageId}/conversations?platform=messenger&fields=participants,updated_time,messages.limit(12){id,message,from,created_time,shares{name,description},attachments{mime_type,name}}&limit=25`;
    let data;
    try {
      const response = await fetch(url, { headers: { authorization: `Bearer ${token}` } });
      if (!response.ok) {
        // Trường shares/attachments có thể không được hỗ trợ: thử lại với danh sách trường cơ bản.
        const basic = await fetch(url.replace(',shares{name,description},attachments{mime_type,name}', ''), { headers: { authorization: `Bearer ${token}` } }).catch(() => null);
        if (basic?.ok) {
          data = await basic.json();
        } else {
        let detail = '';
        try { detail = await response.text(); } catch { detail = ''; }
        console.error('inbox poll failed', response.status, detail.split(token).join('<hidden>').slice(0, 300));
        return;
        }
      } else {
        data = await response.json();
      }
    } catch (error) {
      console.error('inbox poll failed', String(error?.message || 'error').split(token).join('<hidden>'));
      return;
    }
    const storage = this.storage();
    const done = new Set((await storage.get(INBOX_DONE_KEY)) || []);
    const jobs = [];
    let conversations = 0;
    const diag = [];
    for (const conv of data?.data || []) {
      conversations += 1;
      const msgs = (conv?.messages?.data || []).map((m) => ({
        id: String(m?.id || ''),
        text: typeof m?.message === 'string' ? m.message.trim() : '',
        shared: Boolean((m?.shares?.data || []).length),
        shareText: (m?.shares?.data || []).map((x) => [x?.name, x?.description].filter(Boolean).join(' ')).join(' ').trim(),
        from: String(m?.from?.id || ''),
        at: Date.parse(m?.created_time || '') || 0,
      })).sort((a, b) => a.at - b.at);
      if (!msgs.length) { diag.push('empty'); continue; }
      // Khách là người tham gia không phải Page.
      const customer = (conv?.participants?.data || []).map((p) => String(p?.id || '')).find((id) => id && id !== pageId)
        || (msgs.find((m) => m.from && m.from !== pageId) || {}).from || '';
      if (!customer) { diag.push('nocust'); continue; }
      // Các tin của khách ở cuối hội thoại (sau tin cuối cùng của Page), chưa được trả lời.
      const pending = [];
      for (let i = msgs.length - 1; i >= 0; i -= 1) {
        if (msgs[i].from === pageId) break;
        if (msgs[i].from === customer) pending.unshift(msgs[i]);
      }
      // Nội dung bài viết Meta tự chèn khi khách bấm "Gửi tin nhắn": không trả lời, chỉ làm ngữ cảnh.
      const sharedPosts = msgs.filter((m) => m.from === customer && m.shared);
      const context = (sharedPosts.length ? (sharedPosts[sharedPosts.length - 1].shareText || sharedPosts[sharedPosts.length - 1].text) : '').slice(0, 600);
      const fresh = pending.filter((m) => m.id && m.text && !m.shared && m.at >= since && !done.has(m.id));
      const last = msgs[msgs.length - 1];
      diag.push([
        'n' + msgs.length,
        'pend' + pending.length,
        'fresh' + fresh.length,
        'last' + (last.from === pageId ? 'page' : 'cust'),
        'shared' + msgs.filter((m) => m.shared).length,
        'notext' + pending.filter((m) => !m.text).length,
        'age' + Math.round((Date.now() - last.at) / 60000) + 'm',
        'parts' + (conv?.participants?.data || []).length,
        'seq:' + msgs.slice(-8).map((m) => (m.from === pageId ? 'P' : 'C') + new Date(m.at + 7 * 3600 * 1000).toISOString().slice(11, 16) + (m.text ? '' : '(notext)')).join(','),
      ].join('/'));
      if (!fresh.length) continue;
      // Chờ ít nhất 90 giây để webhook thường (nếu có tới) trả lời trước, tránh trả lời hai lần.
      if (Date.now() - fresh[fresh.length - 1].at < 90 * 1000) continue;
      jobs.push({ customer, ids: fresh.map((m) => m.id), texts: fresh.map((m) => m.text), context });
    }
    console.log('inbox poll ok', conversations, jobs.length, diag.join(' | '));
    for (const job of jobs) {
      for (const id of job.ids) done.add(id);
      await storage.put(INBOX_DONE_KEY, [...done].slice(-2000));
      try {
        const stub = this.env.CONVERSATIONS.get(this.env.CONVERSATIONS.idFromName(job.customer));
        await stub.answerPolled(job.customer, job.texts, job.context);
      } catch (error) {
        console.error('inbox poll reply failed', String(error?.message || 'error'));
      }
    }
  }

  // Trả lời tin khách lấy từ hội thoại khi webhook không tới. Bỏ qua nếu bot đã ghi nhận đúng tin đó (webhook đã xử lý).
  async answerPolled(psid, texts, context = '') {
    const messenger = await this.messengerFor();
    try {
      const state = messenger.exportState();
      const turns = (state.history || []).find(([id]) => id === psid)?.[1]?.turns || [];
      const seen = new Set(turns.filter((t) => t.role === 'user').map((t) => String(t.text || '').trim()));
      const bursts = messenger.exportBursts() || {};
      if (bursts[psid]) return;
      const todo = (texts || []).map((t) => String(t || '').trim()).filter((t) => t && !seen.has(t));
      if (!todo.length) return;
      const pageId = String(this.env.FB_PAGE_ID || '1441431622387090');
      const messaging = todo.map((text) => ({ sender: { id: psid }, recipient: { id: pageId }, message: { text } }));
      if (context) messaging.unshift({ sender: { id: psid }, recipient: { id: pageId }, message: { text: context, attachments: [{ type: 'post', payload: { url: 'https://www.facebook.com/' } }] } });
      const payload = { object: 'page', entry: [{ messaging }] };
      await messenger(payload);
      await messenger.idle();
      await messenger.flushDueBursts();
      await messenger.idle();
      console.log('inbox poll answered', todo.length);
    } catch (error) {
      console.error('facebook poll', String(error?.message || 'error'));
    }
    await this.save(messenger);
  }

  async handleComments(comments) {
    const messenger = await this.messengerFor();
    const saved = (await this.storage().get(COMMENT_REPLIES_KEY)) || [];
    messenger.importCommentReplies(saved);
    const token = facebookSettings(this.env).pageToken;
    for (const comment of comments || []) {
      try {
        const text = comment.postText || await this.postText(comment.postId, token);
        await messenger.replyToComment({ ...comment, postText: text });
      } catch (error) {
        console.error('facebook comment', String(error?.message || 'error').replace(/access_token=[^&\s]+/gi, 'access_token=<hidden>'));
      }
    }
    await this.storage().put(COMMENT_REPLIES_KEY, messenger.exportCommentReplies());
    await this.save(messenger);
  }

  async handleEvents(psid, payload) {
    const messenger = await this.messengerFor();
    try {
      await messenger(payload);
      await messenger.idle();
    } catch (error) {
      console.error('facebook', String(error?.message || 'error').replace(/access_token=[^&\s]+/gi, 'access_token=<hidden>'));
    }
    await this.save(messenger);
  }

  async alarm() {
    if ((await this.storage().get('landingRates')) !== undefined) {
      await this.storage().deleteAll();
      return;
    }
    const messenger = await this.messengerFor();
    try {
      await messenger.flushDueBursts();
      await messenger.idle();
    } catch (error) {
      console.error('facebook alarm', String(error?.message || 'error'));
    }
    await this.save(messenger);
  }
}
