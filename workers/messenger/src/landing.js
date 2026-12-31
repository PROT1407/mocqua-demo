// POST /api/landing-copy: cùng request/response với ai-server trên Render.
// Máy chủ cửa hàng gọi trực tiếp (không gửi Origin) vẫn được, như bản Express.
import { generateReply, resolveModel } from '../../../ai-server/src/gemini.js';
import { LANDING_SYSTEM, landingContents, landingReply } from '../../../ai-server/src/landing-copy.js';

const ALLOWED_ORIGINS = new Set(['https://mocqua.com', 'https://www.mocqua.com']);
const MAX_JSON_BYTES = 32 * 1024;

function positiveInt(value, fallback) {
  const n = Number(value);
  return Number.isInteger(n) && n > 0 ? n : fallback;
}

export async function handleLanding(request, env) {
  const origin = request.headers.get('origin');
  const cors = {};
  if (origin) {
    if (!ALLOWED_ORIGINS.has(origin)) {
      return Response.json({ error: 'Trang này chưa được phép gọi API.' }, { status: 403 });
    }
    cors['Access-Control-Allow-Origin'] = origin;
    cors['Vary'] = 'Origin';
    cors['Access-Control-Allow-Methods'] = 'GET, POST, OPTIONS';
    cors['Access-Control-Allow-Headers'] = 'Content-Type';
  }
  const reply = (data, status = 200) => Response.json(data, { status, headers: cors });

  if (request.method === 'OPTIONS') return new Response(null, { status: 204, headers: cors });
  if (request.method !== 'POST') return new Response('Method Not Allowed', { status: 405, headers: cors });

  try {
    const raw = await request.arrayBuffer();
    if (raw.byteLength > MAX_JSON_BYTES) return reply({ error: 'Nội dung gửi lên quá lớn.' }, 413);
    let body;
    const type = (request.headers.get('content-type') || '').split(';')[0].trim().toLowerCase();
    if (type === 'application/json' && raw.byteLength) {
      try {
        body = JSON.parse(new TextDecoder().decode(raw));
      } catch {
        return reply({ error: 'JSON không hợp lệ.' }, 400);
      }
      if (!body || typeof body !== 'object') return reply({ error: 'JSON không hợp lệ.' }, 400);
    }

    const ip = request.headers.get('cf-connecting-ip') || 'local';
    const limiter = env.CONVERSATIONS.get(env.CONVERSATIONS.idFromName(`landing-rate:${ip}`));
    const allowed = await limiter.takeLandingSlot(
      positiveInt(env.RATE_LIMIT_MAX, 60),
      positiveInt(env.RATE_LIMIT_WINDOW_MS, 10 * 60 * 1000),
    );
    if (!allowed) return reply({ error: 'Bạn gửi hơi nhanh. Đợi một lát rồi thử lại.' }, 429);

    const contents = landingContents(body);
    if (!contents) return reply({ error: 'Thiếu fact sản phẩm.' }, 400);
    const apiKey = env.GEMINI_API_KEY || '';
    if (!apiKey) return reply({ error: 'Chưa có khóa Gemini trên máy chủ.' }, 503);

    let model = 'gemini-3.5-flash-lite';
    try { model = resolveModel(env.GEMINI_MODEL); } catch { model = 'gemini-3.5-flash-lite'; }
    try {
      const text = landingReply(await generateReply({ apiKey, model, system: LANDING_SYSTEM, contents }));
      if (!text) return reply({ error: 'Bài viết chưa dùng được.' }, 502);
      return reply({ text });
    } catch (err) {
      console.error('landing copy failed', err instanceof Error ? err.message : 'error');
      return reply({ error: 'Chưa viết được lúc này.' }, 502);
    }
  } catch {
    console.error('request failed');
    return reply({ error: 'Máy chủ gặp lỗi.' }, 500);
  }
}
