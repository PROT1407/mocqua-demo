import { add } from './store.js';

const root = document.querySelector('[data-land]');
if (root) {
  const slug = root.getAttribute('data-land') || '';
  const params = new URLSearchParams(location.search);
  const allowed = ['facebook', 'zalo', 'tiktok', 'instagram', 'messenger', 'youtube', 'qr', 'share'];
  const utm = allowed.includes(params.get('utm_source')) ? params.get('utm_source') : '';
  document.cookie = `mq_land=${encodeURIComponent(`${slug}|${utm}`)}; path=/; max-age=604800; samesite=lax`;
  root.querySelectorAll('.land__thumb').forEach((button) => {
    button.addEventListener('click', () => {
      const photo = document.querySelector('#land-photo');
      const src = button.getAttribute('data-src');
      if (photo && src) photo.src = src;
    });
  });
  root.querySelectorAll('[data-add]').forEach((buy) => {
    buy.addEventListener('click', () => {
      const sku = buy.getAttribute('data-sku');
      if (!sku || buy.disabled) return;
      add(sku, 1);
      buy.textContent = 'Đã thêm vào giỏ';
    });
  });
}
