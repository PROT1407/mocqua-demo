const root = document.querySelector('#landing-builder');
const dash = document.querySelector('#dash');
if (root && dash) {
  const ready = () => !dash.hidden;
  const boot = () => { if (ready() && !root.dataset.on) { root.dataset.on = '1'; load().catch((error) => fail(error)); } };
  new MutationObserver(boot).observe(dash, { attributes: true, attributeFilter: ['hidden'] });
  boot();
}

let state = null;
let draft = null;
let voiceEditId = null;

function esc(s) {
  return String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}
function money(n) {
  if (n == null) return '—';
  return new Intl.NumberFormat('vi-VN').format(n) + 'đ';
}
async function api(url, options = {}) {
  const res = await fetch(url, {
    ...options,
    headers: { 'content-type': 'application/json', ...(options.headers || {}) },
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error || 'Không thực hiện được.');
  return data;
}
function fail(error) {
  const node = root.querySelector('[data-err]');
  if (node) node.textContent = error.message || 'Có lỗi.';
}

async function load() {
  state = await api('/api/admin/landings');
  paint();
}

function paint() {
  const rows = state.flagships.map((item) => `<div class="lb__line">
    <span class="lb__name">${esc(item.name)}</span>
    <span class="lb__tools">
      <label class="check"><input type="checkbox" data-flag="${esc(item.productId)}" ${item.on ? 'checked' : ''}> Bật</label>
      <button type="button" class="btn btn--small btn--ghost" data-drop="${esc(item.productId)}">Bỏ</button>
    </span>
  </div>`).join('');
  const options = state.catalog
    .filter((item) => !state.flagships.some((row) => row.productId === item.id))
    .map((item) => `<option value="${esc(item.id)}">${esc(item.name)}</option>`)
    .join('');
  const badge = (page) => page.status === 'published'
    ? '<span class="lb__badge lb__badge--live">Đã đăng</span>'
    : '<span class="lb__badge lb__badge--draft">Nháp · chưa đăng</span>';
  const fresh = (page) => (page.editions || []).includes('v4')
    ? ' <span class="lb__badge lb__badge--new">★ Bản mới</span>'
    : '';
  const starName = (name, on) => `${esc(name)}${on ? ' ★' : ''}`;
  const linkBtns = (page) => {
    const live = page.status === 'published';
    const dis = live ? '' : ' disabled';
    const copies = page.links.map((link) => {
      const url = esc(link.url);
      const title = esc(page.name);
      const label = esc(link.label || link.source);
      if (link.source === 'qr') return `<button type="button" class="btn btn--small btn--ghost" data-qr="${esc(page.id)}" data-name="${title}"${dis}>Mã QR</button>`;
      if (link.source === 'share') return `<button type="button" class="btn btn--small" data-share="${url}" data-source="share" data-label="Chia sẻ" data-title="${title}"${dis}>Chia sẻ</button>`;
      const hintAttr = link.hint ? ` title="${esc(link.hint)}"` : '';
      return `<button type="button" class="btn btn--small btn--ghost" data-copy="${url}" data-source="${esc(link.source)}" data-label="${label}" data-title="${title}"${dis}${hintAttr}>${label}</button>`;
    }).join('');
    const hint = live ? '' : '<span class="lb__hint">Bấm Đăng trước khi chép link</span>';
    const labels = { cu: 'Bản cũ', v3: 'Bản 3', cuon: 'Bản cuốn', v4: '★ Bản 4 (mới)' };
    const editions = Array.isArray(page.editions) && page.editions.length ? page.editions : ['cu', 'v3', 'cuon'];
    const edition = editions.includes(page.edition) ? page.edition : 'cuon';
    const pick = `<label class="lb__field lb__voice">Bản chữ <select data-edition="${esc(page.id)}">${editions.map((value) => `<option value="${esc(value)}" ${edition === value ? 'selected' : ''}>${labels[value] || value}</option>`).join('')}</select></label>`;
    return `${pick}<a class="btn btn--small" href="${esc(page.path)}?xem=v2" target="_blank" rel="noopener">Xem thử chữ mới</a>${copies}${hint}<button type="button" class="btn btn--small" data-pub="${esc(page.id)}" data-on="${live ? '1' : '0'}">${live ? 'Gỡ đăng' : 'Đăng'}</button><button type="button" class="btn btn--small" data-voice-edit="${esc(page.id)}">Sửa chữ</button><button type="button" class="btn btn--small" data-edit="${esc(page.id)}">Sửa</button><button type="button" class="btn btn--small btn--ghost" data-del="${esc(page.id)}" data-name="${esc(page.name)}">Xóa</button>`;
  };
  const voiceNow = state.copyVoice || 'off';
  const shareNow = state.shareMode === 'open' ? 'open' : 'copy';
  const pages = state.pages.map((page) => `<tr>
    <td>${esc(page.sourcePath)}<br><small>${esc(page.createdAt.slice(0, 10))}</small></td>
    <td>${esc(page.name)}<br>${badge(page)}${fresh(page)}</td>
    <td>${money(page.priceOverride || page.catalogPrice)}</td>
    <td>${esc(page.path)}</td>
    <td>${page.views}</td>
    <td>${page.orders}</td>
    <td>${money(page.revenue)}</td>
    <td class="lb__links">${linkBtns(page)}</td>
  </tr>`).join('');
  const cards = state.pages.map((page) => `<article class="lb__card">
    <div class="lb__line">
      <span class="lb__name">${esc(page.name)}<br>${badge(page)}${fresh(page)} <small>${money(page.priceOverride || page.catalogPrice)}</small></span>
    </div>
    <p class="fine">${esc(page.sourcePath)}<br>${esc(page.path)}<br>${page.views} xem · ${page.orders} đơn · ${money(page.revenue)}</p>
    <div class="lb__links">${linkBtns(page)}</div>
  </article>`).join('');
  root.hidden = false;
  root.className = 'backup lb';
  root.innerHTML = `<h2>Page Builder · Kho Mộc Quả</h2>
    <p class="fine">Trang bán một món cho quảng cáo. Giá và ảnh lấy từ danh mục đang bán. Khách chỉ thấy trang khi bật công tắc và bấm Đăng.</p>
    <p class="formerr" data-err></p>
    <label class="check lb__master"><span>Bật trang bán cho khách</span><input type="checkbox" id="lb-on" ${state.enabled ? 'checked' : ''}></label>
    <fieldset class="lb__voices">
      <legend>Chữ mới trang bán</legend>
      <label class="check"><input type="radio" name="lb-voice" value="off" ${voiceNow === 'off' ? 'checked' : ''}> Tắt</label>
      <p class="fine">Mọi người thấy chữ cũ.</p>
      <label class="check"><input type="radio" name="lb-voice" value="trial" ${voiceNow === 'trial' ? 'checked' : ''}> Thử nghiệm</label>
      <p class="fine">Chỉ bạn thấy chữ mới. Khách vẫn thấy chữ cũ.</p>
      <label class="check"><input type="radio" name="lb-voice" value="public" ${voiceNow === 'public' ? 'checked' : ''}> Công khai</label>
      <p class="fine">Mọi người thấy chữ mới.</p>
    </fieldset>
    <fieldset class="lb__voices">
      <legend>Kiểu nút chia sẻ</legend>
      <label class="check"><input type="radio" name="lb-share" value="copy" ${shareNow === 'copy' ? 'checked' : ''}> Chép link (mặc định)</label>
      <label class="check"><input type="radio" name="lb-share" value="open" ${shareNow === 'open' ? 'checked' : ''}> Mở app</label>
    </fieldset>
    <h3>Sản phẩm chủ lực</h3>
    <div class="lb__list">${rows}</div>
    <div class="lb__row">
      <label class="lb__field">Thêm từ danh mục <select id="lb-add">${options}</select></label>
      <button type="button" class="btn btn--small" id="lb-add-btn">Thêm</button>
    </div>
    <section class="lb__steps" id="lb-create">
      <h3>Tạo trang</h3>
      <label class="lb__field">Món <select id="lb-item">${state.flagships.filter((item) => item.on).map((item) => `<option value="${esc(item.productId)}">${starName(item.name, item.hasBan4)}</option>`).join('')}</select></label>
      <div id="lb-forms" class="lb__forms"></div>
      <div class="lb__tones">
        <label class="check"><input type="radio" name="lb-tone" value="tet" checked> Tết</label>
        <label class="check"><input type="radio" name="lb-tone" value="anvat"> Ăn vặt</label>
        <label class="check"><input type="radio" name="lb-tone" value="qua"> Quà biếu</label>
        <button type="button" class="btn btn--small" id="lb-make">Tạo trang</button>
      </div>
    </section>
    <div id="lb-editor"></div>
    <div id="lb-voice"></div>
    <h3>Trang đã tạo</h3>
    <p class="fine">Link đã đăng trước khi trang được Đăng có thể hiện thiếu ảnh — chép link mới (có v=) để FB/Zalo lấy ảnh mới. Instagram: dán vào bio hoặc sticker link trong Story.</p>
    <div class="lb__cards">${cards || '<p class="fine">Chưa có trang.</p>'}</div>
    <div class="lb__scroll"><table>
      <thead><tr><th>Link gốc</th><th>Tên sản phẩm</th><th>Giá bán</th><th>Link trang mới</th><th>Xem</th><th>Đơn</th><th>Doanh thu</th><th>Chép link</th></tr></thead>
      <tbody>${pages || '<tr><td colspan="8">Chưa có trang.</td></tr>'}</tbody>
    </table></div>`;
  root.querySelector('#lb-on').addEventListener('change', async (event) => {
    try {
      state = await api('/api/admin/landings/enabled', { method: 'POST', body: JSON.stringify({ enabled: event.target.checked }) });
      paint();
    } catch (error) { fail(error); }
  });
  root.querySelectorAll('input[name="lb-voice"]').forEach((input) => input.addEventListener('change', async () => {
    if (!input.checked) return;
    try {
      state = await api('/api/admin/landings/voice', { method: 'POST', body: JSON.stringify({ voice: input.value }) });
      paint();
    } catch (error) { fail(error); }
  }));
  root.querySelectorAll('input[name="lb-share"]').forEach((input) => input.addEventListener('change', async () => {
    if (!input.checked) return;
    try {
      state = await api('/api/admin/landings/share-mode', { method: 'POST', body: JSON.stringify({ mode: input.value }) });
      paint();
    } catch (error) { fail(error); }
  }));
  root.querySelectorAll('[data-edition]').forEach((select) => select.addEventListener('change', async () => {
    try {
      await api(`/api/admin/landings/${select.getAttribute('data-edition')}`, { method: 'POST', body: JSON.stringify({ edition: select.value }) });
      state = await api('/api/admin/landings');
      paint();
    } catch (error) { fail(error); }
  }));
  root.querySelector('#lb-add-btn').addEventListener('click', () => saveFlags([...state.flagships, { productId: root.querySelector('#lb-add').value, on: true }]));
  root.querySelectorAll('[data-drop]').forEach((button) => button.addEventListener('click', () => {
    saveFlags(state.flagships.filter((item) => item.productId !== button.getAttribute('data-drop')));
  }));
  root.querySelectorAll('[data-flag]').forEach((input) => input.addEventListener('change', () => {
    saveFlags(state.flagships.map((item) => item.productId === input.getAttribute('data-flag') ? { ...item, on: input.checked } : item));
  }));
  const item = root.querySelector('#lb-item');
  const drawForms = () => {
    const hit = state.flagships.find((row) => row.productId === item.value);
    const forms = hit?.forms || [];
    root.querySelector('#lb-forms').innerHTML = forms.map((form, index) => `<label class="check"><input type="radio" name="lb-form" value="${index}" ${index === 0 ? 'checked' : ''}> ${esc(form.label)} · ${money(form.price)}</label>`).join('') || '<p class="fine">Món này chưa có giá trong danh mục.</p>';
  };
  item?.addEventListener('change', drawForms);
  drawForms();
  const make = root.querySelector('#lb-make');
  make?.addEventListener('click', async () => {
    if (make.disabled) return;
    const hit = state.flagships.find((row) => row.productId === item.value);
    const index = Number(root.querySelector('input[name="lb-form"]:checked')?.value || 0);
    const form = hit?.forms?.[index];
    const tone = root.querySelector('input[name="lb-tone"]:checked')?.value || 'anvat';
    if (!form) return;
    make.disabled = true;
    make.textContent = 'Đang tạo…';
    try {
      const created = await api('/api/admin/landings', { method: 'POST', body: JSON.stringify({ productId: form.productId, sku: form.sku, tone }) });
      draft = created.page;
      state = await api('/api/admin/landings');
      paint();
      edit(draft.id);
    } catch (error) {
      make.disabled = false;
      make.textContent = 'Tạo trang';
      fail(error);
    }
  });
  root.querySelectorAll('[data-edit]').forEach((button) => button.addEventListener('click', () => edit(button.getAttribute('data-edit'))));
  root.querySelectorAll('[data-voice-edit]').forEach((button) => button.addEventListener('click', () => {
    voiceEditId = button.getAttribute('data-voice-edit');
    renderVoice(voiceEditId);
  }));
  root.querySelectorAll('[data-rewrite]').forEach((button) => button.addEventListener('click', () => rewriteCopy(button.getAttribute('data-rewrite'))));
  root.querySelectorAll('[data-pub]').forEach((button) => button.addEventListener('click', () => {
    setPublished(button.getAttribute('data-pub'), button.getAttribute('data-on') !== '1');
  }));
  root.querySelectorAll('[data-del]').forEach((button) => button.addEventListener('click', () => {
    removePage(button.getAttribute('data-del'), button.getAttribute('data-name'));
  }));
  root.querySelectorAll('[data-copy], [data-share]').forEach((button) => button.addEventListener('click', () => {
    if (button.disabled) return;
    const url = button.getAttribute('data-copy') || button.getAttribute('data-share');
    const label = button.dataset.label || button.textContent;
    if ((state.shareMode || 'copy') === 'open') {
      actShare(button, url, label);
      return;
    }
    copyWithToast(url, button, `Đã chép link ${label}`);
  }));
  root.querySelectorAll('[data-qr]').forEach((button) => button.addEventListener('click', () => {
    if (button.disabled) return;
    showQr(button.getAttribute('data-qr'), button.getAttribute('data-name'));
  }));
  if (draft) edit(draft.id);
  if (voiceEditId) renderVoice(voiceEditId);
}

function edit(id) {
  const page = state.pages.find((item) => item.id === id);
  const box = root.querySelector('#lb-editor');
  if (!page || !box) return;
  draft = page;
  const images = page.images.map((src) => `<option value="${esc(src)}" ${src.split('?')[0] === String(page.image).split('?')[0] ? 'selected' : ''}>${esc(src.split('/').pop())}</option>`).join('');
  box.innerHTML = `<section class="lb__preview">
    <h3>Xem và sửa</h3>
    <p class="fine"><a href="${esc(page.path)}" target="_blank" rel="noopener">${esc(page.path)}</a> · giá danh mục ${money(page.catalogPrice)}</p>
    <label class="lb__field">Tên <input id="lb-name" type="text" value="${esc(page.name)}"></label>
    <label class="lb__field">Giá hiển thị (để trống = giá danh mục) <input id="lb-price" type="number" min="1000" step="1000" value="${page.priceOverride || ''}"></label>
    <label class="lb__field">Ảnh <select id="lb-image">${images}</select></label>
    <label class="lb__field">Mô tả <textarea id="lb-desc">${esc(page.description)}</textarea></label>
    <label class="lb__field">Đường dẫn <input id="lb-slug" type="text" value="${esc(page.slug)}"></label>
    <div class="lb__row">
      <button type="button" class="btn btn--small btn--ghost" id="lb-ai">Viết lại</button>
      <button type="button" class="btn btn--small btn--ghost" id="lb-save">Lưu</button>
      <button type="button" class="btn btn--small" id="lb-pub">${page.status === 'published' ? 'Gỡ đăng' : 'Đăng'}</button>
      <button type="button" class="btn btn--small btn--ghost" id="lb-del">Xóa</button>
    </div>
    <h3>Ảnh khách</h3>
    <p class="fine">Chỉ hiện khi bạn thêm. Không có đánh giá mẫu.</p>
    <div id="lb-reviews">${page.reviews.map((review, index) => `<p>${esc(review.name)} — ${esc(review.text)} <button type="button" data-review-drop="${index}">Xoá</button></p>`).join('')}</div>
    <div class="lb__row">
      <input id="lb-rname" type="text" placeholder="Tên khách">
      <input id="lb-rtext" type="text" placeholder="Lời khách">
      <button type="button" class="btn btn--small" id="lb-radd">Thêm</button>
    </div>
  </section>`;
  const bodyOf = () => ({
    name: box.querySelector('#lb-name').value,
    description: box.querySelector('#lb-desc').value,
    slug: box.querySelector('#lb-slug').value,
    image: box.querySelector('#lb-image').value,
    priceOverride: box.querySelector('#lb-price').value,
    reviews: page.reviews,
  });
  box.querySelector('#lb-save').addEventListener('click', async () => {
    try {
      await api(`/api/admin/landings/${page.id}`, { method: 'POST', body: JSON.stringify(bodyOf()) });
      state = await api('/api/admin/landings');
      paint();
      edit(page.id);
    } catch (error) { fail(error); }
  });
  box.querySelector('#lb-ai').addEventListener('click', async () => {
    try {
      await api(`/api/admin/landings/${page.id}/copy`, { method: 'POST', body: '{}' });
      state = await api('/api/admin/landings');
      paint();
      edit(page.id);
    } catch (error) { fail(error); }
  });
  box.querySelector('#lb-del').addEventListener('click', () => removePage(page.id, page.name));
  box.querySelector('#lb-pub').addEventListener('click', async () => {
    try {
      await api(`/api/admin/landings/${page.id}`, { method: 'POST', body: JSON.stringify(bodyOf()) });
      await api(`/api/admin/landings/${page.id}/publish`, { method: 'POST', body: JSON.stringify({ published: page.status !== 'published' }) });
      state = await api('/api/admin/landings');
      paint();
      edit(page.id);
    } catch (error) { fail(error); }
  });
  box.querySelector('#lb-radd').addEventListener('click', async () => {
    const reviews = [...page.reviews, { name: box.querySelector('#lb-rname').value, text: box.querySelector('#lb-rtext').value }];
    try {
      await api(`/api/admin/landings/${page.id}`, { method: 'POST', body: JSON.stringify({ ...bodyOf(), reviews }) });
      state = await api('/api/admin/landings');
      paint();
      edit(page.id);
    } catch (error) { fail(error); }
  });
  box.querySelectorAll('[data-review-drop]').forEach((button) => button.addEventListener('click', async () => {
    const reviews = page.reviews.filter((_, index) => index !== Number(button.getAttribute('data-review-drop')));
    try {
      await api(`/api/admin/landings/${page.id}`, { method: 'POST', body: JSON.stringify({ reviews }) });
      state = await api('/api/admin/landings');
      paint();
      edit(page.id);
    } catch (error) { fail(error); }
  }));
}

const SHARE_NOTE = {
  tiktok: 'Đã chép link TikTok. Mở TikTok, dán vào tiểu sử hoặc bình luận.',
  instagram: 'Đã chép link Instagram. Mở Instagram, dán vào tiểu sử hoặc sticker link trong Story.',
  youtube: 'Đã chép link YouTube. Mở YouTube, dán vào mô tả hoặc bình luận.',
  messenger: 'Đã chép link Messenger. Mở Messenger và dán vào tin nhắn.',
  zalo: 'Đã chép link, mở Zalo và dán vào tin nhắn hoặc Nhật ký',
};

function isMobile() {
  return /iPhone|iPad|iPod|Android/i.test(navigator.userAgent);
}

function toast(message) {
  let node = document.querySelector('#lb-toast');
  if (!node) {
    node = document.createElement('p');
    node.id = 'lb-toast';
    node.className = 'lb-toast';
    node.setAttribute('role', 'status');
    node.setAttribute('aria-live', 'polite');
    node.hidden = true;
    document.body.appendChild(node);
  }
  node.textContent = message;
  node.hidden = false;
  clearTimeout(toast.timer);
  toast.timer = setTimeout(() => { node.hidden = true; }, 3000);
}

function flash(button, text) {
  if (!button) return;
  if (!button.dataset.label) button.dataset.label = button.textContent;
  button.textContent = text;
  clearTimeout(button._labelTimer);
  button._labelTimer = setTimeout(() => { button.textContent = button.dataset.label; }, 2000);
}

async function copyText(url) {
  try {
    if (navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(url);
      return 'copied';
    }
  } catch { /* thử cách chọn chữ */ }
  try {
    const area = document.createElement('textarea');
    area.value = url;
    area.setAttribute('readonly', '');
    area.style.position = 'fixed';
    area.style.top = '0';
    area.style.left = '0';
    area.style.opacity = '0';
    document.body.appendChild(area);
    area.focus();
    area.setSelectionRange(0, area.value.length);
    const ok = document.execCommand('copy');
    area.remove();
    if (ok) return 'copied';
  } catch { /* hiện ô giữ để chép */ }
  return 'manual';
}

function showCopyBox(url, button) {
  const host = button?.closest('.lb__links') || root;
  let box = host.querySelector('.lb-copybox');
  if (!box) {
    box = document.createElement('div');
    box.className = 'lb-copybox';
    box.innerHTML = '<input type="text" readonly><p>Giữ để chép</p>';
    host.appendChild(box);
  }
  const input = box.querySelector('input');
  input.value = url;
  input.focus();
  input.setSelectionRange(0, input.value.length);
}

async function copyWithToast(url, button, message) {
  const mode = await copyText(url);
  if (mode === 'manual') {
    showCopyBox(url, button);
    toast('Giữ để chép');
    return;
  }
  flash(button, 'Đã chép');
  toast(message);
}

async function shareNative(url, title) {
  if (!navigator.share) return 'no';
  try {
    await navigator.share({ title, text: title, url });
    return 'shared';
  } catch (error) {
    if (error?.name === 'AbortError') return 'abort';
    return 'no';
  }
}

function tryMessenger(url) {
  const link = document.createElement('a');
  link.href = `fb-messenger://share?link=${encodeURIComponent(url)}`;
  link.rel = 'noopener';
  document.body.appendChild(link);
  link.click();
  link.remove();
}

async function actShare(button, url, label) {
  const source = button.getAttribute('data-source');
  const title = button.getAttribute('data-title') || 'Mộc Quả';
  if (source === 'facebook') {
    const href = `https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(url)}`;
    const opened = window.open(href, '_blank', 'noopener');
    if (opened) {
      flash(button, 'Đã mở');
      toast('Đã mở Facebook để chia sẻ.');
      return;
    }
    await copyWithToast(url, button, `Đã chép link ${label}`);
    return;
  }
  if (source === 'messenger' && isMobile()) {
    tryMessenger(url);
    await new Promise((resolve) => setTimeout(resolve, 700));
    if (document.hidden) {
      flash(button, 'Đã mở');
      toast('Đã mở Messenger.');
      return;
    }
  }
  if (source === 'zalo' || source === 'share' || source === 'messenger') {
    const shared = await shareNative(url, title);
    if (shared === 'abort') return;
    if (shared === 'shared') {
      flash(button, 'Đã mở');
      toast(source === 'zalo' ? 'Chọn Zalo trong bảng chia sẻ.' : 'Đã mở bảng chia sẻ.');
      return;
    }
  }
  await copyWithToast(url, button, SHARE_NOTE[source] || `Đã chép link ${label}`);
}

function showQr(id, name) {
  let dlg = document.querySelector('#lb-qr');
  if (!dlg) {
    dlg = document.createElement('dialog');
    dlg.id = 'lb-qr';
    dlg.className = 'lb-qr';
    document.body.appendChild(dlg);
  }
  const src = `/api/admin/landings/${encodeURIComponent(id)}/qr.png`;
  dlg.innerHTML = `<form method="dialog"><h3>${esc(name)}</h3><img alt="Mã QR ${esc(name)}" src="${src}"><div class="lb__row"><a class="btn btn--small" href="${src}" download>Tải PNG</a><button class="btn btn--small btn--ghost" value="ok">Đóng</button></div></form>`;
  dlg.showModal();
}

async function rewriteCopy(id) {
  try {
    await api(`/api/admin/landings/${id}/copy`, { method: 'POST', body: '{}' });
    state = await api('/api/admin/landings');
    if (draft?.id === id) draft = state.pages.find((item) => item.id === id) || null;
    paint();
  } catch (error) { fail(error); }
}

async function setPublished(id, published) {
  try {
    await api(`/api/admin/landings/${id}/publish`, { method: 'POST', body: JSON.stringify({ published }) });
    state = await api('/api/admin/landings');
    if (draft?.id === id) draft = state.pages.find((item) => item.id === id) || null;
    paint();
  } catch (error) { fail(error); }
}

async function removePage(id, name) {
  if (!window.confirm(`Xóa trang “${name}”?`)) return;
  try {
    await api(`/api/admin/landings/${id}`, { method: 'DELETE' });
    if (draft?.id === id) draft = null;
    state = await api('/api/admin/landings');
    paint();
  } catch (error) { fail(error); }
}

function voicePayload(box) {
  return {
    meta: box.querySelector('#vc-meta').value,
    intro: box.querySelector('#vc-intro').value,
    sections: [...box.querySelectorAll('[data-sec]')].map((row) => ({
      h: row.querySelector('[data-h]').value,
      body: row.querySelector('[data-b]').value,
    })),
    faqs: [...box.querySelectorAll('[data-faq]')].map((row) => ({
      q: row.querySelector('[data-q]').value,
      a: row.querySelector('[data-a]').value,
    })),
  };
}

function voiceForm(data, note) {
  const sections = (data.sections || []).map((section, index) => `<div class="lb-voice__item" data-sec>
    <label class="lb__field">Mục ${index + 1} <input data-h type="text" value="${esc(section.h)}"></label>
    <textarea data-b>${esc(section.body)}</textarea>
    <div class="lb__row">
      <button type="button" class="btn btn--small btn--ghost" data-sec-move="-1">Lên</button>
      <button type="button" class="btn btn--small btn--ghost" data-sec-move="1">Xuống</button>
    </div>
  </div>`).join('');
  const faqs = (data.faqs || []).filter((item) => !/phí giao/i.test(item.q)).map((item) => `<div class="lb-voice__item" data-faq>
    <label class="lb__field">Câu hỏi <input data-q type="text" value="${esc(item.q)}"></label>
    <textarea data-a>${esc(item.a)}</textarea>
    <div class="lb__row">
      <button type="button" class="btn btn--small btn--ghost" data-faq-move="-1">Lên</button>
      <button type="button" class="btn btn--small btn--ghost" data-faq-move="1">Xuống</button>
      <button type="button" class="btn btn--small btn--ghost" data-faq-drop>Bỏ câu</button>
    </div>
  </div>`).join('');
  return `<section class="lb-voice">
    <h3>Sửa chữ mới</h3>
    <p class="fine">${esc(note || '')} Chữ lưu ở đây thắng Bản cũ, Bản 3 và Bản cuốn. Trang đang chọn Bản 4 vẫn hiện Bản 4.</p>
    <label class="lb__field">Mô tả ngắn <textarea id="vc-meta" maxlength="160">${esc(data.meta)}</textarea></label>
    <label class="lb__field">Mở đầu <textarea id="vc-intro">${esc(data.intro)}</textarea></label>
    <div id="vc-sections">${sections}</div>
    <h3>Câu hỏi</h3>
    <div id="vc-faqs">${faqs}</div>
    <button type="button" class="btn btn--small btn--ghost" id="vc-add-faq">Thêm câu hỏi</button>
    <p class="fine">Câu phí giao giữ nguyên: Phí giao 30.000đ cho đơn từ 199k. Đơn từ 300.000đ được miễn phí giao.</p>
    <div class="lb__row">
      <button type="button" class="btn btn--small" id="vc-preview">Xem thử</button>
      <button type="button" class="btn btn--small" id="vc-save">Lưu</button>
      <button type="button" class="btn btn--small btn--ghost" id="vc-reset">Khôi phục bản gốc</button>
    </div>
    <p class="fine" id="vc-note"></p>
  </section>`;
}

function moveItem(list, index, delta) {
  const next = index + delta;
  if (next < 0 || next >= list.length) return list;
  const copy = list.slice();
  const [item] = copy.splice(index, 1);
  copy.splice(next, 0, item);
  return copy;
}

function fillForm(placeholders) {
  if (!placeholders?.length) return '';
  const rows = placeholders.map((item) => `<label class="lb__field">${esc(item.key)}
    <input type="hidden" data-fill-key value="${esc(item.key)}">
    <textarea data-fill-value>${esc(item.value || '')}</textarea>
  </label>`).join('');
  return `<section class="lb-voice">
    <h3>Chỗ cần điền</h3>
    <p class="fine">Chỗ trống chỉ hiện khi bấm Xem thử. Khách không thấy nếu chưa điền. Chữ đã điền hiện cho khách ở Bản 3 và Bản 4.</p>
    ${rows}
    <div style="display:flex;align-items:center;flex-wrap:wrap;gap:8px 12px">
      <button type="button" class="btn btn--small" id="fill-save">Lưu chỗ điền</button>
      <span class="fine" id="fill-note" role="status" aria-live="polite"></span>
    </div>
  </section>`;
}

function readFillInputs(box) {
  const fills = {};
  const keys = [...box.querySelectorAll('[data-fill-key]')];
  const values = [...box.querySelectorAll('[data-fill-value]')];
  keys.forEach((input, index) => {
    const text = values[index]?.value.trim();
    if (text) fills[input.value] = text;
  });
  return fills;
}

async function storeFills(id) {
  const box = root.querySelector('#lb-voice');
  const button = box?.querySelector('#fill-save');
  if (!button || button.disabled) return;
  const note = box.querySelector('#fill-note');
  const fills = readFillInputs(box);
  const show = (text, color = '') => {
    if (!note) return;
    note.textContent = text;
    note.style.color = color;
    note.style.fontWeight = text ? '600' : '';
  };
  button.disabled = true;
  button.textContent = 'Đang lưu…';
  show('');
  try {
    await api('/api/admin/landings/' + id + '/fills', { method: 'POST', body: JSON.stringify({ fills }) });
    const time = new Intl.DateTimeFormat('en-GB', {
      timeZone: 'Asia/Ho_Chi_Minh', hour: '2-digit', minute: '2-digit', hourCycle: 'h23',
    }).format(new Date());
    const changed = JSON.stringify(readFillInputs(box)) !== JSON.stringify(fills);
    if (changed) show('Đã lưu lúc ' + time + '. Còn thay đổi mới chưa lưu.');
    else show('Đã lưu lúc ' + time, '#27613b');
  } catch (error) {
    show('Chưa lưu được: ' + (error.message || 'anh thử lại nhé.'), '#a12622');
    fail(error);
  } finally {
    button.disabled = false;
    button.textContent = 'Lưu chỗ điền';
  }
}

async function renderVoice(id) {
  const box = root.querySelector('#lb-voice');
  const page = state?.pages?.find((item) => item.id === id);
  if (!box || !page) return;
  const data = await api(`/api/admin/landings/${id}/voice`);
  const current = data.saved || data.base;
  box.innerHTML = `${fillForm(data.placeholders)}<div id="vc-edit"></div>`;
  box.querySelector('#fill-save')?.addEventListener('click', () => storeFills(id));
  box.querySelectorAll('[data-fill-value]').forEach((input) => input.addEventListener('input', () => {
    const note = box.querySelector('#fill-note');
    if (note) {
      note.style.color = '';
      note.style.fontWeight = '';
      note.textContent = 'Có thay đổi chưa lưu.';
    }
  }));
  const edit = box.querySelector('#vc-edit');
  const draw = (form) => {
    edit.innerHTML = voiceForm(form, data.edition === 'v4'
      ? 'Trang đang dùng Bản 4. Phần chữ bên dưới được lưu riêng để dùng khi chuyển sang bản khác.'
      : data.saved ? 'Đang dùng chữ anh đã lưu.' : 'Đang là bản gốc.');
    box.querySelector('#vc-save').addEventListener('click', () => storeVoice(id, false));
    box.querySelector('#vc-preview').addEventListener('click', () => storeVoice(id, true));
    box.querySelector('#vc-reset').addEventListener('click', async () => {
      if (!window.confirm('Khôi phục bản gốc? Chữ anh đã lưu cho trang này sẽ bỏ.')) return;
      try {
        await api(`/api/admin/landings/${id}/voice`, { method: 'DELETE' });
        renderVoice(id);
      } catch (error) { fail(error); }
    });
    box.querySelector('#vc-add-faq').addEventListener('click', () => {
      const form = voicePayload(box);
      form.faqs.push({ q: '', a: '' });
      draw(form);
    });
    box.querySelectorAll('[data-faq-drop]').forEach((button) => button.addEventListener('click', () => {
      const form = voicePayload(box);
      const index = [...box.querySelectorAll('[data-faq]')].indexOf(button.closest('[data-faq]'));
      form.faqs.splice(index, 1);
      draw(form);
    }));
    box.querySelectorAll('[data-faq-move]').forEach((button) => button.addEventListener('click', () => {
      const form = voicePayload(box);
      const index = [...box.querySelectorAll('[data-faq]')].indexOf(button.closest('[data-faq]'));
      form.faqs = moveItem(form.faqs, index, Number(button.getAttribute('data-faq-move')));
      draw(form);
    }));
    box.querySelectorAll('[data-sec-move]').forEach((button) => button.addEventListener('click', () => {
      const form = voicePayload(box);
      const index = [...box.querySelectorAll('[data-sec]')].indexOf(button.closest('[data-sec]'));
      form.sections = moveItem(form.sections, index, Number(button.getAttribute('data-sec-move')));
      draw(form);
    }));
    box.scrollIntoView({ block: 'start' });
  };
  draw(current);
}

async function storeVoice(id, preview) {
  const box = root.querySelector('#lb-voice');
  const page = state.pages.find((item) => item.id === id);
  try {
    await api(`/api/admin/landings/${id}/voice`, { method: 'POST', body: JSON.stringify(voicePayload(box)) });
    const note = box.querySelector('#vc-note');
    if (note) note.textContent = 'Đã lưu chữ mới.';
    if (preview && page) window.open(`${page.path}?xem=v2`, '_blank', 'noopener');
  } catch (error) { fail(error); }
}

async function saveFlags(flagships) {
  try {
    state = await api('/api/admin/landings/flagships', { method: 'POST', body: JSON.stringify({ flagships }) });
    paint();
  } catch (error) { fail(error); }
}
