import crypto from 'node:crypto';
import { fold, relatedItems } from './catalog.js';
import { buildAssistant, CATALOG_WARM, isFirstGreeting, OFF_TOPIC_REPLY, preferLandingLinks, shapeReply, splitMessengerText } from './prompt.js';
import { asksShopAddress, shopAddressReply, shopInfo } from './shop-info.js';

import { notifyOwner, scrubSecret } from './telegram.js';
import { comboMention, holidayGreeting, holidayKey } from './holiday-bot.js';

const HUMAN = ['gap nhan vien', 'goi lai', 'nguoi that'];
const PAUSE_MS = 60 * 60 * 1000;
const HISTORY_TTL_MS = 60 * 60 * 1000;
const HISTORY_LIMIT = 10;
const DEFAULT_RATE_MAX = 40;
const DEFAULT_RATE_WINDOW_MS = 10 * 60 * 1000;
const DEFAULT_QUIET_MS = 4000;
const DEFAULT_MAX_WAIT_MS = 12 * 1000;
const RATE_TEXT = 'Anh/chị nhắn hơi nhanh. Mộc Quả trả lời tiếp sau ít phút.';
const HUMAN_REPLY = 'Mộc Quả đã báo nhân viên. Anh/chị chờ một chút, Mộc Quả sẽ trả lời trực tiếp.';
const ORDER_REPLY = 'Mộc Quả đã ghi nhận thông tin anh/chị gửi. Mộc Quả sẽ liên hệ để xác nhận. Anh/chị cũng có thể tự đặt trên https://mocqua.com. Mộc Quả chưa nhận thanh toán trong khung chat này.';
const SHOP_CONTACT_TEXT = (shopInfo.phones || []).map((p) => p.display).join(' · ');
const FALLBACK = `Dạ tin của anh/chị Mộc Quả đã nhận rồi ạ. Anh/chị xem hàng tại https://mocqua.com nhé. Cần hỏi nhanh, anh/chị gọi hoặc nhắn Zalo ${SHOP_CONTACT_TEXT} giúp em ạ.`;
const FAIL_ALERT_PSID_MS = 10 * 60 * 1000;
const FAIL_ALERT_GLOBAL_MS = 60 * 1000;
const LEAD_REPLY = 'Dạ em đã nhận số điện thoại của anh/chị ạ. Shop sẽ liên hệ lại để tư vấn hoặc xác nhận đơn cho anh/chị nhé.';
const LEAD_ASK_GAP = 3;
const LEAD_TTL_MS = 24 * 60 * 60 * 1000;
const MESSENGER_PART_LIMIT = 1900;
const THREAD_CONTROL_ERROR = /(thread control|thread owner|not the owner|handover|another app|controlling)/i;

// Số điện thoại Việt Nam: 0xxxxxxxxx (10 số) hoặc +84xxxxxxxxx, cho phép cách/chấm/gạch.
export function findVietnamesePhone(text) {
  const source = String(text || '');
  const re = /(?<![\d+])(?:\(\+?84\)|\+?84|0)(?:[ \t.\-]?\d){9}(?!\d)/g;
  for (const match of source.matchAll(re)) {
    const raw = match[0].replace(/[()]/g, '');
    const digits = raw.replace(/[^\d+]/g, '');
    const local = digits.startsWith('+84') ? '0' + digits.slice(3) : digits.startsWith('84') ? '0' + digits.slice(2) : digits;
    if (/^0[35789]\d{8}$/.test(local) || /^02\d{8,9}$/.test(local)) return local;
  }
  return '';
}

export function asksForPhone(reply) {
  const folded = fold(reply);
  return /(so dien thoai|sdt|so dt|so zalo|zalo cua anh|thong tin lien he|de lai so|de lai thong tin)/.test(folded)
    && /\b(de lai|xin|gui|nhan|cho|cung cap|chia se)\b/.test(folded);
}

function leadName(text) {
  const named = fieldAfter(text, 'tên người nhận|người nhận|tên');
  if (named) return named.split(/[,;]|\s+(?:\+?84|0)(?:[\s.-]?\d){9}/)[0].trim().slice(0, 80);
  const natural = String(text || '').match(/(?:tên\s+(?:em|mình|tôi|anh|chị)\s+là|em\s+là|mình\s+là|tôi\s+là|anh\s+là|chị\s+là)\s+([^,.;\n\d+]+)/iu);
  return natural ? natural[1].trim().slice(0, 80) : '';
}

// Bỏ câu xin số điện thoại nếu đã xin gần đây hoặc khách đã gửi số.
function withoutPhoneAsk(reply) {
  return String(reply || '').split('\n').map((line) => line.split(/(?<=[.!?…])\s+/).filter((part) => !asksForPhone(part)).join(' ')).filter((line) => line.trim()).join('\n').trim();
}

export function facebookSettings(env = process.env) {
  return {
    verifyToken: String(env.FB_VERIFY_TOKEN || '').trim(),
    appSecret: String(env.FB_APP_SECRET || '').trim(),
    pageToken: String(env.FB_PAGE_ACCESS_TOKEN || '').trim(),
  };
}

export function facebookReady(settings) {
  return Boolean(settings.verifyToken && settings.appSecret && settings.pageToken);
}

export function verifyChallenge(query, settings) {
  if (!settings.verifyToken) return { ok: false };
  if (query?.['hub.mode'] === 'subscribe' && query?.['hub.verify_token'] === settings.verifyToken) {
    return { ok: true, challenge: String(query['hub.challenge'] ?? '') };
  }
  return { ok: false };
}

export function validSignature(raw, header, secret) {
  if (!secret || !header || raw == null) return false;
  const digest = crypto.createHmac('sha256', secret).update(raw).digest('hex');
  const expected = Buffer.from(`sha256=${digest}`);
  const actual = Buffer.from(String(header));
  if (expected.length !== actual.length) return false;
  return crypto.timingSafeEqual(expected, actual);
}

export function wantsHuman(text) {
  const folded = fold(text);
  return HUMAN.some((phrase) => folded.includes(phrase));
}

