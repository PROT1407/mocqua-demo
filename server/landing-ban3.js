// Bản 3: ngắn hơn bài cuốn, dài hơn chữ cũ. Chỉ fact trong danh mục. Chỗ thiếu để anh điền.
import { SHIP_ANSWER } from './landing-copy.js';

const HEADS = ['Hương vị', 'Từ trái chín đến túi sấy', 'Hạn dùng & bảo quản'];

export const PROMPTS = {
  ship: 'thời gian giao nội thành và đi tỉnh',
  returns: 'chính sách xem hàng và đổi trả',
  pack: 'cách gói chống sốc',
  damage: 'cách xử lý túi mềm hoặc móp khi nhận',
};

export function mark(prompt) {
  return `(Anh điền: ${prompt})`;
}

function markRe() {
  return /\(Anh điền:\s*([^)]+?)\)/g;
}

function weight(facts, fallback) {
  const value = String(facts?.weight || '').trim();
  return value || fallback;
}

function piece(meta, lead, intro, bodies, faqs) {
  return {
    meta,
    lead,
    intro,
    sections: HEADS.map((h, index) => ({ h, body: bodies[index] })),
    faqs,
  };
}

function keep() {
  return 'Hạn dùng in trên bao bì, Mộc Quả luôn gửi lô mới. Túi hàn kín: mở ra ăn ngay, muộn nhất trong ba ngày. Còn dư thì cho vào hộp đậy kín, để khô mát, tránh nắng.';
}

function shopFaqs(name) {
  return [
    { q: `${name} có tốt không?`, a: 'Tốt hay không là hợp miệng. Trang này chỉ kể điều danh mục đã ghi, không chấm điểm thay anh/chị.' },
    { q: `Cách bảo quản ${name}?`, a: 'Túi chưa mở để khô mát, tránh nắng. Mở rồi ăn ngay, muộn nhất trong ba ngày. Còn dư thì cho vào hộp đậy kín.' },
    { q: `Mua ${name} ở đâu?`, a: `Mua tại Mộc Quả, gửi từ TP.HCM. ${mark(PROMPTS.ship)} Thêm vào giỏ hoặc nhắn Zalo.` },
    { q: 'Bao bì thế nào?', a: `Nguyên túi nhà sản xuất, Mộc Quả không sang chiết. ${mark(PROMPTS.pack)}` },
    { q: 'Túi mềm hoặc móp khi nhận thì sao?', a: `Chụp ảnh nhắn Zalo, shop xem rồi trả lời. ${mark(PROMPTS.damage)} ${mark(PROMPTS.returns)}` },
  ];
}

function withShip(doc) {
  const faqs = (doc.faqs || []).filter((item) => item?.q && !/phí giao/i.test(item.q));
  faqs.push({ q: 'Phí giao hàng thế nào?', a: SHIP_ANSWER });
  return { ...doc, faqs };
}

