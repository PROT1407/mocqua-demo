// Địa chỉ GET rẻ trên máy chủ AI. Chỉ gọi khi chủ shop bật công tắc trong admin.
export const DEFAULT_AI_SERVER_URL = 'https://mocqua-messenger.huydaigia1407.workers.dev';
export const DEFAULT_AI_HEALTH_URL = DEFAULT_AI_SERVER_URL + '/health';

export function aiHealthUrl(env = process.env) {
  const raw = String(env.AI_SERVER_HEALTH_URL ?? '').trim();
  const value = raw || DEFAULT_AI_HEALTH_URL;
  try {
    const url = new URL(value);
    if (url.protocol !== 'https:' && url.protocol !== 'http:') return '';
    return url.href;
  } catch {
    return '';
  }
}
