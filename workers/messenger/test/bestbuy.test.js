import { describe, expect, it } from 'vitest';
import { compactCatalog, createCatalogSource, relatedItems } from '../../../ai-server/src/catalog.js';
import { bestBuySummary, combosFor } from '../../../ai-server/src/bestbuy.js';
import { buildAssistant } from '../../../ai-server/src/prompt.js';

const payload = {
  shipping: { shipFee: 30000, freeShip: 300000 },
  orderTiers: [{ min: 300000, pct: 3 }, { min: 500000, pct: 7 }, { min: 1000000, pct: 12 }],
  landings: [
    { slug: 'sau-rieng-yummy-anvat', productId: 'sr-yummy' },
    { slug: 'xoai-cheers-qua', productId: 'xoai-cheers', sku: 'XC200', price: 79000, catalogPrice: 89000 },
  ],
  combos: [
    { sku: 'CB3X', parts: ['XC200', 'XC200', 'XC200'] },
    { sku: 'CBYM', parts: ['SRY', 'MC'] },
  ],
  products: [
    { id: 'sr-yummy', label: 'Yummy', name: 'Sầu riêng sấy thăng hoa', cat: 'thanghoa', shopId: 'sr-yummy', variants: [
      { code: 'SRY', weightG: 105, weightLabel: '105g', price: 169000, compareAt: 199000, promo: { price: 169000, originalPrice: 199000, endsAt: '', label: 'Khuyến mãi đặc biệt · Giảm 30.000đ' }, shopId: 'sr-yummy' },
    ] },
    { id: 'sr-cheers', label: 'Cheers+', name: 'Sầu riêng sấy thăng hoa', cat: 'thanghoa', shopId: 'sr-cheers', variants: [
      { code: 'SRC', weightG: 105, weightLabel: '105g', price: 149000, shopId: 'sr-cheers' },
    ] },
    { id: 'mc', label: 'Good Good', name: 'Măng cụt sấy thăng hoa GoodGood', cat: 'thanghoa', shopId: 'mc', variants: [
      { code: 'MC', weightG: 100, weightLabel: '100g', price: 210000, shopId: 'mc' },
    ] },
    { id: 'cb-ym', label: 'Yummy', name: 'Combo sầu riêng Yummy 105g + măng cụt 100g', cat: 'combo', shopId: 'cb-ym', variants: [
      { code: 'CBYM', weightG: 205, weightLabel: '105g + 100g', price: 310000, shopId: 'cb-ym' },
    ] },
    { id: 'xoai-cheers', label: 'Cheers+', name: 'Xoài sấy dẻo', cat: 'deo', shopId: 'xoai-cheers', variants: [
      { code: 'XC200', weightG: 200, weightLabel: '200g', price: 89000, shopId: 'xoai-cheers' },
      { code: 'XC300', weightG: 300, weightLabel: '300g', price: 105000, shopId: 'xoai-cheers' },
    ] },
    { id: 'cb-x3', label: 'Cheers+', name: 'Combo 3 túi xoài sấy dẻo Cheers+ 200g', cat: 'combo', shopId: 'cb-x3', variants: [
      { code: 'CB3X', weightG: 600, weightLabel: '3 × 200g', price: 180000, shopId: 'cb-x3' },
    ] },
  ],
};

async function load(p = payload) {
  return createCatalogSource({ url: 'https://mocqua.com/api/danh-muc', origin: 'https://mocqua.com', bundle: false, fetchImpl: async () => Response.json(p) })();
}

function summaryFor(catalog, q) {
  return bestBuySummary(catalog, q, relatedItems(catalog.items, q, 24));
}

