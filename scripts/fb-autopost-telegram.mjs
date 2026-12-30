// Gọi Telegram Bot API. Không in token.
export function telegramConfig(env = process.env) {
  const token = String(env.TELEGRAM_BOT_TOKEN || '').trim();
  const chatIds = String(env.TELEGRAM_CHAT_ID || '').split(',').map((s) => s.trim()).filter(Boolean);
  return { token, chatIds, enabled: Boolean(token && chatIds.length) };
}

function scrub(text, token) {
  let out = String(text || '');
  if (token) out = out.split(token).join('***');
  return out.replace(/bot\d+:[A-Za-z0-9_-]+/g, 'bot<hidden>').slice(0, 300);
}

export async function telegramCall(token, method, payload, fetchImpl = globalThis.fetch) {
  const res = await fetchImpl('https://api.telegram.org/bot' + token + '/' + method, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify(payload || {}),
    signal: AbortSignal.timeout(30000),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok || data.ok === false) {
    const err = new Error(scrub(data.description || ('HTTP ' + res.status), token));
    err.status = res.status;
    err.description = scrub(data.description || '', token);
    throw err;
  }
  return data.result;
}

export async function webhookBlocksPolling(token, fetchImpl = globalThis.fetch) {
  const info = await telegramCall(token, 'getWebhookInfo', {}, fetchImpl);
  return Boolean(info && info.url);
}
