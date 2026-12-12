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
  const linkBtns = (page) => {
    const live = page.status === 'published';
    const dis = live ? '' : ' disabled';
    const copies = page.links.map((link) => {
      if (link.source === 'qr') return `<button type="button" class="btn btn--small btn--ghost" data-qr="${esc(page.id)}" data-name="${esc(page.name)}"${dis}>Mã QR</button>`;
      if (link.source === 'share') return `<button type="button" class="btn btn--small" data-share="${esc(link.url)}" data-title="${esc(page.name)}"${dis}>Chia sẻ</button>`;
      const title = link.hint ? ` title="${esc(link.hint)}"` : '';
      return `<button type="button" class="btn btn--small btn--ghost" data-copy="${esc(link.url)}"${dis}${title}>${esc(link.label || link.source)}</button>`;
    }).join('');
    const hint = live ? '' : '<span class="lb__hint">Bấm Đăng trước khi chép link</span>';
    const voice = page.voice || '';
    const pick = `<label class="lb__field lb__voice">Chữ trang này <select data-voice="${esc(page.id)}">
      <option value="" ${voice === '' ? 'selected' : ''}>Theo cài đặt chung</option>
      <option value="v1" ${voice === 'v1' ? 'selected' : ''}>Luôn chữ cũ</option>
      <option value="v2" ${voice === 'v2' ? 'selected' : ''}>Luôn chữ mới</option>
    </select></label>`;
    return `${pick}<a class="btn btn--small" href="${esc(page.path)}?xem=v2" target="_blank" rel="noopener">Xem thử chữ mới</a>${copies}${hint}<button type="button" class="btn btn--small" data-pub="${esc(page.id)}" data-on="${live ? '1' : '0'}">${live ? 'Gỡ đăng' : 'Đăng'}</button><button type="button" class="btn btn--small btn--ghost" data-rewrite="${esc(page.id)}">Viết lại nội dung</button><button type="button" class="btn btn--small" data-edit="${esc(page.id)}">Sửa</button><button type="button" class="btn btn--small btn--ghost" data-del="${esc(page.id)}" data-name="${esc(page.name)}">Xóa</button>`;
  };
  const voiceNow = state.copyVoice || 'off';
  const pages = state.pages.map((page) => `<tr>
    <td>${esc(page.sourcePath)}<br><small>${esc(page.createdAt.slice(0, 10))}</small></td>
    <td>${esc(page.name)}<br>${badge(page)}</td>
    <td>${money(page.priceOverride || page.catalogPrice)}</td>
    <td>${esc(page.path)}</td>
    <td>${page.views}</td>
    <td>${page.orders}</td>
    <td>${money(page.revenue)}</td>
    <td class="lb__links">${linkBtns(page)}</td>
  </tr>`).join('');
  const cards = state.pages.map((page) => `<article class="lb__card">
    <div class="lb__line">
      <span class="lb__name">${esc(page.name)}<br>${badge(page)} <small>${money(page.priceOverride || page.catalogPrice)}</small></span>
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
    <h3>Sản phẩm chủ lực</h3>
    <div class="lb__list">${rows}</div>
    <div class="lb__row">
      <label class="lb__field">Thêm từ danh mục <select id="lb-add">${options}</select></label>
      <button type="button" class="btn btn--small" id="lb-add-btn">Thêm</button>
    </div>
    <section class="lb__steps" id="lb-create">
      <h3>Tạo trang</h3>
      <label class="lb__field">Món <select id="lb-item">${state.flagships.filter((item) => item.on).map((item) => `<option value="${esc(item.productId)}">${esc(item.name)}</option>`).join('')}</select></label>
      <div id="lb-forms" class="lb__forms"></div>
      <div class="lb__tones">
        <label class="check"><input type="radio" name="lb-tone" value="tet" checked> Tết</label>
        <label class="check"><input type="radio" name="lb-tone" value="anvat"> Ăn vặt</label>
        <label class="check"><input type="radio" name="lb-tone" value="qua"> Quà biếu</label>
        <button type="button" class="btn btn--small" id="lb-make">Tạo trang</button>
      </div>
    </section>
    <div id="lb-editor"></div>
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
  root.querySelectorAll('[data-voice]').forEach((select) => select.addEventListener('change', async () => {
    try {
      await api(`/api/admin/landings/${select.getAttribute('data-voice')}`, { method: 'POST', body: JSON.stringify({ voice: select.value }) });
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
  root.querySelectorAll('[data-rewrite]').forEach((button) => button.addEventListener('click', () => rewriteCopy(button.getAttribute('data-rewrite'))));
  root.querySelectorAll('[data-pub]').forEach((button) => button.addEventListener('click', () => {
    setPublished(button.getAttribute('data-pub'), button.getAttribute('data-on') !== '1');
  }));
  root.querySelectorAll('[data-del]').forEach((button) => button.addEventListener('click', () => {
    removePage(button.getAttribute('data-del'), button.getAttribute('data-name'));
  }));
  root.querySelectorAll('[data-copy]').forEach((button) => button.addEventListener('click', async () => {
    if (button.disabled) return;
    await copyLink(button.getAttribute('data-copy'), button);
  }));
  root.querySelectorAll('[data-qr]').forEach((button) => button.addEventListener('click', () => {
    if (button.disabled) return;
    showQr(button.getAttribute('data-qr'), button.getAttribute('data-name'));
  }));
  root.querySelectorAll('[data-share]').forEach((button) => button.addEventListener('click', async () => {
    if (button.disabled) return;
    const url = button.getAttribute('data-share');
    const title = button.getAttribute('data-title') || 'Mộc Quả';
    if (navigator.share) {
      try {
        await navigator.share({ title, text: title, url });
        return;
      } catch (error) {
        if (error?.name === 'AbortError') return;
      }
    }
    await copyLink(url, button);
  }));
  if (draft) edit(draft.id);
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

async function copyLink(url, button) {
  try {
    await navigator.clipboard.writeText(url);
    if (button) button.textContent = 'Đã chép';
  } catch {
    window.prompt('Chép link', url);
  }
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

async function saveFlags(flagships) {
  try {
    state = await api('/api/admin/landings/flagships', { method: 'POST', body: JSON.stringify({ flagships }) });
    paint();
  } catch (error) { fail(error); }
}