function fieldAfter(text, label) {
  const match = String(text || '').match(new RegExp(`(?:${label})\\s*[:\\-]\\s*(.+)`, 'i'));
  if (!match) return '';
  return match[1].split('\n')[0].trim().replace(/[.,;]+$/, '').slice(0, 200);
}

function isConfirm(text) {
  const line = fold(text).trim();
  if (!line) return false;
  if (/^(ok|oke|okay|dung|dung roi|xac nhan|chot|chot don|dong y|vang|da|uh|uk|duoc)[!.… ]*$/.test(line)) return true;
  return /(xac nhan|chot don|ok chot|dung roi)/.test(line);
}

export function extractOrder(text) {
  const source = String(text || '');
  const phone = source.match(/(?:\+84|0)\d{8,10}/);
  if (!phone) return null;
  const folded = fold(source);
  const address = /(duong|pho |phuong|quan|huyen|tinh|thanh pho|tp |dia chi|so nha|hem |thon )/.test(folded);
  const lines = source.split(/\n/).map((line) => line.trim()).filter(Boolean);
  if (!address && lines.length < 3) return null;
  return { phone: phone[0], text: source.slice(0, 800) };
}

export function extractConfirmedOrder(text, catalogItems = []) {
  const source = String(text || '');
  const phoneMatch = source.match(/(?:\+84|0)(?:[\s.]?\d){8,10}/);
  if (!phoneMatch) return null;
  const name = fieldAfter(source, 'tên người nhận|người nhận|tên');
  const address = fieldAfter(source, 'địa chỉ giao|địa chỉ|giao đến|giao tới|giao tại');
  if (!name || !address) return null;
  const folded = fold(source);
  const names = [...(catalogItems || [])]
    .filter((item) => item?.name)
    .sort((a, b) => String(b.name).length - String(a.name).length);
  const items = [];
  const seen = new Set();
  for (const item of names) {
    const key = fold(item.name);
    if (key.length < 6 || seen.has(key) || !folded.includes(key)) continue;
    seen.add(key);
    items.push(item.name);
    if (items.length >= 8) break;
  }
  if (!items.length) return null;
  return {
    name: name.slice(0, 80),
    phone: phoneMatch[0].replace(/[^\d+]/g, ''),
    address,
    items,
  };
}

export function confirmedOrderFromThread({ turns = [], latest = '', catalogItems = [] } = {}) {
  const userText = turns.filter((turn) => turn.role === 'user').map((turn) => turn.text).join('\n');
  const order = extractConfirmedOrder(userText, catalogItems);
  if (!order) return null;
  if (isConfirm(latest) || extractConfirmedOrder(latest, catalogItems)) return order;
  return null;
}

export function typingDelayMs(text) {
  const length = String(text || '').length;
  return Math.min(5000, Math.max(2000, 2000 + Math.min(3000, Math.round(length * 15))));
}

export function formatFacebookOrder({ name, phone, address, items, psid }) {
  return [
    '🛒 ĐƠN FACEBOOK',
    `Khách: ${name}`,
    `Điện thoại: ${phone}`,
    `Địa chỉ: ${address}`,
    ...(items || []).map((item) => `- ${item}`),
    psid ? `PSID: ${psid}` : '',
  ].filter(Boolean).join('\n');
}


// Tin là bài viết được chia sẻ / Meta tự chèn khi khách bấm "Gửi tin nhắn" trên bài.
export function isSharedPost(message) {
  const list = Array.isArray(message?.attachments) ? message.attachments : [];
  return list.some((a) => ['post', 'share'].includes(String(a?.type || '').toLowerCase()));
}

function sharedPostText(message) {
  const a = (message?.attachments || [])[0] || {};
  return String(a.title || a.payload?.title || a.description || '').trim();
}

function referralText(referral) {
  const ads = referral?.ads_context_data || {};
  return String(ads.post_id ? `post:${ads.post_id}` : referral?.ref || ads.ad_title || referral?.source || 'post').trim();
}


function shopContactLine() {
  const phones = (shopInfo.phones || []).map((p) => p.display).filter(Boolean);
  if (!phones.length) return '';
  return `📞 Hotline/Zalo Mộc Quả: ${phones.join(' · ')}`;
}

function money(value) {
  return `${Number(value).toLocaleString('vi-VN')}đ`;
}

// Món trong bài viết khách bấm "Gửi tin nhắn": khớp theo tên món xuất hiện trong nội dung bài.
export function productFromPost(items, context) {
  const hay = ` ${fold(context).replace(/[^a-z0-9]+/g, ' ')} `;
  if (hay.trim().length < 3) return null;
  let best = null;
  for (const item of items || []) {
    const name = fold(item?.name).replace(/[^a-z0-9]+/g, ' ').trim();
    if (name.length < 4 || !hay.includes(` ${name} `)) continue;
    if (!best || name.length > best.len) best = { item, len: name.length };
  }
  if (best) return best.item;
  // Không có tên món nguyên vẹn: chỉ nhận khi một món khớp từ khóa rõ (ví dụ "thơm sấy", "#ThomSay").
  const compact = fold(context).replace(/[^a-z0-9]+/g, '');
  const related = relatedItems(items || [], context, 6).filter((item) => !item.oos);
  for (const item of related) {
    const words = fold(item?.name).replace(/[^a-z0-9]+/g, ' ').split(' ').filter((w) => w.length >= 3);
    const hits = words.filter((w) => compact.includes(w));
    if (words.length && hits.length >= Math.min(2, words.length)) return item;
  }
  return null;
}

function productIntro(item) {
  if (!item) return '';
  const price = Number.isInteger(item.landingPrice) && item.landingPrice > 0 ? item.landingPrice : item.price;
  const link = item.landingUrl || item.url || '';
  const pack = item.weight ? ` ${item.weight}` : '';
  const priceText = Number.isInteger(price) && price > 0 ? ` giá ${money(price)}` : '';
  return `Anh/chị đang xem ${item.name}${pack}${priceText} phải không ạ?${link ? `\n${link}` : ''}`;
}


const WELCOME_TEXT = 'Shop chào anh/chị ạ, anh/chị cần đặt hàng gì em báo ạ?';

