import { fold } from './catalog.js';

// Mộc Quả là đối tác phân phối độc quyền Viza Food. Các nhãn thuộc Viza Food.
const VIZA_BRANDS = [
  'good good',
  'goodgood',
  'cheers',
  'yummy',
  'fresh healthy',
  'kita',
  'premium',
  'viza food',
];

export function isVizaItem(item) {
  const brand = fold(item?.brand).replace(/[^a-z0-9]+/g, ' ').trim();
  if (!brand || brand === 'moc qua') return false;
  return VIZA_BRANDS.some((name) => brand === name || brand.startsWith(name + ' ') || brand.includes(name));
}

// Giữ thứ tự khớp, nhưng đưa món Viza Food lên trước.
export function prioritizeViza(items) {
  const list = [...(items || [])];
  return [...list.filter(isVizaItem), ...list.filter((item) => !isVizaItem(item))];
}
