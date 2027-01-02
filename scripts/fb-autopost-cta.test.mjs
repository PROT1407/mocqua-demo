import assert from 'node:assert/strict';
import fs from 'node:fs';
import test from 'node:test';
import { publishWithMessenger, withMessengerLine, MESSENGER_URL, MESSENGER_LINE } from './fb-autopost-cta.mjs';

const link = 'https://mocqua.com/m/mit-thai-say-gion-fresh-healthy-tet';
function setup(postResult = () => Response.json({ id: '1441431622387090_123' }), pageStatus = 200) {
  const calls = [];
  const photos = [];
  const logs = [];
  const args = {
    graph: 'https://graph.facebook.com/v21.0',
    pageId: '1441431622387090',
    token: 'test-token',
    caption: 'Mít thái sấy giòn.\n#mocqua',
    link,
    log: (s) => logs.push(s),
    postPhoto: async (caption) => { photos.push(caption); return 'photo-post'; },
    fetchImpl: async (url, init = {}) => {
      calls.push({ url: String(url), init });
      if ((init.method || 'GET') === 'GET') return new Response('', { status: pageStatus });
      return postResult();
    },
  };
  return { args, calls, photos, logs };
}

test('bài tự đăng lên trang sản phẩm có nút gửi tin nhắn, giữ nguyên caption', async () => {
  const { args, calls, photos } = setup();
  assert.equal(await publishWithMessenger(args), '1441431622387090_123');
  const posts = calls.filter(c => c.init.method === 'POST');
  assert.equal(posts.length, 1);
  assert.equal(posts[0].url, 'https://graph.facebook.com/v21.0/1441431622387090/feed');
  const body = new URLSearchParams(posts[0].init.body);
  assert.equal(body.get('message'), args.caption);
  assert.equal(body.get('link'), link);
  assert.deepEqual(JSON.parse(body.get('call_to_action')), { type: 'MESSAGE_PAGE', value: { app_destination: 'MESSENGER' } });
  assert.equal(body.has('access_token'), false);
  assert.equal(posts[0].init.headers.authorization, 'Bearer test-token');
  assert.deepEqual(photos, []);
});

test('dòng Messenger nằm trước hashtag và không bị lặp', () => {
  assert.equal(MESSENGER_URL, 'https://m.me/1441431622387090');
  const input = 'Chúc năm mới.\n\n#MộcQuả #Tết\n';
  const out = withMessengerLine(input);
  assert.equal(out, 'Chúc năm mới.\n' + MESSENGER_LINE + '\n#MộcQuả #Tết');
  assert.equal(withMessengerLine(out), out);
  assert.equal(withMessengerLine('Xin chào.'), 'Xin chào.\n' + MESSENGER_LINE);
  assert.equal(withMessengerLine('Xin chào. #mocqua #tet'), 'Xin chào.\n' + MESSENGER_LINE + '\n#mocqua #tet');
  assert.equal(withMessengerLine('Nội dung\n#mocqua\n#tet'), 'Nội dung\n' + MESSENGER_LINE + '\n#mocqua\n#tet');
});

test('bài ảnh dự phòng vẫn có link Messenger khi thiếu trang hoặc Facebook từ chối rõ ràng', async () => {
  for (const t of [
    setup(() => Response.json({ error: { message: 'Rejected test-token' } }, { status: 400 })),
    setup(undefined, 404),
  ]) {
    assert.equal(await publishWithMessenger(t.args), 'photo-post');
    assert.deepEqual(t.photos, ['Mít thái sấy giòn.\n' + MESSENGER_LINE + '\n#mocqua']);
    assert.equal(t.logs.join('\n').includes('test-token'), false);
  }
  const t = setup();
  t.args.link = '';
  assert.equal(await publishWithMessenger(t.args), 'photo-post');
  assert.equal(t.calls.length, 0);
});

test('không đăng lại khi chưa rõ Facebook đã đăng hay chưa', async () => {
  for (const result of [
    () => Response.json({ error: { message: 'Server error' } }, { status: 500 }),
    () => Response.json({}),
    () => { throw new Error('timeout'); },
  ]) {
    const t = setup(result);
    await assert.rejects(publishWithMessenger(t.args));
    assert.deepEqual(t.photos, []);
    assert.equal(t.calls.filter(c => c.init.method === 'POST').length, 1);
  }
});

test('các đường đăng tự động đều dùng cách nhắn tin mới', () => {
  const runner = fs.readFileSync(new URL('./fb-autopost.mjs', import.meta.url), 'utf8');
  assert.equal((runner.match(/await publishWithMessenger\(/g) || []).length, 2);
  assert.match(runner, /postPhoto\(\{ pageId, token, caption: withMessengerLine\(draft\.caption\), jpegBytes: bytes \}\)/);
});