function isGreetingOnly(text) {
  const lines = String(text || '').split(/\n/).map((line) => line.trim()).filter(Boolean);
  if (!lines.length || lines.length > 2) return false;
  return lines.every((line) => /^(xin chao|chao( shop| moc qua| ban| anh| chi| em| a| ad)?|hello|hi|hey|alo|shop oi|ad oi)[!.… ?]*$/.test(fold(line)));
}

function vndText(value) {
  return `${Number(value).toLocaleString('vi-VN')}đ`;
}

// Gemini lỗi: vẫn trả lời giá từ danh mục nếu nhận ra món khách hỏi.
function catalogAnswer(catalog, text) {
  const items = Array.isArray(catalog?.items) ? catalog.items : [];
  if (!items.length) return '';
  const folded = fold(text);
  const wantsZip = /tui zip|zip/.test(folded);
  let related = relatedItems(items, text, 12).filter((item) => !item.oos && Number.isInteger(item.price) && item.price > 0);
  // Giữ món khớp tên trái cây khách hỏi, bỏ món chỉ trùng "túi zip" hay khối lượng.
  const fruit = ['mit', 'xoai', 'thom', 'sau rieng', 'mang cut', 'coc', 'oi', 'chuoi', 'vu sua', 'mang cau'].filter((f) => ` ${fold(text).replace(/[^a-z0-9]+/g, ' ')} `.replace(/ soai /g, ' xoai ').includes(` ${f} `));
  if (fruit.length) {
    const named = related.filter((item) => fruit.some((f) => fold(`${item.name} ${(item.aliases || []).join(' ')}`).includes(f)));
    if (named.length) related = named;
  }
  if (wantsZip) {
    const zip = related.filter((item) => /zip/.test(fold(item.weight)));
    if (zip.length) related = zip;
  }
  if (!related.length) return '';
  const wantsMq = /moc qua/.test(folded) || wantsZip;
  if (wantsMq) {
    const own = related.filter((item) => fold(item.brand) === 'moc qua');
    if (own.length) related = [...own, ...related.filter((item) => !own.includes(item))];
  }
  const rows = [];
  const seen = new Set();
  for (const item of related) {
    const key = `${item.name}|${item.weight}|${item.brand}`;
    if (seen.has(key)) continue;
    seen.add(key);
    const shopId = item.shopId || item.id;
    const link = item.landingUrl && /viza|good|cheers|yummy|fresh|kita/i.test(String(item.brand))
      ? item.landingUrl
      : item.url || (shopId ? `https://mocqua.com/san-pham/${encodeURIComponent(shopId)}` : 'https://mocqua.com/cua-hang');
    rows.push(`• ${[item.brand, item.name].filter(Boolean).join(' ')}${item.weight ? ' ' + item.weight : ''}: ${vndText(item.price)}${link ? `\n${link}` : ''}`);
    if (rows.length >= 3) break;
  }
  return `Dạ Mộc Quả gửi anh/chị giá tham khảo ạ:\n${rows.join('\n')}\nAnh/chị cần em tư vấn thêm cứ nhắn em nhé. Hotline/Zalo: ${SHOP_CONTACT_TEXT}`;
}