const BAN3 = {
  'sau-rieng-say-thang-hoa-yummy'(facts) {
    const w = weight(facts, '105g');
    const name = 'sầu riêng sấy thăng hoa Yummy';
    return piece(
      'Sầu riêng sấy thăng hoa Yummy của Viza Food, giòn xốp, béo ngọt, ít mùi hơn trái tươi. Mộc Quả gửi nguyên túi.',
      'Múi vàng, giòn xốp, béo ngọt. Mùi còn, nhưng dịu hơn trái vừa bổ.',
      'Sầu riêng sấy thăng hoa Yummy của Viza Food. Một túi nhỏ, ăn liền, không phải múi tươi.',
      [
        `Có hợp không thì nếm một miếng. Danh mục ghi giòn xốp, béo thơm, ít mùi hơn sầu riêng tươi. Mộc Quả không hứa mùi y như trái vừa hái.\nMuốn thử, thêm một túi vào giỏ hoặc nhắn Zalo.`,
        `Sầu riêng chín đem sấy thăng hoa, giữ màu vàng và vị béo ngọt. Túi trên trang này là ${w}, nhãn Yummy. Danh mục không chép thành phần, nên không ghi 100% sầu riêng. ${mark('thành phần in trên túi Yummy')}\nHợp thì bấm thêm vào giỏ.`,
        `${keep()}\nGửi từ TP.HCM. ${mark(PROMPTS.ship)}`,
      ],
      [
        { q: `${name} có tốt không?`, a: 'Danh mục ghi giòn xốp, béo thơm, ít mùi hơn trái tươi. Hợp miệng hay không thì một miếng là rõ. Shop không chấm điểm.' },
        { q: `Cách bảo quản ${name}?`, a: 'Túi hàn kín. Mở ra ăn ngay, muộn nhất trong ba ngày. Còn dư cho vào hộp đậy kín, để khô mát, tránh nắng.' },
        { q: `Mua ${name} ở đâu?`, a: `Mua tại Mộc Quả, gửi từ TP.HCM. ${mark(PROMPTS.ship)}` },
        { q: 'Bao bì thế nào?', a: `Túi Yummy nguyên bao bì, không sang chiết. ${mark(PROMPTS.pack)}` },
        { q: 'Túi mềm hoặc móp khi nhận thì sao?', a: `Chụp ảnh nhắn Zalo. ${mark(PROMPTS.damage)} ${mark(PROMPTS.returns)}` },
      ],
    );
  },
  'sau-rieng-say-thang-hoa-cheers'(facts) {
    const w = weight(facts, '105g');
    const name = 'sầu riêng sấy thăng hoa Cheers+';
    return piece(
      'Sầu riêng sấy thăng hoa Cheers+ của Viza Food, nhãn ghi 100% sầu riêng tươi, túi có 3 gói nhỏ.',
      'Một dòng thành phần: 100% sầu riêng tươi. Trong túi có 3 gói nhỏ.',
      'Cheers+ của Viza Food, sầu riêng sấy thăng hoa. Mở gói nào ăn gói đó.',
      [
        `Giòn xốp, béo và ngọt đậm của sầu riêng chín. Mùi vừa, không phải trái tươi bổ giữa phòng. Nhãn gợi ý ăn trực tiếp, hoặc dùng cho kem và bánh trái cây.\nMuốn thử, thêm một túi vào giỏ hoặc nhắn Zalo.`,
        `Túi ${w}, trắng viền đỏ, ghi Vacuum Freeze Dried Durian và “3 pack inside”. Nhãn ghi thành phần 100% sầu riêng tươi, sản phẩm của Công ty Cổ phần Vi Za Food. Còn có dấu Natural Guaranteed 100%. Đó là chữ trên túi, không phải vườn ở nơi khác.\nHợp thì bấm thêm vào giỏ.`,
        `${keep()} Hai gói chưa bóc thì để nguyên trong túi lớn.`,
      ],
      [
        { q: `${name} có tốt không?`, a: 'Nhãn ghi 100% sầu riêng tươi, múi giòn xốp, béo ngọt. Có hợp miệng thì ăn một gói nhỏ là biết.' },
        { q: `Cách bảo quản ${name}?`, a: 'Túi và gói nhỏ đều hàn kín. Mở gói nào ăn ngay, muộn nhất trong ba ngày. Gói chưa bóc để khô mát, tránh nắng.' },
        { q: `Mua ${name} ở đâu?`, a: `Mua tại Mộc Quả, gửi từ TP.HCM. ${mark(PROMPTS.ship)}` },
        { q: 'Trong túi có mấy gói?', a: 'Nhãn ghi 3 pack inside: một túi lớn, bên trong 3 gói nhỏ.' },
        { q: 'Bao bì thế nào?', a: `Nguyên túi Cheers+, không sang chiết. ${mark(PROMPTS.pack)}` },
        { q: 'Túi mềm hoặc móp khi nhận thì sao?', a: `Chụp ảnh nhắn Zalo. ${mark(PROMPTS.damage)} ${mark(PROMPTS.returns)}` },
      ],
    );
  },
  'xoai-say-deo'(facts) {
    const w = weight(facts, 'túi');
    const name = 'xoài sấy dẻo Fresh & Healthy';
    return piece(
      'Xoài sấy dẻo Fresh & Healthy của Viza Food, lát dẻo chua ngọt. Nhiều màu túi, cùng một loại xoài.',
      'Lát xoài chín, dẻo, chua ngọt. Không phải miếng thăng hoa giòn xốp.',
      'Xoài sấy dẻo Fresh & Healthy của Viza Food. Đổi màu túi, không đổi vị.',
      [
        `Dẻo mềm, ngọt trước, chua nhẹ sau. Danh mục gọi là lát xoài chín vàng óng, chua ngọt hài hoà. Ai muốn miếng tan trong miệng thì đây không phải túi đó.\nMuốn thử, thêm một túi vào giỏ hoặc nhắn Zalo.`,
        `Xoài chín thái lát, sấy dẻo. Túi trên trang này là ${w}. Cùng khối lượng thì cùng giá, dù túi xanh, đáy xanh, kem đáy vàng, trắng trong hay hồng cam. Danh mục không in tỷ lệ xoài và đường. Đừng lẫn với Cheers+, nơi nhãn ghi 95% xoài. ${mark('thành phần in trên túi xoài Fresh & Healthy')}\nHợp thì bấm thêm vào giỏ.`,
        keep(),
      ],
      [
        { q: `${name} có tốt không?`, a: 'Danh mục ghi lát dẻo, chua ngọt hài hoà. Không giòn xốp. Nếm một lát là biết có hợp không.' },
        { q: `Cách bảo quản ${name}?`, a: 'Túi hàn kín. Mở ra ăn ngay, muộn nhất trong ba ngày, kẻo lát dai. Còn dư cho vào hộp đậy kín, để khô mát.' },
        { q: `Mua ${name} ở đâu?`, a: `Mua tại Mộc Quả, gửi từ TP.HCM. ${mark(PROMPTS.ship)}` },
        { q: 'Đổi màu túi có đổi xoài không?', a: 'Không. Danh mục nói nhiều mẫu bao bì, bên trong cùng một loại xoài sấy dẻo.' },
        { q: 'Bao bì thế nào?', a: `Nguyên túi Fresh & Healthy. ${mark(PROMPTS.pack)}` },
        { q: 'Túi mềm hoặc móp khi nhận thì sao?', a: `Chụp ảnh nhắn Zalo. ${mark(PROMPTS.damage)} ${mark(PROMPTS.returns)}` },
      ],
    );
  },
  'xoai-say-deo-muoi-ot'(facts) {
    const w = weight(facts, 'túi');
    const name = 'xoài sấy dẻo muối ớt Fresh & Healthy';
    return piece(
      'Xoài sấy dẻo muối ớt Fresh & Healthy của Viza Food: ngọt của xoài chín, mặn cay của muối ớt.',
      'Xoài dẻo áo muối ớt. Ngọt gặp mặn cay, không phải xoài thuần.',
      'Xoài sấy dẻo muối ớt Fresh & Healthy của Viza Food. Một lát là thấy muối ớt, không cần đoán.',
      [
        `Xoài chín dẻo mềm, lớp áo muối ớt mặn ngọt cay dịu. Không phải ớt bột rắc dày.\nMuốn thử, thêm một túi vào giỏ hoặc nhắn Zalo.`,
        `Dòng Fresh & Healthy, Viza Food. Túi trên trang này là ${w}. Cỡ 100g, 200g và 500g. Mẫu bao bì trắng đáy đỏ cam hoặc trắng đáy cam, cùng một vị. Thành phần và tỷ lệ in trên mặt sau túi.\nHợp thì bấm thêm vào giỏ.`,
        keep(),
      ],
      [
        { q: `${name} có tốt không?`, a: 'Hợp người thích mặn cay. Danh mục ghi xoài dẻo áo muối ớt. Không cay hơn những gì túi có.' },
        { q: `Cách bảo quản ${name}?`, a: 'Túi hàn kín. Muối ớt dễ hút ẩm: mở ra ăn ngay, muộn nhất trong ba ngày. Còn dư cho vào hộp đậy kín.' },
        { q: `Mua ${name} ở đâu?`, a: `Mua tại Mộc Quả, gửi từ TP.HCM. ${mark(PROMPTS.ship)}` },
        { q: 'Bao bì thế nào?', a: `Nguyên túi Fresh & Healthy. ${mark(PROMPTS.pack)}` },
        { q: 'Túi mềm hoặc móp khi nhận thì sao?', a: `Chụp ảnh nhắn Zalo. ${mark(PROMPTS.damage)} ${mark(PROMPTS.returns)}` },
      ],
    );
  },
  'coc-say-deo-muoi-ot-goodgood'(facts) {
    const w = weight(facts, 'túi');
    const name = 'cóc sấy dẻo muối ớt GoodGood';
    return piece(
      'Cóc sấy dẻo muối ớt GoodGood của Viza Food, chua thanh, sần sật, cay nhẹ. Nhãn ghi Natural Guaranteed 100%, No Cholesterol, Fresh Fruit.',
      'Chua thanh là chủ đạo, ít ngọt, dẻo vừa mà vẫn giữ độ sần của thịt cóc.',
      'Cóc sấy dẻo muối ớt GoodGood của Viza Food, tên in Dried Ambarella.',
      [
        `Chua thanh, sần sật, áo muối ớt mặn cay vừa phải. Hợp ăn vặt chua cay nhẹ.\nMuốn thử, thêm một túi vào giỏ hoặc nhắn Zalo.`,
        `Túi trên trang này là ${w}. Dòng này có túi xanh 80g và túi đỏ 100g. Nhãn ghi Natural Guaranteed 100%, No Cholesterol, Fresh Fruit. Không ghi Halal.\nHợp thì bấm thêm vào giỏ.`,
        keep(),
      ],
      [
        { q: 'Túi xanh 80g và túi đỏ 100g có khác vị không?', a: 'Cùng dòng cóc muối ớt GoodGood, khác quy cách đóng gói. Thông tin chi tiết xem trên bao bì từng túi.' },
        { q: 'Bao bì có ghi Halal không?', a: 'Không. Nhãn cóc ghi Natural Guaranteed 100%, No Cholesterol, Fresh Fruit.' },
        { q: `Cách bảo quản ${name}?`, a: 'Túi hàn kín. Mở ra ăn ngay, muộn nhất trong ba ngày. Còn dư cho vào hộp đậy kín.' },
        { q: `Mua ${name} ở đâu?`, a: `Mua tại Mộc Quả, gửi từ TP.HCM. ${mark(PROMPTS.ship)}` },
        { q: 'Bao bì thế nào?', a: `Nguyên túi GoodGood. ${mark(PROMPTS.pack)}` },
      ],
    );
  },
  'mit-say-gion'(facts) {
    const w = weight(facts, '300g');
    const name = 'mít sấy Thái';
    return piece(
      'Mít sấy Thái Fresh & Healthy của Viza Food, múi vàng giòn rụm, thơm mít chín. Mẫu vàng cũ đã hết.',
      'Mít sấy Thái giòn rụm, vàng, thơm mít chín. Không dẻo.',
      'Mít sấy Thái dòng Fresh & Healthy, Viza Food. Cắn có tiếng nhẹ.',
      [
        `Múi vàng, giòn rụm, thơm mít chín. Danh mục không gọi món này là sấy dẻo. Một miếng là biết giòn thật hay chỉ thơm.\nMuốn thử, thêm một túi vào giỏ hoặc nhắn Zalo.`,
        `Mít chín tách múi, sấy giòn, giữ màu vàng. Túi trên trang này là ${w}. Mẫu bao bì vàng đã hết, Mộc Quả giao túi Fresh & Healthy mới, cùng 300g. ${mark('thành phần in trên túi mít sấy Thái')}\nHợp thì bấm thêm vào giỏ.`,
        keep(),
      ],
      [
        { q: `${name} có tốt không?`, a: 'Danh mục ghi múi vàng giòn rụm, thơm mít chín. Hợp người thích giòn, không phải lát dẻo.' },
        { q: `Cách bảo quản ${name}?`, a: 'Túi hàn kín. Mở ra ăn ngay cho còn giòn, muộn nhất trong ba ngày. Còn dư cho vào hộp đậy kín, để khô mát.' },
        { q: `Mua ${name} ở đâu?`, a: `Mua tại Mộc Quả, gửi từ TP.HCM. ${mark(PROMPTS.ship)}` },
        { q: 'Còn túi vàng không?', a: 'Mẫu vàng đã hết. Đang giao túi mít sấy Thái Fresh & Healthy mới, 300g.' },
        { q: 'Bao bì thế nào?', a: `Nguyên túi nhà sản xuất. ${mark(PROMPTS.pack)}` },
        { q: 'Túi mềm hoặc móp khi nhận thì sao?', a: `Chụp ảnh nhắn Zalo. ${mark(PROMPTS.damage)} ${mark(PROMPTS.returns)}` },
      ],
    );
  },
  'mang-cut-say-thang-hoa-goodgood'(facts) {
    const w = weight(facts, '100g');
    const name = 'măng cụt sấy thăng hoa GoodGood';
    return piece(
      'Măng cụt sấy thăng hoa GoodGood của Viza Food, múi trắng giòn xốp, chua ngọt. Nhãn ghi 100% Natural, No Additives.',
      'Múi trắng, giòn xốp, chua ngọt thanh. Nhãn ghi 100% Natural và No Additives.',
      'Măng cụt sấy thăng hoa GoodGood của Viza Food. Múi trắng, không phải múi vàng của sầu riêng.',
      [
        `Múi trắng, giòn xốp, tan nhẹ, chua thanh xen ngọt dịu. Hợp ăn cùng trà, không ngấy.\nMuốn thử, thêm một túi vào giỏ hoặc nhắn Zalo.`,
        `Túi ${w}, dòng GoodGood của Viza Food, in Mango Steen Dried. Quả được cấp đông và tách ẩm ở nhiệt độ thấp, giữ phom múi. Xuất xứ Product of Vietnam. Nhãn ghi 100% Natural, No Additives, Cholesterol Free, 100% Fresh Fruit và Halal.\nHợp thì bấm thêm vào giỏ.`,
        keep(),
      ],
      [
        { q: `${name} có tốt không?`, a: 'Nhãn ghi 100% Natural, No Additives. Vị chua ngọt thanh, giòn xốp. Hợp hay không thì nếm một múi.' },
        { q: `Cách bảo quản ${name}?`, a: 'Đồ thăng hoa hút ẩm. Túi hàn kín: mở ra ăn ngay, muộn nhất trong ba ngày. Còn dư cho vào hộp đậy kín.' },
        { q: `Mua ${name} ở đâu?`, a: `Mua tại Mộc Quả, gửi từ TP.HCM. ${mark(PROMPTS.ship)}` },
        { q: 'Bao bì thế nào?', a: `Túi GoodGood nguyên bao bì. ${mark(PROMPTS.pack)}` },
        { q: 'Túi mềm hoặc móp khi nhận thì sao?', a: `Múi thăng hoa mềm khi hút ẩm. Chụp ảnh nhắn Zalo. ${mark(PROMPTS.damage)} ${mark(PROMPTS.returns)}` },
      ],
    );
  },
  'thom-say-deo'(facts) {
    const w = weight(facts, '80g');
    const name = 'thơm sấy dẻo';
    return piece(
      'Thơm (dứa) sấy dẻo GoodGood của Viza Food, khoanh chua ngọt thanh. Gói nhỏ, ăn liền.',
      'Khoanh thơm sấy dẻo, chua ngọt thanh. Gói nhỏ, vừa một lần.',
      'Thơm sấy dẻo, còn gọi là dứa, dòng GoodGood của Viza Food.',
      [
        `Chua ngọt thanh mát, dẻo. Danh mục không kể độ chua bằng số. Một khoanh là biết có hợp nước mình không.\nMuốn thử, thêm một túi vào giỏ hoặc nhắn Zalo.`,
        `Thơm chín cắt khoanh, sấy dẻo. Túi trên trang này là ${w}. ${mark('thành phần in trên túi thơm')}\nHợp thì bấm thêm vào giỏ.`,
        keep(),
      ],
      [
        { q: `${name} có tốt không?`, a: 'Danh mục ghi khoanh thơm chua ngọt thanh mát. Gói nhỏ để nếm thử, không phải túi lớn cả nhà.' },
        { q: `Cách bảo quản ${name}?`, a: 'Túi hàn kín. Mở ra ăn ngay, muộn nhất trong ba ngày. Còn dư cho vào hộp đậy kín, để khô mát.' },
        { q: `Mua ${name} ở đâu?`, a: `Mua tại Mộc Quả, gửi từ TP.HCM. ${mark(PROMPTS.ship)}` },
        { q: 'Bao bì thế nào?', a: `Gói GoodGood nguyên túi. ${mark(PROMPTS.pack)}` },
        { q: 'Túi mềm hoặc móp khi nhận thì sao?', a: `Chụp ảnh nhắn Zalo. ${mark(PROMPTS.damage)} ${mark(PROMPTS.returns)}` },
      ],
    );
  },
  'vz-mix-cb-ch-mit'(facts) {
    const w = weight(facts, '105g + 300g');
    return piece(
      'Hai túi riêng: sầu riêng sấy thăng hoa Cheers+ và mít sấy Thái giòn. Không trộn một bao.',
      'Hai túi, hai vị. Sầu riêng Cheers+ một túi, mít sấy Thái một túi.',
      'Phần này là hai túi để riêng. Không phải một vị trộn.',
      [
        `Sầu riêng Cheers+ giòn xốp, béo ngọt, nhãn ghi 100% sầu riêng tươi, bên trong 3 gói nhỏ. Mít sấy Thái giòn rụm, vàng, thơm mít chín. Ăn sầu riêng trước thì mít sau là một nhịp nghỉ. Ai ngại mùi sầu riêng thì túi mít vẫn nguyên.\nMuốn thử, thêm một phần vào giỏ hoặc nhắn Zalo.`,
        `Quy cách ${w}: một túi Cheers+ 105g và một túi mít sấy Thái Fresh & Healthy 300g. Mít giao túi mới, mẫu vàng cũ đã hết. Sầu riêng sấy thăng hoa. Mít sấy giòn, không phải thăng hoa. ${mark('thành phần in trên túi mít sấy Thái')}\nHợp thì bấm thêm vào giỏ.`,
        `${keep()} Mỗi túi mở riêng. Túi kia chưa bóc thì để nguyên.`,
      ],
      [
        { q: 'Combo này có trộn trong một túi không?', a: 'Không. Một túi sầu riêng Cheers+ và một túi mít sấy Thái, mỗi túi một vị.' },
        { q: 'Cách bảo quản hai túi này?', a: 'Cả hai hàn kín. Mở túi nào ăn ngay, muộn nhất trong ba ngày. Còn dư cho vào hộp đậy kín.' },
        { q: 'Mua combo này ở đâu?', a: `Mua tại Mộc Quả, gửi từ TP.HCM. ${mark(PROMPTS.ship)}` },
        { q: 'Bao bì thế nào?', a: `Hai túi nhà sản xuất, không sang chiết chung. ${mark(PROMPTS.pack)}` },
        { q: 'Túi mềm hoặc móp khi nhận thì sao?', a: `Chụp ảnh nhắn Zalo. ${mark(PROMPTS.damage)} ${mark(PROMPTS.returns)}` },
      ],
    );
  },
  'vz-mix-cb-xmi'(facts) {
    const w = weight(facts, '300g + 200g');
    return piece(
      'Hai túi Fresh & Healthy: mít sấy Thái giòn và xoài sấy dẻo. Mỗi túi một vị.',
      'Giòn một túi, dẻo một túi. Mít sấy Thái và xoài, không nhập chung.',
      'Hai túi Fresh & Healthy của Viza Food, để riêng.',
      [
        `Mít sấy Thái giòn rụm, vàng, thơm mít chín. Xoài dẻo, chua ngọt, không muối ớt. Đổi thứ tự cũng nhận ra từng món.\nMuốn thử, thêm một phần vào giỏ hoặc nhắn Zalo.`,
        `Quy cách ${w}: một túi mít sấy Thái 300g và một túi xoài sấy dẻo 200g, ảnh danh mục là túi vàng. Mít giao túi mới, mẫu vàng cũ đã hết. ${mark('thành phần in trên túi mít và túi xoài')}\nHợp thì bấm thêm vào giỏ.`,
        `${keep()} Mở một túi, để túi kia chưa bóc.`,
      ],
      [
        { q: 'Combo này có trộn trong một túi không?', a: 'Không. Một túi mít sấy Thái và một túi xoài sấy dẻo.' },
        { q: 'Cách bảo quản hai túi này?', a: 'Cả hai hàn kín. Mở túi nào ăn ngay, muộn nhất trong ba ngày. Còn dư cho vào hộp đậy kín.' },
        { q: 'Mua combo này ở đâu?', a: `Mua tại Mộc Quả, gửi từ TP.HCM. ${mark(PROMPTS.ship)}` },
        { q: 'Bao bì thế nào?', a: `Hai túi Fresh & Healthy nguyên bao bì. ${mark(PROMPTS.pack)}` },
        { q: 'Túi mềm hoặc móp khi nhận thì sao?', a: `Chụp ảnh nhắn Zalo. ${mark(PROMPTS.damage)} ${mark(PROMPTS.returns)}` },
      ],
    );
  },
  'vz-mix-cb-ymmc'(facts) {
    const w = weight(facts, '105g + 100g');
    return piece(
      'Hai túi thăng hoa để riêng: sầu riêng Yummy béo ngọt, măng cụt GoodGood chua thanh.',
      'Béo một túi, thanh một túi. Không phải một mùi chung.',
      'Hai túi sấy thăng hoa, hai nhãn, không trộn múi.',
      [
        `Sầu riêng Yummy giòn xốp, béo ngọt, mùi dịu hơn trái tươi. Măng cụt GoodGood trắng, xốp, chua ngọt, nhãn ghi 100% Natural và No Additives. Ai không ăn sầu riêng thì túi măng cụt vẫn nguyên.\nMuốn thử, thêm một phần vào giỏ hoặc nhắn Zalo.`,
        `Quy cách ${w} gồm hai túi nguyên bản đóng gói riêng: một túi sầu riêng sấy thăng hoa Yummy 105g và một túi măng cụt sấy thăng hoa GoodGood 100g. Cả hai đều sấy thăng hoa từ nhà sản xuất, không trộn múi vàng với múi trắng.\nNếu còn phân vân túi lẻ, anh/chị có thể [[Thử túi lẻ Sầu riêng sấy thăng hoa Yummy|/san-pham/sau-rieng-say-thang-hoa-yummy]] hoặc nhắn Zalo [[zalo]].`,
        `${keep()} Mở một túi, để túi kia chưa bóc.`,
      ],
      [
        { q: 'Combo này có trộn trong một túi không?', a: 'Không. Một túi sầu riêng Yummy và một túi măng cụt GoodGood.' },
        { q: 'Cách bảo quản hai túi này?', a: 'Cả hai hàn kín. Mở túi nào ăn ngay, muộn nhất trong ba ngày. Còn dư cho vào hộp đậy kín.' },
        { q: 'Mua combo này ở đâu?', a: `Mua tại Mộc Quả, gửi từ TP.HCM. ${mark(PROMPTS.ship)}` },
        { q: 'Bao bì thế nào?', a: `Hai túi nhà sản xuất, không sang chiết chung. ${mark(PROMPTS.pack)}` },
        { q: 'Túi mềm hoặc móp khi nhận thì sao?', a: `Chụp ảnh nhắn Zalo. ${mark(PROMPTS.damage)} ${mark(PROMPTS.returns)}` },
      ],
    );
  },
};