describe('Cách mua lợi nhất', () => {
  it('giá khuyến mãi kèm giá gốc và mức tiết kiệm của đúng khối lượng', async () => {
    const c = await load();
    const y = c.items.find((i) => i.sku === 'SRY');
    expect(y.price).toBe(169000);
    expect(y.compareAt).toBe(199000);
    const s = summaryFor(c, 'sầu riêng sấy giá bao nhiêu');
    expect(s).toContain('105g: giá cửa hàng 169.000đ, đang khuyến mãi, giá gốc 199.000đ, tiết kiệm 30.000đ');
    const cheers = s.split('\n').find((l) => l.includes('105g: giá cửa hàng 149.000đ'));
    expect(cheers).toContain('149.000đ');
    expect(cheers).not.toContain('khuyến mãi');
  });

  it('combo rẻ hơn tính trên mỗi túi và so với mua từng túi', async () => {
    const c = await load();
    const x = c.items.find((i) => i.sku === 'XC200');
    const [combo] = combosFor(x, c.items, c.combos);
    expect(combo.row.price).toBe(180000);
    expect(combo.singles).toBe(267000);
    expect(combo.save).toBe(87000);
    expect(combo.perUnit).toBe(60000);
    const s = summaryFor(c, 'xoài sấy dẻo');
    expect(s).toContain('Combo 3 túi xoài sấy dẻo Cheers+ 200g (3 × 200g) giá 180.000đ, mua từng túi hết 267.000đ, tiết kiệm 87.000đ, tính ra 60.000đ/túi so với 89.000đ/túi mua lẻ');
    expect(summaryFor(c, 'sầu riêng sấy')).toContain('Combo sầu riêng Yummy 105g + măng cụt 100g (105g + 100g) giá 310.000đ, mua từng túi hết 379.000đ, tiết kiệm 69.000đ');
  });

  it('khoảng còn thiếu để miễn phí giao và mức giảm theo đơn lấy từ cấu hình', async () => {
    const c = await load();
    const s = summaryFor(c, 'sầu riêng sấy');
    expect(s).toContain('còn thiếu 131.000đ để được miễn phí giao (mốc 300.000đ), phí giao 30.000đ');
    expect(s).toContain('từ 300.000đ giảm 3%, từ 500.000đ giảm 7%, từ 1.000.000đ giảm 12%');
    const other = await load({ ...payload, shipping: { shipFee: 25000, freeShip: 250000 } });
    expect(summaryFor(other, 'sầu riêng sấy')).toContain('còn thiếu 81.000đ để được miễn phí giao (mốc 250.000đ), phí giao 25.000đ');
  });

  it('ưu tiên link landing khi có', async () => {
    const c = await load();
    const s = summaryFor(c, 'sầu riêng sấy');
    expect(s).toContain('Link: https://mocqua.com/m/sau-rieng-yummy-anvat');
    expect(s).not.toContain('Link: https://mocqua.com/san-pham/sr-yummy');
    expect(s).toContain('Link: https://mocqua.com/san-pham/sr-cheers');
  });

  it('không bịa chênh lệch khi landing cùng giá, và nói rõ khi landing ghi giá khác', async () => {
    const c = await load();
    const s = summaryFor(c, 'sầu riêng sấy');
    expect(s).toContain('Trang landing https://mocqua.com/m/sau-rieng-yummy-anvat bán cùng giá với cửa hàng (169.000đ), không rẻ hơn.');
    const x = summaryFor(c, 'xoài sấy dẻo');
    expect(x).toContain('Trang landing https://mocqua.com/m/xoai-cheers-qua ghi 79.000đ, nhưng giỏ hàng tính theo giá cửa hàng 89.000đ.');
    const line300 = x.split('\n').find((l) => l.includes('300g: giá cửa hàng'));
    expect(line300).toBeTruthy();
    const block300 = x.split('  - 300g:')[1].split('\n  - ')[0];
    expect(block300).toContain('bán cùng giá với cửa hàng (105.000đ), không rẻ hơn.');
  });

  it('khách nêu khối lượng thì chỉ nói khối lượng đó, không suy giá', async () => {
    const c = await load();
    const s = summaryFor(c, 'xoài sấy dẻo 300g');
    const cheers = s.split('•').find((b) => b.startsWith(' Cheers+ Xoài'));
    expect(cheers).toContain('300g: giá cửa hàng 105.000đ');
    expect(cheers).not.toContain('200g: giá cửa hàng');
  });

  it('khối tóm tắt đi vào prompt gửi Gemini', async () => {
    const c = await load();
    const built = buildAssistant('sầu riêng sấy giá bao nhiêu', [], c);
    expect(built.system).toContain('CÁCH MUA LỢI NHẤT');
    expect(built.system).toContain('tiết kiệm 30.000đ');
    expect(compactCatalog(payload).length).toBeGreaterThan(0);
  });
});