export function createMessenger({
  settings,
  generate,
  loadCatalog,
  sendOwner = (text) => notifyOwner(text),
  fetchImpl = globalThis.fetch,
  apiKey = '',
  model = '',
  now = () => Date.now(),
  env = process.env,
  rateMax,
  rateWindowMs,
  quietMs,
  maxWaitMs,
  schedule = (fn, ms) => setTimeout(fn, ms),
  clearSchedule = (id) => clearTimeout(id),
  pace = true,
  typePaceMs = null,
  // Workers: lưu cụm tin đang chờ vào kho bền (Durable Object) để trả lời được cả khi máy bị thu hồi giữa chừng.
  durableBursts = false,
  onBurstChange = null,
} = {}) {
  const history = new Map();
  const paused = new Map();
  const rates = new Map();
  const warned = new Map();
  const bursts = new Map();
  const lanes = new Map();
  const geminiAlerts = new Map();
  const sentOrders = new Map();
  let catalogItems = [];
  let geminiAlertGlobalAt = 0;
  // Xin số điện thoại / khách đã để lại số: psid -> { phone, name, turns, askedAtTurn, phones: [] }
  const leads = new Map();
  // Chào dịp lễ: psid -> danh sách khóa dịp đã chào (lưu bền trong Durable Object).
  const holidayGreeted = new Map();
  // Danh mục của lượt trả lời đang xử lý, để câu chào lấy đúng dịp lễ.
  const turnCatalog = new Map();
  const turnMessage = new Map();
  const postContext = new Map();
  // Khách đã được bot chào (một lần mỗi khách, lưu bền).
  const welcomed = new Set();
  function rememberPostContext(psid, text) {
    postContext.set(psid, { text: String(text || '').slice(0, 600), at: now() });
  }
  function postContextOf(psid) {
    const item = postContext.get(psid);
    if (!item || now() - item.at > 24 * 60 * 60 * 1000) return '';
    return item.text;
  }
  const turnCatalogTried = new Set();

  function leadOf(psid) {
    let lead = leads.get(psid);
    if (!lead || now() - (lead.at || 0) > LEAD_TTL_MS) {
      lead = { phone: '', name: '', turns: 0, askedAtTurn: null, phones: [], at: now() };
      leads.set(psid, lead);
    }
    return lead;
  }

  function leadHint(psid) {
    const lead = leads.get(psid);
    if (!lead || now() - (lead.at || 0) > LEAD_TTL_MS) return '';
    if (lead.phone) return 'Khách đã để lại số điện thoại rồi: không hỏi số nữa.';
    if (lead.askedAtTurn != null && lead.turns - lead.askedAtTurn < LEAD_ASK_GAP) {
      return 'Vừa mời khách để lại số điện thoại ở lượt gần đây: lượt này không hỏi số nữa.';
    }
    return '';
  }

  function rememberPhoneFromHandoff(psid, text) {
    const phone = findVietnamesePhone(text);
    if (!phone) return;
    const lead = leadOf(psid);
    lead.phone = phone;
    lead.at = now();
    const name = leadName(text);
    if (name) lead.name = name;
    if (!lead.phones.includes(phone)) lead.phones.push(phone);
  }

  function humanNote(text) {
    const phone = findVietnamesePhone(text);
    const name = leadName(text);
    return [text.slice(0, 300), phone ? `Điện thoại: ${phone}` : '', phone && name ? `Tên: ${name}` : ''].filter(Boolean).join('\n');
  }

  async function deliverLead(psid, text, phone) {
    const lead = leadOf(psid);
    const turns = remember(psid, 'user', text);
    lead.turns += 1;
    lead.at = now();
    const name = leadName(text) || lead.name;
    if (name) lead.name = name;
    const fresh = !lead.phones.includes(phone);
    lead.phone = phone;
    if (fresh) {
      lead.phones.push(phone);
      const asked = turns.filter((turn) => turn.role === 'user').map((turn) => turn.text).join(' | ').slice(0, 600);
      const note = [
        '📞 KHÁCH FACEBOOK ĐỂ LẠI SỐ ĐIỆN THOẠI',
        `PSID: ${psid}`,
        `Điện thoại: ${phone}`,
        lead.name ? `Tên: ${lead.name}` : '',
        `Khách hỏi: ${asked}`,
      ].filter(Boolean).join('\n');
      try {
        const result = await sendOwner(note);
        if (result && !result.skipped && result.sent === 0) throw new Error('telegram-not-sent');
      } catch (error) {
        lead.phones = lead.phones.filter((value) => value !== phone);
        console.error('lead alert failed', scrubSecret(error));
      }
    }
    remember(psid, 'model', LEAD_REPLY);
    await say(psid, LEAD_REPLY);
  }
  const RATE_MAX = positiveInt(rateMax ?? env.FB_RATE_MAX, DEFAULT_RATE_MAX);
  const RATE_WINDOW_MS = positiveInt(rateWindowMs ?? env.FB_RATE_WINDOW_MS, DEFAULT_RATE_WINDOW_MS);
  const QUIET_MS = positiveInt(quietMs, DEFAULT_QUIET_MS);
  const MAX_WAIT_MS = positiveInt(maxWaitMs, DEFAULT_MAX_WAIT_MS);

  function remember(psid, role, text) {
    const slot = history.get(psid) || { at: 0, turns: [] };
    if (now() - slot.at > HISTORY_TTL_MS) slot.turns = [];
    slot.turns.push({ role, text });
    slot.turns = slot.turns.slice(-HISTORY_LIMIT);
    slot.at = now();
    history.set(psid, slot);
    return slot.turns.filter((turn) => turn.role === 'user' || turn.role === 'model');
  }

  function historyOf(psid) {
    const slot = history.get(psid);
    if (!slot || now() - slot.at > HISTORY_TTL_MS) return [];
    return slot.turns.slice();
  }

  function isPaused(psid) {
    const until = paused.get(psid) || 0;
    if (until && until > now()) return true;
    if (until) paused.delete(psid);
    return false;
  }

  function pause(psid) {
    paused.set(psid, now() + PAUSE_MS);
  }

  function recentHits(psid) {
    const recent = (rates.get(psid) || []).filter((t) => now() - t < RATE_WINDOW_MS);
    if (recent.length) rates.set(psid, recent);
    else rates.delete(psid);
    return recent;
  }

  function isOver(psid) {
    return recentHits(psid).length >= RATE_MAX;
  }

  function takeSlot(psid) {
    const recent = recentHits(psid);
    if (recent.length >= RATE_MAX) return false;
    recent.push(now());
    rates.set(psid, recent);
    return true;
  }

  function markWarned(psid) {
    const at = warned.get(psid) || 0;
    if (at && now() - at < RATE_WINDOW_MS) return false;
    warned.set(psid, now());
    return true;
  }

  function onLane(psid, fn) {
    const prev = lanes.get(psid) || Promise.resolve();
    const run = prev.then(() => fn(), () => fn());
    const settled = run.then(() => {}, () => {});
    lanes.set(psid, settled);
    settled.then(() => {
      if (lanes.get(psid) === settled) lanes.delete(psid);
    });
    return run;
  }

  function wait(ms) {
    return new Promise((resolve) => {
      schedule(resolve, ms);
    });
  }

  async function graph(body) {
    const response = await fetchImpl(`https://graph.facebook.com/v21.0/me/messages?access_token=${encodeURIComponent(settings.pageToken)}`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify(body),
    });
    if (!response.ok) {
      let detail = '';
      try { detail = await response.text(); } catch { detail = ''; }
      const token = String(settings.pageToken || '');
      const safe = scrubSecret(detail).split(token).join('<hidden>').slice(0, 500);
      console.error('facebook send failed', response.status, safe);
      // Cuộc trò chuyện do hộp thư Page hoặc luồng tự động giữ: xin quyền điều khiển rồi gửi lại một lần.
      const psid = body?.recipient?.id;
      if (psid && !body.sender_action && THREAD_CONTROL_ERROR.test(detail) && await takeThreadControl(psid)) {
        const retry = await fetchImpl(`https://graph.facebook.com/v21.0/me/messages?access_token=${encodeURIComponent(settings.pageToken)}`, {
          method: 'POST',
          headers: { 'content-type': 'application/json' },
          body: JSON.stringify(body),
        });
        if (!retry.ok) {
          let again = '';
          try { again = await retry.text(); } catch { again = ''; }
          console.error('facebook send retry failed', retry.status, scrubSecret(again).split(token).join('<hidden>').slice(0, 500));
        }
        return retry.ok;
      }
    }
    return response.ok;
  }

  async function takeThreadControl(psid) {
    for (const action of ['take_thread_control', 'request_thread_control']) {
      try {
        const response = await fetchImpl(`https://graph.facebook.com/v21.0/me/${action}?access_token=${encodeURIComponent(settings.pageToken)}`, {
          method: 'POST',
          headers: { 'content-type': 'application/json' },
          body: JSON.stringify({ recipient: { id: psid } }),
        });
        if (response.ok) return true;
      } catch {
        // thử cách tiếp theo
      }
    }
    console.error('facebook thread control failed');
    return false;
  }

  function showTyping(psid) {
    graph({ recipient: { id: psid }, sender_action: 'typing_on' }).catch((error) => {
      console.error('facebook typing failed', scrubSecret(error));
    });
  }

  // Tin dài hơn giới hạn Messenger (2000 ký tự) được chia thành nhiều tin, không cắt giữa link.
  // Câu trả lời đầu tiên của khách trong một dịp lễ: mở đầu bằng lời chào dịp đó, một lần mỗi khách mỗi dịp.
  async function withHolidayGreeting(psid, text) {
    // Các câu trả lời sớm (địa chỉ, số điện thoại, đơn, gặp nhân viên) chưa tải danh mục: tải ở đây khi cần chào.
    if (!turnCatalog.has(psid) && !turnCatalogTried.has(psid) && apiKey) {
      turnCatalogTried.add(psid);
      try {
        const loaded = await loadCatalog();
        if (loaded?.ok !== false) turnCatalog.set(psid, loaded);
      } catch {
        // không tải được thì bỏ qua lời chào, không đổi câu trả lời
      }
    }
    const holiday = turnCatalog.get(psid)?.holiday;
    const key = holidayKey(holiday);
    if (!key || !String(text || '').trim()) return text;
    const done = holidayGreeted.get(psid) || [];
    if (done.includes(key)) return text;
    const greeting = holidayGreeting(holiday, turnCatalog.get(psid), turnMessage.get(psid) || '');
    if (!greeting) return text;
    holidayGreeted.set(psid, [...done, key].slice(-12));
    return greeting + '\n' + text;
  }

  // Khi đang trả lời bình luận, mọi tin gửi đi dùng comment_id thay cho PSID.
  let sendTarget = null;
  let lastCommentSendOk = true;

  async function say(psid, text) {
    text = await withHolidayGreeting(psid, text);
    const parts = splitMessengerText(text, MESSENGER_PART_LIMIT);
    if (!parts.length) return;
    const recipient = sendTarget || { id: psid };
    if (!sendTarget) await graph({ recipient: { id: psid }, sender_action: 'typing_on' });
    const delay = pace && !sendTarget ? (typeof typePaceMs === 'function' ? typePaceMs(parts[0]) : typingDelayMs(parts[0])) : 0;
    if (delay > 0) await wait(delay);
    let ok = true;
    for (const body of parts) {
      const sent = await graph({
        recipient,
        ...(sendTarget ? {} : { messaging_type: 'RESPONSE' }),
        message: { text: body, metadata: 'mocqua-bot' },
      });
      if (sent === false) ok = false;
    }
    if (sendTarget && !ok) lastCommentSendOk = false;
    return ok;
  }

  async function deliverOrder(psid, text) {
    const loose = extractOrder(text);
    if (!loose) return;
    const turns = remember(psid, 'user', text);
    if (!catalogItems.length) {
      try {
        const loaded = await loadCatalog();
        catalogItems = Array.isArray(loaded?.items) ? loaded.items : [];
      } catch {
        catalogItems = [];
      }
    }
    const blob = turns.filter((turn) => turn.role === 'user').map((turn) => turn.text).join('\n');
    const confirmed = extractConfirmedOrder(blob, catalogItems);
    const summary = turns.map((turn) => `${turn.role === 'model' ? 'Mộc Quả' : 'Khách'}: ${turn.text}`).join('\n');
    const signature = confirmed ? `${confirmed.phone}|${confirmed.items.join('|')}` : loose.phone;
    {
      const lead = leadOf(psid);
      const phone = findVietnamesePhone(text) || loose.phone;
      lead.phone = phone;
      lead.at = now();
      const name = confirmed?.name || leadName(text);
      if (name) lead.name = name;
      if (!lead.phones.includes(phone)) lead.phones.push(phone);
    }
    if (sentOrders.get(psid) !== signature) {
      sentOrders.set(psid, signature);
      const note = confirmed
        ? `${formatFacebookOrder({ ...confirmed, psid })}\n\n${summary}`
        : `📩 KHÁCH FACEBOOK MUỐN ĐẶT\nPSID: ${psid}\nĐiện thoại: ${loose.phone}\n\n${summary}`;
      await sendOwner(note);
    }
    remember(psid, 'model', ORDER_REPLY);
    await say(psid, ORDER_REPLY);
  }

  async function handoff(psid, reason) {
    pause(psid);
    await sendOwner(`👤 Facebook cần người thật.\n${reason}\nPSID: ${psid}`);
  }

  function takeGeminiAlert(psid) {
    const t = now();
    if (geminiAlerts.size > 500) {
      for (const [id, at] of geminiAlerts) {
        if (t - at >= FAIL_ALERT_PSID_MS) geminiAlerts.delete(id);
      }
    }
    const last = geminiAlerts.get(psid) || 0;
    if (last && t - last < FAIL_ALERT_PSID_MS) return false;
    if (geminiAlertGlobalAt && t - geminiAlertGlobalAt < FAIL_ALERT_GLOBAL_MS) return false;
    geminiAlerts.set(psid, t);
    geminiAlertGlobalAt = t;
    return true;
  }

  const catalogAlerts = new Map();
  let catalogAlertGlobalAt = 0;

  function takeCatalogAlert(psid) {
    const t = now();
    const last = catalogAlerts.get(psid) || 0;
    if (last && t - last < FAIL_ALERT_PSID_MS) return false;
    if (catalogAlertGlobalAt && t - catalogAlertGlobalAt < FAIL_ALERT_GLOBAL_MS) return false;
    catalogAlerts.set(psid, t);
    catalogAlertGlobalAt = t;
    return true;
  }

  async function notifyCatalogDown(psid, text) {
    if (!takeCatalogAlert(psid)) return;
    const snippet = String(text || '').trim().slice(0, 300);
    try {
      await sendOwner(`⚠️ Bot chưa tải được danh mục cửa hàng. Khách vẫn nhận câu xem website.\nPSID: ${psid}\nKhách nhắn: ${snippet}`);
    } catch (error) {
      console.error('catalog alert failed', scrubSecret(error));
    }
  }

  async function notifyGeminiDown(psid, text) {
    if (!takeGeminiAlert(psid)) return;
    const snippet = String(text || '').trim().slice(0, 300);
    const notice = scrubSecret(`⚠️ Bot chưa trả lời được (Gemini lỗi).\nPSID: ${psid}\nKhách nhắn: ${snippet}`);
    try {
      await sendOwner(notice);
    } catch (error) {
      console.error('facebook owner alert failed', scrubSecret(error));
    }
  }

  // Trả lời riêng (private reply) cho khách bình luận vào bài viết của Page.
  // Bình luận không đi qua webhook messages, nên phải gửi bằng comment_id.
  const commentReplied = new Map();
  const commentBusy = new Set();
  async function replyToComment(comment) {
    const commentId = String(comment?.commentId || '');
    const text = String(comment?.text || '').trim();
    if (!commentId || !text) return { sent: false, reason: 'empty' };
    if (commentReplied.has(commentId) || commentBusy.has(commentId)) return { sent: false, reason: 'duplicate' };
    commentBusy.add(commentId);
    const key = `comment:${commentId}`;
    const previousTarget = sendTarget;
    sendTarget = { comment_id: commentId };
    try {
      const postText = String(comment?.postText || '').trim().slice(0, 600);
      const asked = postText
        ? `${text}
(Khách bình luận vào bài viết của Page. Nội dung bài viết: ${postText})`
        : `${text}
(Khách bình luận vào một bài viết của Page.)`;
      turnCatalog.delete(key);
      turnCatalogTried.delete(key);
      lastCommentSendOk = true;
      await respond(key, [asked], { comment: true });
      const ok = lastCommentSendOk;
      // Gửi hỏng (ví dụ thiếu quyền) thì không ghi đã trả lời, để lần gửi lại của Meta còn thử lại.
      if (ok === false) return { sent: false, reason: 'send-failed' };
      commentReplied.set(commentId, now());
      if (commentReplied.size > 500) {
        for (const [id, at] of commentReplied) {
          if (now() - at > 7 * 24 * 60 * 60 * 1000) commentReplied.delete(id);
        }
      }
      return { sent: true };
    } finally {
      sendTarget = previousTarget;
      commentBusy.delete(commentId);
      turnCatalog.delete(key);
      turnMessage.delete(key);
    }
  }

  async function respond(psid, texts, options = {}) {
    if (!options.comment && isPaused(psid)) return;
    const text = texts.join('\n').trim();
    if (!text) return;
    const context = postContextOf(psid);
    turnCatalog.delete(psid);
    turnCatalogTried.delete(psid);
    turnMessage.set(psid, text);
    if (wantsHuman(text)) {
      rememberPhoneFromHandoff(psid, text);
      await handoff(psid, `Khách nhắn: ${humanNote(text)}`);
      await say(psid, HUMAN_REPLY);
      return;
    }
    if (extractOrder(text) && (texts.length === 1 || findVietnamesePhone(text))) {
      await deliverOrder(psid, text);
      return;
    }
    const leadPhone = findVietnamesePhone(text);
    if (leadPhone) {
      await deliverLead(psid, text, leadPhone);
      return;
    }
    if (!takeSlot(psid)) {
      if (markWarned(psid)) await say(psid, RATE_TEXT);
      return;
    }
    const priorTurns = historyOf(psid);
    if (asksShopAddress(text)) {
      const line = shopAddressReply();
      remember(psid, 'user', text);
      remember(psid, 'model', line);
      await say(psid, line);
      return;
    }
    let reply = FALLBACK;
    let geminiFailed = !apiKey;
    let catalogDown = false;
    if (apiKey) {
      let catalog;
      try {
        catalog = await loadCatalog();
      } catch (error) {
        console.error('catalog', scrubSecret(error));
        catalog = { ok: false, items: [] };
      }
      catalogItems = Array.isArray(catalog?.items) ? catalog.items : [];
      if (catalog?.ok === false) turnCatalog.delete(psid);
      else turnCatalog.set(psid, catalog);
      if (catalog?.ok === false) {
        catalogDown = true;
      } else {
        try {
          remember(psid, 'user', text);
          const turn = buildAssistant(context ? `${text}\n(Khách mở khung chat từ một bài viết của Page. Nội dung bài viết, chỉ để biết khách đang xem món nào, không phải câu hỏi của khách: ${context})` : text, priorTurns, catalog, { consecutive: texts.length > 1, leadHint: leadHint(psid) });
          reply = await generate({ apiKey, model, system: turn.system, contents: turn.contents });
          geminiFailed = false;
        } catch (error) {
          console.error('facebook assistant failed', scrubSecret(error));
          reply = catalogAnswer(catalog, text) || FALLBACK;
          geminiFailed = true;
        }
      }
    }
    if (catalogDown) {
      remember(psid, 'user', text);
      const warm = await withWelcome(psid, CATALOG_WARM, priorTurns, true);
      remember(psid, 'model', warm);
      await say(psid, warm);
      await notifyCatalogDown(psid, text);
      return;
    }
    const hint = leadHint(psid);
    reply = shapeReply(reply, {
      allowSlogan: !geminiFailed && isFirstGreeting(priorTurns, text),
      message: text,
      full: true,
    });
    if (!geminiFailed) reply = preferLandingLinks(reply, catalogItems);
    // Combo tiết kiệm cho món khách hỏi: ghép bằng code, không phụ thuộc Gemini. Không thêm vào câu từ chối ngoài lề.
    if (turnCatalog.has(psid) && reply && reply !== OFF_TOPIC_REPLY) {
      const mention = comboMention({ ...turnCatalog.get(psid), items: catalogItems }, text, reply);
      if (mention) {
        const lines = reply.split('\n');
        const askAt = lines.findIndex((line) => asksForPhone(line));
        if (askAt >= 0) lines.splice(askAt, 0, mention);
        else lines.push(mention);
        reply = lines.join('\n');
      }
    }
    if (geminiFailed) await notifyGeminiDown(psid, text);
    if (!geminiFailed) {
      const lead = leadOf(psid);
      lead.turns += 1;
      lead.at = now();
      // Sau khi báo giá hoặc gợi ý món, mời để lại thông tin nếu chưa mời gần đây.
      if (!hint && !lead.phone && reply && reply !== OFF_TOPIC_REPLY && !asksForPhone(reply)
          && /https?:\/\/(?:www\.)?mocqua\.com\/(?:m|san-pham)\//.test(reply)) {
        reply += '\nAnh/chị cần em tư vấn thêm hoặc muốn đặt hàng, cứ để lại số điện thoại để Mộc Quả gọi lại hỗ trợ nhé.';
        const contact = shopContactLine();
        if (contact && !reply.includes(contact)) reply += `\n${contact}`;
      }
      if (asksForPhone(reply)) {
        if (hint && !/(muốn mua|mua|đặt|lấy|chốt|order)/iu.test(text)) {
          const stripped = withoutPhoneAsk(reply);
          if (stripped) reply = stripped;
        } else if (lead.phone) {
          const stripped = withoutPhoneAsk(reply);
          if (stripped) reply = stripped;
        }
        if (!lead.phone && asksForPhone(reply)) lead.askedAtTurn = lead.turns;
      }
    }
    reply = await withWelcome(psid, reply, priorTurns, geminiFailed, text);
    remember(psid, 'model', reply);
    await say(psid, reply);
  }

  // Lời chào của bot ở tin đầu tiên của khách (thay cho tin chào tự động của Meta).
  // Khách đến từ bài viết sản phẩm: nhắc ngắn món đó kèm link landing/trang món và giá từ danh mục.
  // Chỉ chào khi tin đầu của khách chỉ là lời chào. Khách đã hỏi món/giá thì trả lời thẳng, không thêm lời chào.
  async function withWelcome(psid, reply, priorTurns, geminiFailed, asked = '') {
    if (welcomed.has(psid) || (priorTurns && priorTurns.length) || !String(reply || '').trim()) return reply;
    welcomed.add(psid);
    if (reply === OFF_TOPIC_REPLY) return reply;
    if (isGreetingOnly(asked)) return WELCOME_TEXT;
    return reply;
  }

  function takeBurst(psid) {
    const burst = bursts.get(psid);
    if (!burst) return null;
    bursts.delete(psid);
    burstChanged();
    if (burst.timer != null) {
      clearSchedule(burst.timer);
      burst.timer = null;
    }
    return burst;
  }

  function arm(psid, burst) {
    if (burst.timer != null) clearSchedule(burst.timer);
    burst.seq += 1;
    const seq = burst.seq;
    const elapsed = Math.max(0, now() - burst.startedAt);
    const delay = Math.min(QUIET_MS, Math.max(0, MAX_WAIT_MS - elapsed));
    burst.dueAt = now() + delay;
    if (durableBursts) {
      burst.timer = null;
      burstChanged();
      return;
    }
    burst.timer = schedule(() => flushIfCurrent(psid, seq), delay);
  }

  function flushIfCurrent(psid, seq) {
    return onLane(psid, () => {
      const current = bursts.get(psid);
      if (!current || current.seq !== seq) return undefined;
      return flushBody(psid);
    }).catch((error) => {
      console.error('facebook', scrubSecret(error));
    });
  }

  function burstChanged() {
    if (!durableBursts || typeof onBurstChange !== 'function') return;
    try {
      const result = onBurstChange(exportBursts());
      if (result && typeof result.catch === 'function') result.catch(() => {});
    } catch {
      // lưu hỏng thì vẫn trả lời theo bộ nhớ
    }
  }

  function exportBursts() {
    const out = {};
    for (const [psid, burst] of bursts) {
      out[psid] = {
        texts: burst.texts.slice(),
        startedAt: burst.startedAt,
        dueAt: burst.dueAt ?? null,
        seq: burst.seq,
        typed: Boolean(burst.typed),
      };
    }
    return out;
  }

  function freshBurst(fields = {}) {
    let resolve = () => {};
    const done = new Promise((settle) => { resolve = settle; });
    return { texts: [], startedAt: now(), done, resolve, timer: null, seq: 0, typed: false, dueAt: null, ...fields };
  }

  function pushBurst(psid, text) {
    let burst = bursts.get(psid);
    if (!burst) {
      burst = freshBurst();
      bursts.set(psid, burst);
    }
    burst.texts.push(text);
    if (!burst.typed) {
      burst.typed = true;
      showTyping(psid);
    }
    arm(psid, burst);
    // Workers: không chờ cụm tin; alarm của Durable Object sẽ trả lời khi tới hạn.
    return durableBursts ? undefined : burst.done;
  }

  async function flushBody(psid) {
    const burst = takeBurst(psid);
    if (!burst) return;
    try {
      if (burst.texts.length) await respond(psid, burst.texts);
    } catch (error) {
      console.error('facebook', scrubSecret(error));
    } finally {
      burst.resolve();
    }
  }

  function beginText(psid, text) {
    if (isPaused(psid)) return {};
    if (wantsHuman(text)) {
      const burst = takeBurst(psid);
      const all = [...(burst?.texts || []), text].join('\n');
      return {
        immediate: (async () => {
          try {
            rememberPhoneFromHandoff(psid, all);
            await handoff(psid, `Khách nhắn: ${humanNote(all)}`);
            await say(psid, HUMAN_REPLY);
          } finally {
            burst?.resolve();
          }
        })(),
      };
    }
    // Số điện thoại đơn lẻ chờ gom cùng các tin tên, địa chỉ hoặc món khách gửi liền sau.
    if (extractOrder(text)) {
      const burst = takeBurst(psid);
      return {
        immediate: (async () => {
          try {
            for (const line of burst?.texts || []) remember(psid, 'user', line);
            await deliverOrder(psid, text);
          } finally {
            burst?.resolve();
          }
        })(),
      };
    }
    if (isOver(psid) && !findVietnamesePhone(text)) {
      if (markWarned(psid)) return { immediate: say(psid, RATE_TEXT) };
      return {};
    }
    return { after: pushBurst(psid, text) };
  }

  function bufferText(psid, text) {
    let follow = Promise.resolve();
    const queued = onLane(psid, () => {
      const outcome = beginText(psid, text);
      follow = outcome.after || Promise.resolve();
      return outcome.immediate;
    });
    return queued.then(() => follow);
  }

  function dispatch(event) {
    if (event.delivery || event.read) return null;
    const message = event.message;
    if (message?.is_echo) {
      if (message.metadata === 'mocqua-bot') return null;
      const customer = event.recipient?.id;
      if (!customer) return null;
      return onLane(customer, async () => {
        const burst = takeBurst(customer);
        try {
          await handoff(customer, 'Nhân viên đã trả lời trên trang Facebook.');
        } finally {
          burst?.resolve();
        }
      });
    }
    if (event.postback) {
      const psid = event.sender?.id;
      if (!psid) return null;
      const text = String(event.postback.title || event.postback.payload || '').trim();
      if (!text) return null;
      return onLane(psid, async () => {
        await flushBody(psid);
        await respond(psid, [text]);
      });
    }
    // Khách bấm "Gửi tin nhắn" trên bài viết: Meta chèn nội dung bài vào khung chat. Không trả lời nội dung đó,
    // chỉ ghi nhớ làm ngữ cảnh món khách đang xem.
    if (event.referral && !message && !event.postback) {
      const psid = event.sender?.id;
      if (psid) rememberPostContext(psid, referralText(event.referral));
      return null;
    }
    if (!message) return null;
    const psid = event.sender?.id;
    if (!psid) return null;
    if (message.referral) rememberPostContext(psid, referralText(message.referral));
    if (isSharedPost(message)) {
      const shared = typeof message.text === 'string' ? message.text.trim() : '';
      rememberPostContext(psid, shared || sharedPostText(message));
      if (welcomed.has(psid) || historyOf(psid).length || isPaused(psid)) return null;
      welcomed.add(psid);
      return say(psid, WELCOME_TEXT);
    }
    const text = typeof message.text === 'string' ? message.text.trim() : '';
    if (!text && message.attachments?.length) {
      if (isPaused(psid)) return null;
      return (async () => {
        await sendOwner(`📎 Khách Facebook gửi ảnh hoặc tệp. PSID: ${psid}`);
        await say(psid, 'Mộc Quả sẽ xem ảnh và trả lời sớm.');
      })();
    }
    if (text) return bufferText(psid, text);
    return null;
  }

  const handle = async function handle(payload) {
    if (payload?.object !== 'page') return;
    const waits = [];
    for (const entry of payload.entry || []) {
      for (const event of entry.messaging || []) {
        const wait = dispatch(event);
        if (wait) waits.push(wait);
      }
    }
    await Promise.all(waits);
  };

  // Xếp hàng mọi bình luận trên cùng một làn để đích gửi (comment_id) không lẫn giữa các lượt.
  handle.replyToComment = (comment) => onLane('comment-replies', () => replyToComment(comment));
  handle.exportCommentReplies = () => [...commentReplied];
  handle.importCommentReplies = (saved) => {
    if (!Array.isArray(saved)) return;
    for (const pair of saved) if (Array.isArray(pair)) commentReplied.set(pair[0], pair[1]);
  };

  // Chỉ dùng khi durableBursts: khôi phục cụm tin đã lưu (sau khi Durable Object bị thu hồi).
  handle.restoreBursts = (saved) => {
    if (!saved || typeof saved !== 'object') return;
    for (const [psid, item] of Object.entries(saved)) {
      if (bursts.has(psid) || !item || !Array.isArray(item.texts)) continue;
      bursts.set(psid, freshBurst({
        texts: item.texts.map(String),
        startedAt: Number(item.startedAt) || now(),
        dueAt: Number.isFinite(item.dueAt) ? item.dueAt : null,
        seq: Number(item.seq) || 0,
        typed: Boolean(item.typed),
      }));
    }
  };
  handle.exportBursts = exportBursts;
  handle.nextBurstDueAt = () => {
    let next = null;
    for (const burst of bursts.values()) {
      if (burst.dueAt == null) continue;
      if (next == null || burst.dueAt < next) next = burst.dueAt;
    }
    return next;
  };
  // Trả lời các cụm đã tới hạn. Gọi từ alarm của Durable Object.
  handle.flushDueBursts = async () => {
    const jobs = [];
    for (const [psid, burst] of [...bursts]) {
      if (burst.dueAt != null && burst.dueAt <= now()) jobs.push(flushIfCurrent(psid, burst.seq));
    }
    await Promise.all(jobs);
  };
  // Chờ mọi hàng xử lý theo khách đang chạy xong.
  handle.idle = async () => {
    for (let i = 0; i < 50 && lanes.size; i += 1) {
      await Promise.all([...lanes.values()]);
    }
  };
  handle.exportState = () => ({
    history: [...history],
    paused: [...paused],
    rates: [...rates],
    warned: [...warned],
    geminiAlerts: [...geminiAlerts],
    sentOrders: [...sentOrders],
    catalogAlerts: [...catalogAlerts],
    geminiAlertGlobalAt,
    catalogAlertGlobalAt,
    catalogItems,
    leads: [...leads],
    holidayGreeted: [...holidayGreeted],
    postContext: [...postContext],
    welcomed: [...welcomed],
  });
  handle.importState = (saved) => {
    if (!saved || typeof saved !== 'object') return;
    const fill = (map, entries) => {
      if (!Array.isArray(entries)) return;
      map.clear();
      for (const pair of entries) if (Array.isArray(pair)) map.set(pair[0], pair[1]);
    };
    fill(history, saved.history);
    fill(paused, saved.paused);
    fill(rates, saved.rates);
    fill(warned, saved.warned);
    fill(geminiAlerts, saved.geminiAlerts);
    fill(sentOrders, saved.sentOrders);
    fill(catalogAlerts, saved.catalogAlerts);
    fill(leads, saved.leads);
    fill(holidayGreeted, saved.holidayGreeted);
    fill(postContext, saved.postContext);
    welcomed.clear();
    if (Array.isArray(saved.welcomed)) for (const id of saved.welcomed) welcomed.add(id);
    geminiAlertGlobalAt = Number(saved.geminiAlertGlobalAt) || 0;
    catalogAlertGlobalAt = Number(saved.catalogAlertGlobalAt) || 0;
    if (Array.isArray(saved.catalogItems) && saved.catalogItems.length) catalogItems = saved.catalogItems;
  };
  return handle;
}

function positiveInt(value, fallback) {
  const n = Number(value);
  return Number.isInteger(n) && n > 0 ? n : fallback;
}
