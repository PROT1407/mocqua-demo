import { fold, relatedItems } from './catalog.js';
import { combosFor, vnd } from './bestbuy.js';
import { isVizaItem } from './viza.js';

// Lời chào dịp lễ và câu nêu combo, ghép sẵn bằng code (không phụ thuộc Gemini).
// Mọi con số lấy từ /api/danh-muc: holiday.pct, holiday.end, giá combo và giá từng túi.

const SHOP = 'https://mocqua.com';

function dayText(day) {
  const m = String(day || '').match(/^(\d{4})-(\d{2})-(\d{2})$/);
  return m ? m[3] + '/' + m[2] + '/' + m[1] : '';
}

function wishFor(holiday) {
  const key = fold(String(holiday.id || '') + ' ' + String(holiday.name || ''));
  if (/tet-duong|duong lich|nam moi/.test(key)) return 'Mộc Quả kính chúc anh/chị năm mới an khang, vạn sự như ý ạ!';
  if (/nguyen dan|(^|[ -])tet([ -]|$)/.test(key)) return 'Mộc Quả kính chúc anh/chị năm mới an khang thịnh vượng, vạn sự như ý ạ!';
  if (/giang sinh/.test(key)) return 'Mộc Quả kính chúc anh/chị một mùa Giáng sinh an lành, ấm áp ạ!';
  if (/phu nu|8 3|20 10/.test(key)) return 'Mộc Quả kính chúc anh/chị ' + holiday.name + ' thật nhiều niềm vui và hạnh phúc ạ!';
  return 'Mộc Quả kính chúc anh/chị ' + holiday.name + ' thật vui và ấm áp ạ!';
}

function greetingLink(holiday, catalog, message) {
  const items = catalog?.items || [];
  const hasLanding = (i) => i && i.landingUrl && isVizaItem(i) && !i.oos;
  if (message) {
    const asked = relatedItems(items, message, 12).find(hasLanding);
    if (asked && (holiday.scope !== 'custom' || (holiday.products || []).includes(asked.id))) return asked.landingUrl;
  }
  if (holiday.scope === 'viza' || holiday.scope === 'custom') {
    const inScope = items.find((i) => hasLanding(i) && (holiday.scope !== 'custom' || (holiday.products || []).includes(i.id)));
    if (inScope) return inScope.landingUrl;
  }
  return SHOP;
}

// Khóa dịp để mỗi khách chỉ được chào một lần cho mỗi dịp (kể cả năm sau, id có kèm năm).
export function holidayKey(holiday) {
  if (!holiday?.name) return '';
  return String(holiday.id || holiday.name) + '|' + String(holiday.end || '');
}

export function holidayGreeting(holiday, catalog, message = '') {
  if (!holiday?.name) return '';
  const end = dayText(holiday.end);
  let promo = '';
  if (Number.isInteger(holiday.pct)) {
    const scope = holiday.scope === 'viza' ? ' cho các món Viza Food' : holiday.scope === 'custom' ? ' cho một số món' : '';
    promo = ' Dịp này Mộc Quả có giá khuyến mãi, giảm ' + holiday.pct + '%' + scope + (end ? ' đến hết ' + end : '') + '.';
  }
  return wishFor(holiday) + promo + ' Anh/chị xem tại ' + greetingLink(holiday, catalog, message) + ' nhé.';
}

function isComboRow(item) {
  return fold(item?.line) === 'combo' || /^combo\b/i.test(String(item?.name || '')) || item?.category === 'Combo';
}

function isRi6(item) {
  return /ri\s*6/i.test(String(item?.name || '') + ' ' + String(item?.id || ''));
}

function linkOf(item) {
  return item?.landingUrl && isVizaItem(item) ? item.landingUrl : item?.url || SHOP;
}

function label(item) {
  const name = String(item.name || '');
  const brand = item.brand && !fold(name).includes(fold(item.brand)) ? item.brand : '';
  return [brand, name].filter(Boolean).join(' ') + (item.weight ? ' ' + item.weight : '');
}

// Link combo: landing của chính combo nếu có, không thì landing Viza Food của món khách hỏi, cuối cùng là trang combo.
function comboLink(row, focus) {
  if (row.landingUrl && isVizaItem(row)) return row.landingUrl;
  if (focus?.landingUrl && isVizaItem(focus) && isVizaItem(row)) return focus.landingUrl;
  return row.url || SHOP;
}

// Câu nêu combo rẻ hơn cho món khách hỏi. Trả '' nếu không có combo tiết kiệm, hoặc câu trả lời đã nêu combo đó.
export function comboMention(catalog, message, reply) {
  const items = catalog?.items || [];
  const combos = catalog?.combos || [];
  if (!items.length || !combos.length) return '';
  const related = relatedItems(items, message, 24).filter((i) => i && !i.oos && i.price > 0 && !isRi6(i));
  if (!related.length) return '';
  // Khách hỏi thẳng combo thì không cần gợi ý thêm.
  if (isComboRow(related[0]) && /combo/i.test(fold(message))) return '';
  const focus = related.find((i) => !isComboRow(i));
  if (!focus) return '';
  const same = (a, b) => (a.id && a.id === b.id) || (a.shopId && a.shopId === b.shopId);
  let variants = items.filter((r) => same(r, focus) && !r.oos && r.price > 0);
  const asked = [...fold(message).matchAll(/(\d+)\s*(g|gr|gram)\b/g)].map((m) => Number(m[1]));
  if (asked.length && variants.some((v) => asked.includes(v.grams))) variants = variants.filter((v) => asked.includes(v.grams));
  let best = null;
  for (const v of variants.length ? variants : [focus]) {
    for (const c of combosFor(v, items, combos)) {
      if (c.save > 0 && (!best || c.save > best.c.save)) best = { v, c };
    }
  }
  if (!best) return '';
  const { c } = best;
  const text = String(reply || '');
  const link = comboLink(c.row, best.v);
  if ((link && text.includes(link)) || (c.row.name && fold(text).includes(fold(c.row.name)))) return '';
  const per = c.perUnit != null ? ', tính ra ' + vnd(c.perUnit) + '/túi so với ' + vnd(best.v.price) + '/túi mua lẻ' : '';
  return 'Gợi ý tiết kiệm: ' + label(c.row) + ' giá ' + vnd(c.row.price) + ', mua từng túi hết ' + vnd(c.singles)
    + ', tiết kiệm ' + vnd(c.save) + per + '. Xem tại ' + link;
}