function bagLine(part) {
  const name = /mít/i.test(`${part.fruit || ''} ${part.name || ''}`)
    ? String(part.name || '').replace(/mít thái/gi, 'mít sấy Thái')
    : part.name;
  const qty = part.qty > 1 ? `${part.qty} túi` : 'Một túi';
  const size = part.weight ? ` ${part.weight}` : '';
  return `${qty} ${name}${size}.`;
}

function genericBan3(facts) {
  const name = String(facts?.name || 'món này').trim();
  const parts = Array.isArray(facts?.parts) ? facts.parts : [];
  const bundle = facts?.form === 'combo' || facts?.form === 'hop' || parts.length > 0;
  const lead = bundle
    ? 'Mỗi món một túi riêng. Không trộn chung một bao.'
    : 'Ăn liền, nguyên túi nhà sản xuất.';
  const origin = parts.length
    ? `Gồm ${parts.map(bagLine).join(' ')} Mỗi túi một vị.`
    : `Quy cách ${weight(facts, 'xem trên bao bì')}. ${mark('thành phần in trên bao bì')}`;
  return piece(
    `${name}. Mộc Quả gửi nguyên túi, không sang chiết.`.slice(0, 160),
    lead,
    bundle ? `${name}. Đây là nhiều túi để riêng.` : `${name}. Mộc Quả bán nguyên túi.`,
    [
      `${lead}\nMuốn thử, thêm vào giỏ hoặc nhắn Zalo.`,
      `${origin}\nHợp thì bấm thêm vào giỏ.`,
      facts?.maker === 'viza' || !facts?.maker
        ? `${keep()}\n${mark(PROMPTS.ship)}`
        : `Đọc hạn dùng và cách bảo quản trên bao bì. ${mark(PROMPTS.ship)}`,
    ],
    shopFaqs(name),
  );
}

