const MODEL_NAME = /^[A-Za-z0-9][A-Za-z0-9._-]{0,80}$/;

export function resolveModel(value = process.env.GEMINI_MODEL) {
  const model = String(value || 'gemini-3.5-flash-lite').trim();
  if (!MODEL_NAME.test(model)) throw new Error('model');
  return model;
}

export async function generateReply({ apiKey, model, system, contents, fetchImpl = globalThis.fetch, timeoutMs = 20000, attempt = 0, noRetry = false }) {
  const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent`;
  const response = await fetchImpl(url, {
    method: 'POST',
    headers: {
      'content-type': 'application/json',
      'x-goog-api-key': apiKey,
    },
    body: JSON.stringify({
      systemInstruction: { parts: [{ text: system }] },
      contents,
      generationConfig: { temperature: 0.4, maxOutputTokens: 2048 },
    }),
    signal: AbortSignal.timeout(timeoutMs),
  });
  if (!response.ok) {
    console.error('gemini request failed', response.status);
    // 503/429/500 là lỗi tạm thời phía Gemini: thử lại tối đa 2 lần, cách nhau ngắn.
    if ([429, 500, 502, 503, 504].includes(response.status) && attempt < 2 && !noRetry) {
      await new Promise((resolve) => setTimeout(resolve, 700 * (attempt + 1)));
      return generateReply({ apiKey, model, system, contents, fetchImpl, timeoutMs, attempt: attempt + 1, noRetry });
    }
    throw new Error('gemini-http');
  }
  const data = await response.json();
  const parts = data?.candidates?.[0]?.content?.parts || [];
  const reply = parts.filter((part) => part && !part.thought && part.text).map((part) => part.text).join('\n').trim();
  if (data?.candidates?.[0]?.finishReason === 'MAX_TOKENS') {
    // Không gửi câu trả lời bị đứt giữa chừng.
    if (attempt === 0) {
      return generateReply({
        apiKey, model, fetchImpl, timeoutMs, attempt: 1,
        system: system + '\nTrả lời ngắn hơn, chỉ giữ các ý chính, viết trọn câu và trọn link.',
        contents,
      });
    }
    throw new Error('gemini-truncated');
  }
  if (!reply) throw new Error('gemini-empty');
  return reply;
}
