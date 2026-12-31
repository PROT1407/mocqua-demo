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
  if (event.postback || event.message) return String(event.sender?.id || '');
  return '';
}

// Chia payload theo khách để mỗi khách vào đúng Durable Object của mình, giữ nguyên thứ tự tin.
function splitByPsid(payload) {
  const groups = new Map();
  if (payload?.object !== 'page') return groups;
  for (const entry of payload.entry || []) {
    for (const event of entry.messaging || []) {
      const psid = psidOf(event);
      if (!psid) continue;
      if (!groups.has(psid)) groups.set(psid, []);
      groups.get(psid).push({ entryId: entry.id, time: entry.time, event });
    }
  }
  return groups;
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
