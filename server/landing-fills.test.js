import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import vm from 'node:vm';

const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'mocqua-fills-'));
process.env.DB_PATH = path.join(dir, 'shop.sqlite');
process.env.ADMIN_PASSWORD = 'fills-test-pass';
process.env.LANDING_AI = '0';
delete process.env.CATALOG_GITHUB_TOKEN;
delete process.env.SEO_INDEXING;

test('Bản 4 đã chọn hiện chỗ điền cho khách dù còn chữ lưu của bản khác', async () => {
  const { createApp } = await import('./index.js');
  const { ban4Document, applyBan4Fills } = await import('./landing-ban4.js');
  const app = createApp();
  const server = app.listen(0);
  const base = 'http://127.0.0.1:' + server.address().port;
  try {
    const login = await fetch(base + '/api/admin/login', {
      method: 'POST', headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ password: 'fills-test-pass' }),
    });
    const cookie = (login.headers.get('set-cookie') || '').split(';')[0];
    const headers = { cookie, 'content-type': 'application/json' };
    const request = async (url, data, method = 'POST') => {
      const res = await fetch(base + url, { method, headers, body: data === undefined ? undefined : JSON.stringify(data) });
      assert.ok(res.ok, url + ' ' + res.status);
      return res.json();
    };
    const { page } = await request('/api/admin/landings', { productId: 'vz-gg-cb-xc', sku: 'VZ-GG-CB2XC-200', tone: 'tet' });
    const admin = '/api/admin/landings/' + page.id;
    await request(admin, { edition: 'v4' });
    await request(admin + '/publish', { published: true });
    await request('/api/admin/landings/enabled', { enabled: true });
    await request('/api/admin/landings/voice', { voice: 'public' });

    const fills = {
      'lô hàng mới?': 'Shop luôn giao lô mới đảm bảo date mới nhất',
      'thời gian giao nội thành và đi tỉnh': 'Tùy tỉnh thành nếu ngoài Tp ,đơn vị tỉnh theo thời gian bưu điện 3 -4 ngày',
      'cách gói chống sốc': 'Bảo đảm sản phẩm tốt trong bao bì',
      'quy trình đổi hoặc bù khi túi rách, hở mép': 'Chụp zalo gửi shop',
    };
    const damage = 'quy trình đổi hoặc bù khi túi rách, hở mép';
    await request(admin + '/fills', { fills: { ...fills, [damage]: '' } });
    const editor = await request(admin + '/voice', undefined, 'GET');
    await request(admin + '/voice', { ...editor.base, intro: 'Chữ riêng của bản trước.' });

    const partial = await (await fetch(base + page.path)).text();
    assert.match(partial, /land--v4/);
    assert.match(partial, /Shop luôn giao lô mới đảm bảo date mới nhất\./);
    assert.match(partial, /Tùy tỉnh thành nếu ngoài TP, đơn vị tỉnh theo thời gian bưu điện 3–4 ngày\./);
    assert.doesNotMatch(partial, /Anh điền|Chỗ cần điền|Chụp zalo gửi shop|Chữ riêng của bản trước\./);
    const preview = await (await fetch(base + page.path + '?xem=v2', { headers: { cookie } })).text();
    assert.match(preview, /Anh điền: quy trình đổi hoặc bù khi túi rách, hở mép/);
    assert.doesNotMatch(preview, /Anh điền: lô hàng mới/);
    const anonymous = await (await fetch(base + page.path + '?xem=v2')).text();
    assert.doesNotMatch(anonymous, /Anh điền/);

    await request(admin + '/fills', { fills });
    const pub = await (await fetch(base + page.path)).text();
    const main = pub.slice(pub.indexOf('<main'), pub.indexOf('</main>'));
    const care = main.slice(main.indexOf('<h2>Bảo quản &amp; giao nhận</h2>'), main.indexOf('<h2>Hợp với ai</h2>'));
    for (const text of ['Shop luôn giao lô mới đảm bảo date mới nhất.', 'Thời gian giao hàng: Tùy tỉnh thành', 'Đóng gói: Bảo đảm sản phẩm tốt trong bao bì.', 'Nếu túi rách hoặc hở mép, chụp ảnh gửi Zalo. Chụp zalo gửi shop.']) {
      assert.ok(care.includes(text), text);
    }
    assert.equal((main.match(/class="land__faq"/g) || []).length, 3);
    assert.doesNotMatch(pub, /Anh điền|Chỗ cần điền|không bịa tỉ lệ/);
    const stored = await request(admin + '/voice', undefined, 'GET');
    assert.deepEqual(Object.fromEntries(stored.placeholders.map((item) => [item.key, item.value])), fills);
    assert.equal(stored.saved.intro, 'Chữ riêng của bản trước.');

    await request(admin + '/fills', { fills: { [damage]: '<script>alert(1)<\/script>' } });
    const escaped = await (await fetch(base + page.path)).text();
    assert.match(escaped, /&lt;script&gt;alert\(1\)&lt;\/script&gt;/);
    assert.doesNotMatch(escaped, /<script>alert/);

    const empty = JSON.stringify(applyBan4Fills(ban4Document({ id: 'vz-gg-cb-xc' }), {}));
    assert.doesNotMatch(empty, /Anh điền|Thời gian giao hàng:|Đóng gói:/);

    await request(admin, { edition: 'cuon' });
    assert.match(await (await fetch(base + page.path)).text(), /Chữ riêng của bản trước\./);
    await request('/api/admin/landings/voice', { voice: 'off' });
    await request(admin, { edition: 'v4' });
    assert.doesNotMatch(await (await fetch(base + page.path)).text(), /land--v4/);
  } finally {
    server.close();
  }
});

test('admin khóa nút khi đang lưu chỗ điền và báo kết quả', async () => {
  const src = fs.readFileSync(new URL('../web/js/landing-admin.js', import.meta.url), 'utf8');
  const code = src.slice(src.indexOf('function readFillInputs'), src.indexOf('async function renderVoice'));
  const button = { disabled: false, textContent: 'Lưu chỗ điền' };
  const note = { textContent: '', style: {} };
  const box = {
    querySelector: (sel) => ({ '#fill-save': button, '#fill-note': note })[sel],
    querySelectorAll: (sel) => sel === '[data-fill-key]' ? [{ value: 'cách gói chống sốc' }] : [{ value: 'Gói kỹ' }],
  };
  let resolve, reject, calls = 0;
  const errors = [];
  const context = vm.createContext({
    root: { querySelector: () => box }, Intl, Date, JSON,
    api: () => { calls += 1; return new Promise((a, b) => { resolve = a; reject = b; }); },
    fail: (error) => errors.push(error.message),
  });
  vm.runInContext(code, context);
  const first = context.storeFills('lp');
  assert.equal(button.disabled, true);
  await context.storeFills('lp');
  assert.equal(calls, 1);
  resolve({});
  await first;
  assert.equal(button.disabled, false);
  assert.match(note.textContent, /^Đã lưu lúc \d{2}:\d{2}$/);

  const second = context.storeFills('lp');
  reject(new Error('Mất mạng'));
  await second;
  assert.equal(button.disabled, false);
  assert.match(note.textContent, /Chưa lưu được: Mất mạng/);
  assert.deepEqual(errors, ['Mất mạng']);
  assert.match(src, /Chữ đã điền hiện cho khách ở Bản 3 và Bản 4\./);
});