export function ban3Document(facts, tone = 'anvat') {
  const build = BAN3[facts?.id] || genericBan3;
  return withShip(build(facts, tone));
}

export function ban3Ids() {
  return Object.keys(BAN3);
}

function placeholderBlob(doc) {
  const hero = doc?.hero || {};
  const close = doc?.close || {};
  return [
    doc?.meta,
    doc?.intro,
    doc?.lead,
    hero.eyebrow,
    hero.title,
    hero.note,
    ...(hero.bullets || []),
    ...(doc?.sections || []).flatMap((section) => [section.h, section.body, ...(section.items || [])]),
    ...(doc?.faqs || []).map((item) => `${item.q} ${item.a}`),
    close.h,
  ].join('\n');
}

export function placeholderKeys(doc) {
  const blob = placeholderBlob(doc);
  const keys = [];
  for (const match of blob.matchAll(markRe())) {
    const key = match[1].trim();
    if (key && !keys.includes(key)) keys.push(key);
  }
  return keys;
}

export function applyPlaceholders(doc, fills, { showMarks = false } = {}) {
  const map = fills && typeof fills === 'object' ? fills : {};
  const swap = (text) => String(text || '').replace(markRe(), (all, prompt) => {
    const value = String(map[prompt.trim()] || '').trim();
    if (value) return value;
    return showMarks ? all : '';
  }).replace(/[ \t]{2,}/g, ' ').replace(/[ \t]+\n/g, '\n').replace(/\n{3,}/g, '\n\n').trim();
  if (!doc) return doc;
  return {
    ...doc,
    meta: swap(doc.meta),
    intro: swap(doc.intro),
    lead: swap(doc.lead || ''),
    hero: doc.hero ? {
      ...doc.hero,
      eyebrow: swap(doc.hero.eyebrow),
      title: swap(doc.hero.title),
      note: swap(doc.hero.note),
      bullets: (doc.hero.bullets || []).map((line) => swap(line)),
    } : doc.hero,
    sections: (doc.sections || []).map((section) => ({
      ...section,
      h: swap(section.h),
      body: swap(section.body),
      items: Array.isArray(section.items) ? section.items.map((line) => swap(line)) : section.items,
    })),
    faqs: (doc.faqs || []).map((item) => ({ ...item, q: swap(item.q), a: swap(item.a) })),
    close: doc.close ? { ...doc.close, h: swap(doc.close.h) } : doc.close,
  };
}
