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
  const linkBtns = (page) => `${page.links.map((link) => `<button type="button" class="btn btn--small btn--ghost" data-copy="${esc(link.url)}">${esc(link.source)}</button>`).join('')}<button type="button" class="btn btn--small" data-edit="${esc(page.id)}">Sửa</button>`;
  const pages = state.pages.map((page) => `<tr>
    <td>${esc(page.sourcePath)}<br><small>${esc(page.createdAt.slice(0, 10))}</small></td>
    <td>${esc(page.name)}<br><small>${esc(page.status === 'published' ? 'Đã đăng' : 'Nháp')}</small></td>
    <td>${money(page.priceOverride || page.catalogPrice)}</td>
    <td>${esc(page.path)}</td>
    <td>${page.views}</td>
    <td>${page.orders}</td>
    <td>${money(page.revenue)}</td>
    <td class="lb__links">${linkBtns(page)}</td>
  </tr>`).join('');
  const cards = state.pages.map((page) => `<article class="lb__card">
    <div class="lb__line">
      <span class="lb__name">${esc(page.name)}<br><small>${esc(page.status === 'published' ? 'Đã đăng' : 'Nháp')} · ${money(page.priceOverride || page.catalogPrice)}</small></span>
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
  root.querySelector('#lb-make')?.addEventListener('click', async () => {
    const hit = state.flagships.find((row) => row.productId === item.value);
    const index = Number(root.querySelector('input[name="lb-form"]:checked')?.value || 0);
    const form = hit?.forms?.[index];
    const tone = root.querySelector('input[name="lb-tone"]:checked')?.value || 'anvat';
    if (!form) return;
    try {
      const created = await api('/api/admin/landings', { method: 'POST', body: JSON.stringify({ productId: form.productId, sku: form.sku, tone }) });
      draft = created.page;
      state = await api('/api/admin/landings');
      paint();
      edit(draft.id);
    } catch (error) { fail(error); }
  });
  root.querySelectorAll('[data-edit]').forEach((button) => button.addEventListener('click', () => edit(button.getAttribute('data-edit'))));
  root.querySelectorAll('[data-copy]').forEach((button) => button.addEventListener('click', async () => {
    const url = button.getAttribute('data-copy');
    try { await navigator.clipboard.writeText(url); button.textContent = 'Đã chép'; }
    catch { window.prompt('Chép link', url); }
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

async function saveFlags(flagships) {
  try {
    state = await api('/api/admin/landings/flagships', { method: 'POST', body: JSON.stringify({ flagships }) });
    paint();
  } catch (error) { fail(error); }
}
