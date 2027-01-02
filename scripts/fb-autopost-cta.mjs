// Nút "Gửi tin nhắn" chỉ giữ được trên bài link (đã kiểm tra bằng bài ẩn).
// Bài ảnh không hỗ trợ nút này nên thêm một dòng Messenger trước hashtag.
export const MESSENGER_URL = 'https://m.me/1441431622387090';
export const MESSENGER_LINE = '💬 Nhắn shop: ' + MESSENGER_URL;
const MESSAGE_CTA = { type: 'MESSAGE_PAGE', value: { app_destination: 'MESSENGER' } };

export function withMessengerLine(caption) {
  const text = String(caption || '').trimEnd();
  if (text.toLowerCase().includes(MESSENGER_URL.toLowerCase())) return text;
  if (!text) return MESSENGER_LINE;
  const lines = text.split('\n');
  let end = lines.length;
  while (end > 0) {
    const line = lines[end - 1].trim();
    if (!line || /^#[\p{L}\p{N}_]+(?:\s+#[\p{L}\p{N}_]+)*$/u.test(line)) end--;
    else break;
  }
  if (end === lines.length) {
    // Hashtag nằm cuối dòng nội dung: tách hashtag xuống dòng dưới.
    const last = lines[lines.length - 1];
    const inline = last.match(/^(.*?\S)\s+((?:#[\p{L}\p{N}_]+)(?:\s+#[\p{L}\p{N}_]+)*)$/u);
    if (inline) return [ ...lines.slice(0, -1), inline[1], MESSENGER_LINE, inline[2] ].join('\n');
    return text + '\n' + MESSENGER_LINE;
  }
  const before = lines.slice(0, end).join('\n').trimEnd();
  const tags = lines.slice(end).join('\n').trim();
  return [before, MESSENGER_LINE, tags].filter(Boolean).join('\n');
}

export function shopLink(value) {
  try {
    const u = new URL(String(value || ''));
    if (u.protocol === 'https:' && (u.hostname === 'mocqua.com' || u.hostname === 'www.mocqua.com') && !u.username && !u.password) return String(value);
  } catch { /* không có link hợp lệ */ }
  return '';
}

async function linkAvailable(link, fetchImpl) {
  try {
    const res = await fetchImpl(link, { method: 'GET', headers: { range: 'bytes=0-0' }, signal: AbortSignal.timeout(20000) });
    await res.body?.cancel().catch(() => {});
    return res.ok;
  } catch {
    return false;
  }
}

export async function publishWithMessenger({ graph, pageId, token, caption, link, postPhoto, fetchImpl = globalThis.fetch, log = console.log }) {
  const fallback = () => postPhoto(withMessengerLine(caption));
  const url = shopLink(link);
  if (!url) return fallback();
  if (!await linkAvailable(url, fetchImpl)) {
    log('::warning::Không mở được trang sản phẩm, đăng ảnh như cũ kèm link Messenger.');
    return fallback();
  }
  const safe = (value) => {
    let s = String(value || '');
    if (token) s = s.split(token).join('***');
    return s.replace(/EAA[A-Za-z0-9]+/g, '***').slice(0, 300);
  };
  const res = await fetchImpl(graph + '/' + encodeURIComponent(pageId) + '/feed', {
    method: 'POST',
    headers: { authorization: 'Bearer ' + token, 'content-type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({ message: String(caption || ''), link: url, call_to_action: JSON.stringify(MESSAGE_CTA) }),
    signal: AbortSignal.timeout(60000),
  });
  const data = await res.json().catch(() => ({}));
  if (res.ok && !data.error && data.id) return data.id;
  const msg = safe(data?.error?.message || ('HTTP ' + res.status));
  // Chỉ đăng lại dạng ảnh khi Facebook từ chối rõ ràng, tránh đăng trùng nếu chưa rõ kết quả.
  if (res.status === 400 && data.error) {
    log('::warning::Facebook từ chối bài link có nút nhắn tin: ' + msg + '. Đăng ảnh như cũ kèm link Messenger.');
    return fallback();
  }
  throw new Error('Facebook chưa đăng được bài link: ' + msg);
}
