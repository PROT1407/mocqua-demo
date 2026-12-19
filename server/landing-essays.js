// Bài chữ mới cho từng món chủ lực. Chỉ kể điều danh mục đã ghi. Thiếu thì nói thật.
const HEADS = ['Hương vị', 'Từ trái chín đến túi sấy', 'Thành phần', 'Hạn dùng & bảo quản', 'Thưởng thức ngon hơn', 'Dành cho ai'];

function weight(facts, fallback) {
  const value = String(facts?.weight || '').trim();
  return value || fallback;
}

function toneLine(tone, lines) {
  return lines[tone] || lines.anvat;
}

function doc(meta, intro, bodies, faqs) {
  return {
    meta,
    intro,
    sections: HEADS.map((h, index) => ({ h, body: bodies[index] })),
    faqs,
  };
}

const ESSAYS = {
  'sau-rieng-say-thang-hoa-yummy'(facts, tone) {
    const w = weight(facts, '105g');
    return doc(
      'Sầu riêng sấy thăng hoa Yummy, túi giòn xốp béo ngọt, ít mùi hơn trái tươi. Mộc Quả gửi nguyên túi.',
      'Túi Yummy này là sầu riêng chín đem sấy thăng hoa. Múi vàng, giòn xốp, béo ngọt, mùi nhẹ hơn trái vừa bổ. Mộc Quả bán nguyên túi, không sang chiết.',
      [
        `Mở túi ${w} là thấy múi vàng, khô, không dính tay. Cắn vào giòn xốp rồi tan, vị béo ngọt của sầu riêng chín còn đó. Mùi thơm, nhưng dịu hơn trái tươi để trên mâm. Danh mục shop ghi đúng vậy: giòn xốp, béo thơm, ít mùi hơn sầu riêng tươi. Mộc Quả không thêm chữ “béo ngậy số một” hay hứa mùi y như trái vừa hái. Anh/chị ăn một miếng là biết hợp miệng mình hay không.`,
        `Sầu riêng chín được sấy thăng hoa để giữ vị béo ngọt và màu vàng. Túi đang mở trên trang này là ${w}, nhãn Yummy, dòng của Viza Food. Túi kín, shop giao nguyên bao bì, không trộn thêm múi lạ vào trong. Danh mục không ghi vườn nào, mùa nào. Mộc Quả không bịa vùng trồng. Muốn hỏi lô đang gửi, nhắn Zalo, shop xem túi trên kệ rồi trả lời.`,
        'Danh mục không chép dòng thành phần của túi Yummy này. Mộc Quả không tự điền “100% sầu riêng” nếu bao bì trang này không ghi câu đó. Khi nhận hàng, anh/chị đọc mặt sau túi. Shop chỉ bán nguyên túi nhà sản xuất, không thêm đường, không tẩm vị tại cửa hàng.',
        'Hạn dùng in trên bao bì, Mộc Quả luôn gửi lô mới. Danh mục không ghi số tháng. Túi Yummy hàn kín, mở ra không đậy lại được. Ăn ngay cho múi còn xốp, muộn nhất trong ba ngày. Túi chưa mở để nơi khô mát, tránh nắng. Túi một cỡ nhỏ vừa một lần ngồi, hoặc chia vài người cho hết.',
        `Túi ${w} vừa một người ăn vài lần, hoặc để khách nhâm nhi với trà không đường. ${toneLine(tone, {
          tet: 'Ngày Tết, để túi Yummy cạnh ấm trà. Khách thích sầu riêng thì mở, không cần bày múi tươi cho nặng mâm.',
          anvat: 'Trà chiều hay ngăn bàn, một nhúm là đủ. Vị béo nên ăn chậm, không cần ăn hết túi một lúc.',
          qua: 'Túi kín, nhãn rõ, bỏ vào hộp quà nhỏ là xong. Người nhận ăn được ngay, không phải bổ trái.',
        })}`,
        'Hợp người mê sầu riêng mà ngại mùi nồng của trái tươi, hoặc muốn thử một túi trước khi ghép combo. Chưa ăn bao giờ thì một túi là đủ để biết. Hợp thì lấy thêm. Chưa hợp thì nhắn Zalo, shop còn vị khác. Anh/chị muốn nếm thử, cứ thêm một túi vào giỏ — Mộc Quả gói cẩn thận gửi tận tay. Cần hỏi thêm vị hay cách biếu, nhắn Zalo cho Mộc Quả nhé.',
      ],
      [
        { q: 'Túi Yummy có ghi thành phần trên trang không?', a: 'Trang này không chép dòng thành phần vì danh mục không ghi. Anh/chị xem trên bao bì khi nhận túi.' },
        { q: 'Mùi có nặng như sầu riêng tươi không?', a: 'Danh mục ghi ít mùi hơn trái tươi. Vẫn là mùi sầu riêng, chỉ dịu hơn.' },
      ],
    );
  },
  'sau-rieng-say-thang-hoa-cheers'(facts, tone) {
    const w = weight(facts, '105g');
    return doc(
      'Sầu riêng sấy thăng hoa Cheers+, túi 100% sầu riêng tươi, bên trong 3 gói nhỏ. Mộc Quả gửi nguyên túi.',
      'Cheers+ ghi trên nhãn một dòng thành phần: 100% sầu riêng tươi. Túi sấy thăng hoa, bên trong chia sẵn 3 gói nhỏ. Mộc Quả bán nguyên túi trắng viền đỏ.',
      [
        'Múi sấy thăng hoa giòn xốp, béo và ngọt đậm của sầu riêng chín. Mùi thơm vừa phải, không phải trái tươi bổ ra giữa phòng. Ăn trực tiếp được. Nhãn còn gợi ý dùng làm nguyên liệu cho kem và bánh trái cây. Mộc Quả không bịa thêm vị muối hay vị sữa. Một gói nhỏ ăn chậm là thấy béo.',
        `Túi trên trang này là ${w}. Mặt trước ghi Vacuum Freeze Dried Durian, Sầu riêng sấy thăng hoa, và “3 pack inside”. Mặt sau ghi thành phần 100% sầu riêng tươi, sản phẩm của Công ty Cổ phần Vi Za Food, TP. Thủ Đức, TP. Hồ Chí Minh. Nhãn còn có Natural Guaranteed 100%, Production technology Japan và Halal. Đó là chữ in trên túi, Mộc Quả chép lại, không suy ra vườn trồng ở Nhật. Sầu riêng là trái trong túi, cách làm ghi theo công nghệ trên nhãn.`,
        'Thành phần nhãn ghi đúng một món: 100% sầu riêng tươi. Shop không thêm đường, không tẩm trong cửa hàng, không sang chiết từng múi ra túi nilon. Muốn đối chiếu, xem mặt sau túi khi nhận. Chữ trên trang chỉ nhắc những gì danh mục đã đọc trên bao bì.',
        'Hạn dùng in trên bao bì, Mộc Quả luôn gửi lô mới. Danh mục không ghi số tháng. Nhãn dặn để nơi khô ráo, thoáng mát, tránh nắng khi túi còn nguyên. Túi và gói nhỏ bên trong đều hàn kín, không đậy lại. Mở gói nào ăn ngay, muộn nhất trong ba ngày. Hai gói chưa bóc thì để nguyên trong túi lớn.',
        `Ba gói nhỏ tiện chia nhà, hoặc mang một gói đi làm và để hai gói kín ở nhà. ${toneLine(tone, {
          tet: 'Mâm trà Tết chỉ cần bóc một gói. Hết khách thì hai gói kia vẫn kín.',
          anvat: 'Một gói là phần ăn vặt của một buổi. Không cần mở cả túi 105g một lần.',
          qua: 'Túi trắng viền đỏ, nhãn song ngữ, bỏ vào hộp quà là người nhận thấy ngay món gì.',
        })}`,
        'Hợp người muốn sầu riêng thăng hoa mà đọc được thành phần một dòng, và thích chia gói nhỏ cho khỏi ẩm. Nên nếm một túi trước khi lấy combo có Cheers+. Anh/chị muốn nếm thử, cứ thêm một túi vào giỏ — Mộc Quả gói cẩn thận gửi tận tay. Cần hỏi thêm vị hay cách biếu, nhắn Zalo cho Mộc Quả nhé.',
      ],
      [
        { q: 'Trong túi có mấy gói?', a: 'Nhãn ghi 3 pack inside: túi lớn, bên trong 3 gói nhỏ.' },
        { q: 'Có đường thêm không?', a: 'Nhãn ghi thành phần 100% sầu riêng tươi. Shop không thấy dòng đường trên mô tả danh mục của túi này.' },
      ],
    );
  },
  'xoai-say-deo'(facts, tone) {
    const w = weight(facts, 'túi');
    return doc(
      'Xoài sấy dẻo Fresh & Healthy, lát dẻo chua ngọt, cùng vị dù đổi màu túi. Mộc Quả gửi nguyên túi.',
      'Xoài chín thái lát, sấy dẻo, vàng óng, chua ngọt hài hoà. Fresh & Healthy là dòng của Viza Food. Nhiều mẫu bao bì, bên trong cùng một loại xoài.',
      [
        'Lát xoài dẻo, mềm, không phải miếng thăng hoa giòn xốp. Vị chua ngọt nằm cân, ngọt trước, chua nhẹ sau, ăn từng lát thì rõ hơn là nhai một nắm. Danh mục gọi là lát xoài chín vàng óng. Mộc Quả không hứa giòn tan, vì cách làm của túi này là sấy dẻo. Cầm lát thấy dai nhẹ, không dính siro.',
        `Túi đang bán trên trang này là ${w}. Cùng dòng còn túi 100g, 200g, 300g và 500g. Cùng khối lượng thì cùng giá, dù túi xanh lá, đáy xanh, kem đáy vàng, trắng trong hay hồng cam. Danh mục nói rõ nhiều mẫu màu, bên trong cùng một loại xoài sấy dẻo. Shop không tách “xoài túi vàng ngon hơn túi trắng”. Mộc Quả không ghi vườn. Xuất xứ vùng trồng không có trong mô tả, nên không bịa.`,
        'Trang danh mục của dòng Fresh & Healthy này không in tỷ lệ xoài và đường. Đừng lẫn với túi Cheers+, nơi nhãn ghi 95% xoài và 5% đường. Túi này shop chỉ nói lát xoài sấy dẻo. Thành phần chi tiết anh/chị đọc trên bao bì khi nhận. Mộc Quả không sang chiết, không trộn lát túi khác vào.',
        'Hạn dùng in trên bao bì, Mộc Quả luôn gửi lô mới. Không có số tháng trong danh mục. Túi Fresh & Healthy hàn miệng, không đậy lại được. Mở rồi ăn ngay, muộn nhất trong ba ngày, kẻo lát dai. Túi chưa mở để khô mát, tránh nắng. Ăn một mình thì chọn túi nhỏ; nhà đông thì túi lớn, ăn một lần cho hết.',
        `Một túi nhỏ là phần ăn vặt. Túi lớn hơn để cả nhà. ${toneLine(tone, {
          tet: 'Tết để vài túi khác màu trên đĩa, khách lấy lát xoài với trà. Không cần trái tươi.',
          anvat: 'Bỏ túi vào ngăn bàn. Một lát giữa giờ là đủ, vị chua ngọt không cần thêm muối.',
          qua: 'Túi nguyên, nhãn Fresh & Healthy rõ, xếp vào giỏ quà nhỏ. Người nhận thấy màu túi và ăn được ngay.',
        })}`,
        'Hợp người thích xoài dẻo chua ngọt, chưa cần vị muối ớt. Nên ăn một túi đúng khối lượng mình hay ăn, rồi hẵng lấy combo sáu túi hoặc ghép món khác. Anh/chị muốn nếm thử, cứ thêm một túi vào giỏ — Mộc Quả gói cẩn thận gửi tận tay. Cần hỏi thêm vị hay cách biếu, nhắn Zalo cho Mộc Quả nhé.',
      ],
      [
        { q: 'Túi vàng và túi trắng có khác vị không?', a: 'Danh mục ghi cùng khối lượng thì cùng giá, bên trong cùng một loại xoài sấy dẻo. Khác màu bao bì.' },
        { q: 'Đây có phải xoài 95% như Cheers+ không?', a: 'Không. Tỷ lệ 95% xoài và 5% đường là nhãn Cheers+. Túi Fresh & Healthy này không ghi tỷ lệ đó trong danh mục.' },
      ],
    );
  },
  'xoai-say-deo-muoi-ot'(facts, tone) {
    const w = weight(facts, 'túi');
    return doc(
      'Xoài sấy dẻo muối ớt Fresh & Healthy, lát dẻo áo mặn cay. Mộc Quả gửi nguyên túi.',
      'Vẫn là xoài sấy dẻo, thêm lớp muối ớt mặn cay. Dòng Fresh & Healthy của Viza Food. Ăn một miếng dễ muốn miếng nữa, danh mục nói vậy.',
      [
        'Miếng dẻo, không giòn xốp như sấy thăng hoa. Ngọt xoài chín gặp mặn và cay của muối ớt. Danh mục ghi chua và ngọt vừa, vị muối ớt là phần khiến người ta ăn tiếp. Mộc Quả không gọi là “càng cay càng đã” nếu anh/chị ăn cay ít. Cay ở đây là lớp áo, không phải ớt bột rắc đầy tay. Nếm một lát trước khi quyết túi lớn.',
        `Túi trên trang này là ${w}. Dòng này có túi 100g, 200g và 500g. Bao bì có mẫu trắng đáy đỏ cam và trắng đáy cam, cùng một vị. Danh mục không ghi tỷ lệ muối, ớt hay đường. Shop không bịa công thức. Xoài là lát sấy dẻo rồi áo gia vị, bán nguyên túi Fresh & Healthy, Viza Food. Không có tên vườn trong mô tả.`,
        'Thành phần đầy đủ nằm trên bao bì. Trang shop chỉ nói xoài dẻo áo muối ớt, không liệt kê phụ gia nếu nhãn chưa được chép vào danh mục. Khi nhận túi, đọc dòng thành phần. Mộc Quả không mở túi để trộn thêm ớt. Không sang chiết sang hũ.',
        'Hạn dùng in trên bao bì, Mộc Quả luôn gửi lô mới. Danh mục không ghi số tháng. Túi muối ớt cũng hàn kín. Mở ra ăn ngay, lớp muối còn ráo, muộn nhất trong ba ngày. Túi chưa mở để nơi khô mát, tránh nắng. Túi nhỏ vừa một lần; túi lớn thì rủ thêm người ăn cùng.',
        `Hợp nhâm nhi với bạn, hơn là ăn một mình thật nhanh. ${toneLine(tone, {
          tet: 'Tết, túi muối ớt để cạnh xoài nguyên vị cho khách chọn. Ai ăn cay thì lấy túi này.',
          anvat: 'Để bàn, một lát giữa chừng. Vị mặn cay khiến dễ lấy thêm, nên túi nhỏ tiện hơn túi thật to nếu ăn một mình.',
          qua: 'Là quà vui, không phải quà trang trọng nhất. Hộp quà hỗn hợp thì một túi muối ớt làm chỗ nhấn.',
        })}`,
        'Dành cho người đã thích xoài muối ớt, hoặc muốn thử khác xoài dẻo thuần. Một túi là đủ để biết độ cay. Rồi hẵng ghép combo. Anh/chị muốn nếm thử, cứ thêm một túi vào giỏ — Mộc Quả gói cẩn thận gửi tận tay. Cần hỏi thêm vị hay cách biếu, nhắn Zalo cho Mộc Quả nhé.',
      ],
      [
        { q: 'Cay nhiều không?', a: 'Danh mục ghi mặn mặn cay cay, lớp áo muối ớt. Shop không có thang độ cay. Nên thử túi nhỏ trước.' },
        { q: 'Khác xoài dẻo thường chỗ nào?', a: 'Cùng cách sấy dẻo, thêm vị muối ớt. Xoài nguyên vị không có lớp mặn cay này.' },
      ],
    );
  },
  'mit-say-gion'(facts, tone) {
    const w = weight(facts, 'túi');
    return doc(
      'Mít sấy Thái giòn Fresh & Healthy, múi vàng giòn rụm, thơm mít chín. Mộc Quả gửi túi đang bán.',
      'Mít sấy Thái chín, tách múi, sấy giòn. Dòng Fresh & Healthy ghi Jackfruit Chips. Giòn rụm, không phải mít sấy dẻo và không phải sấy thăng hoa.',
      [
        'Múi vàng, khô, cắn kêu nhẹ, thơm mùi mít chín. Vị ngọt mít, không chua như xoài hay măng cụt. Danh mục gọi giòn rụm, thơm mùi mít chín, hợp ăn vặt. Mộc Quả không nói “giòn như khoai tây chiên”. Đây là múi mít sấy, xốp vừa, thơm trước khi ngọt. Ăn vài múi là đủ để hình dung cả túi.',
        `Túi trên trang này là ${w}. Dòng có túi 300g và 500g. Danh mục ghi mẫu bao bì vàng cũ đã hết, hiện giao túi mít sấy Thái Fresh & Healthy mới, đóng gói 300g khi là cỡ đó. Shop không hẹn trả lại túi vàng cũ. Tên món là mít sấy Thái, không gọi tên giống khác. Mộc Quả không ghi vườn. Nhãn dòng là Fresh & Healthy của Viza Food, chữ Jackfruit Chips trên túi.`,
        'Danh mục không chép dòng thành phần hay chứng nhận của túi mít này. Mộc Quả không điền “không đường” hay “không dầu” nếu bao bì trang này chưa ghi. Anh/chị xem thành phần trên túi khi nhận. Shop bán nguyên túi, không rang lại, không rắc thêm đường tại cửa hàng.',
        'Hạn dùng in trên bao bì, Mộc Quả luôn gửi lô mới. Không có số tháng trong danh mục. Túi mít sấy Thái hàn kín. Mở rồi ăn ngay, muộn nhất trong ba ngày, kẻo múi hết giòn. Túi chưa mở để khô mát, tránh nắng. Túi 300g vừa cả nhà một lần; ăn một mình thì chia phần, đừng để túi mở qua đêm.',
        `Một nắm nhỏ là món nhấm. Cả túi để nhà ăn dần. ${toneLine(tone, {
          tet: 'Tết, mít giòn để đĩa cho trẻ và người lớn cùng gắp. Thơm mít, không cần trái tươi nặng mâm.',
          anvat: 'Ngăn kéo bàn, một nhúm buổi chiều. Giòn nên ăn được lúc đang làm việc, không dính tay như mít tươi.',
          qua: 'Túi mới, nhãn rõ, bỏ vào giỏ quà cùng một túi dẻo là đủ hai cách ăn.',
        })}`,
        'Hợp nhà có trẻ, người thích mít mà ngại mủ mít tươi, và ai muốn món giòn chứ không dẻo. Nên thử một túi trước khi ghép với xoài. Anh/chị muốn nếm thử, cứ thêm một túi vào giỏ — Mộc Quả gói cẩn thận gửi tận tay. Cần hỏi thêm vị hay cách biếu, nhắn Zalo cho Mộc Quả nhé.',
      ],
      [
        { q: 'Còn túi vàng cũ không?', a: 'Danh mục ghi mẫu bao bì vàng đã hết. Shop đang giao túi Fresh & Healthy mới.' },
        { q: 'Sấy giòn khác sấy thăng hoa thế nào?', a: 'Túi này là mít sấy giòn, múi vàng giòn rụm. Sấy thăng hoa là cách làm của sầu riêng hay măng cụt, miếng xốp tan kiểu khác.' },
      ],
    );
  },
  'mang-cut-say-thang-hoa-goodgood'(facts, tone) {
    const w = weight(facts, '100g');
    return doc(
      'Măng cụt sấy thăng hoa GoodGood, múi trắng giòn xốp, chua ngọt thanh. Túi ghi 100% Natural, không phụ gia.',
      'Măng cụt sấy thăng hoa, múi trắng còn dáng, giòn xốp rồi tan. Túi GoodGood vàng đỏ. Nhãn ghi 100% Natural, No Additives.',
      [
        'Giòn xốp, nhẹ, ngọt dịu xen chua thanh đúng kiểu măng cụt. Ăn không ngấy, hợp nhâm nhi với trà. Danh mục tả múi trắng, tan nhẹ, không dính tay như múi tươi vừa bóc. Mộc Quả không ví với kẹo. Vị chua có thật, người chỉ thích ngọt gắt thì nếm một múi trước. Một túi nhỏ là đủ để cả nhà thử mỗi người vài múi.',
        `Túi trên trang này là ${w}, dòng GoodGood của Viza Food. Túi in Măng Cụt Sấy Thăng Hoa, Mango Steen Dried. Quả được làm đông rồi rút nước ở nhiệt độ thấp, nên múi không bị chín nhiệt, giữ màu trắng và hương. Xuất xứ trên nhãn: Sản phẩm của Việt Nam, Product of Vietnam. Shop giao nguyên túi, không sang chiết múi trắng ra hộp khác.`,
        'Dấu trên nhãn, danh mục đã chép: 100% Natural, No Additives, Cholesterol Free, 100% Fresh Fruit, Halal. Mộc Quả không thêm chứng nhận nào ngoài các dòng đó. Không có bảng calo trên trang này, nên shop không nêu số kcal. Thành phần anh/chị đối chiếu trên túi. Shop không trộn múi khác loài vào.',
        'Hạn dùng in trên bao bì, Mộc Quả luôn gửi lô mới. Ô ngày trên túi ghi xem trên bao bì, không có số tháng. Túi GoodGood hàn kín. Múi thăng hoa hút ẩm rất nhanh, nên mở ra ăn ngay, muộn nhất trong ba ngày. Túi chưa mở để nơi khô mát, tránh nắng. Túi 100g vừa một lần trà, hoặc chia vài người cùng nếm.',
        `Túi ${w} vừa trà chiều hoặc chia vài người. ${toneLine(tone, {
          tet: 'Tết, múi trắng trên đĩa trà trông sạch. Khách lạ món này thì một túi là đủ kể.',
          anvat: 'Dân văn phòng để ngăn bàn. Một nhúm chua ngọt, không cần thêm đường.',
          qua: 'Túi vàng đỏ, nhãn rõ, bỏ vào hộp quà là món lạ hơn xoài. Người nhận ăn được ngay.',
        })}`,
        'Hợp người thích chua ngọt thanh, ngại bóc măng cụt tươi vì mùa ngắn và vỏ lem tay. Nên nếm một túi trước khi ghép combo với sầu riêng hay xoài. Anh/chị muốn nếm thử, cứ thêm một túi vào giỏ — Mộc Quả gói cẩn thận gửi tận tay. Cần hỏi thêm vị hay cách biếu, nhắn Zalo cho Mộc Quả nhé.',
      ],
      [
        { q: 'Múi còn trắng không?', a: 'Danh mục ghi múi trắng, sấy thăng hoa nên giữ màu. Anh/chị xem túi khi nhận, shop không nhuộm.' },
        { q: 'Nhãn ghi gì về phụ gia?', a: 'Nhãn ghi 100% Natural và No Additives, cùng Cholesterol Free, 100% Fresh Fruit, Halal. Shop không thêm dấu khác.' },
      ],
    );
  },
  'thom-say-deo'(facts, tone) {
    const w = weight(facts, '80g');
    const brand = String(facts?.brand || 'GoodGood').trim();
    return doc(
      'Thơm sấy dẻo, khoanh chua ngọt thanh, gói nhỏ dễ bỏ túi. Mộc Quả gửi nguyên gói.',
      'Thơm chín cắt khoanh, sấy dẻo, chua ngọt thanh. Gói nhỏ, làm quà vặt hơn là túi lớn ăn cả tuần.',
      [
        'Khoanh thơm dẻo, không giòn rụm và không xốp tan như sấy thăng hoa. Vị chua ngọt thanh, mát, thơm mùi dứa chín chứ không phải kẹo. Danh mục ghi đúng từng đó. Mộc Quả không tả “chua như dứa Tây” hay đo độ đường. Ăn một khoanh là biết. Ngọt dịu, chua rõ hơn xoài dẻo thường, không có muối ớt.',
        `Gói trên trang này là ${w}. Nhãn trong danh mục gắn dòng ${brand}, nhà Viza Food. Shop không thấy bài mô tả dài về nhà máy hay vùng trồng thơm. Không bịa Đà Lạt hay miền Tây. Gói nhỏ, tiện bỏ túi, hợp quà nhỏ. Ảnh và tên trang gọi thơm, tức dứa. Mộc Quả bán nguyên gói, không xắt lại.`,
        'Danh mục không chép thành phần, không ghi tỷ lệ thơm và đường, không ghi chứng nhận. Mộc Quả không điền giúp. Anh/chị đọc bao bì khi nhận. Nếu bao bì chỉ có tên món và khối lượng, shop cũng chỉ nói đến vậy. Không có calo trên trang. Gói nhỏ nên shop không kể chuyện nhà máy. Thiếu dòng nào thì thiếu, không lấy chữ từ túi xoài để dán sang thơm.',
        'Hạn dùng in trên bao bì, Mộc Quả luôn gửi lô mới. Không có số tháng trong danh mục gói này. Gói thơm hàn kín. Mở rồi ăn ngay, muộn nhất trong ba ngày, khoanh để lâu sẽ khô cứng. Gói chưa mở để khô mát, tránh nắng. Gói 80g vốn vừa một lần, khỏi phải để dành.',
        `Một gói là quà bỏ túi, không phải phần ăn cả nhà. ${toneLine(tone, {
          tet: 'Tết, vài gói thơm kẹp trong giỏ quà cho có vị chua thanh bên cạnh món béo.',
          anvat: 'Bỏ balo đi học, đi làm. Một khoanh giữa giờ, vị thanh, không cần thìa.',
          qua: 'Quà nhỏ, dễ thương, không cần hộp lớn. Đưa tay là có món ăn được.',
        })}`,
        'Hợp người muốn thử thơm sấy dẻo mà chưa cần túi to, và ai thích chua ngọt thanh hơn béo. Một gói là đủ biết. Anh/chị muốn nếm thử, cứ thêm một túi vào giỏ — Mộc Quả gói cẩn thận gửi tận tay. Cần hỏi thêm vị hay cách biếu, nhắn Zalo cho Mộc Quả nhé.',
      ],
      [
        { q: 'Thơm hay dứa?', a: 'Cùng một trái. Trang gọi thơm (dứa) sấy dẻo.' },
        { q: 'Có bảng thành phần không?', a: 'Danh mục gói này không chép thành phần. Anh/chị xem trên bao bì. Shop không bịa tỷ lệ.' },
      ],
    );
  },
  'vz-mix-cb-ch-mit'(facts, tone) {
    const w = weight(facts, '105g + 300g');
    return doc(
      'Combo sầu riêng thăng hoa Cheers+ và mít sấy Thái giòn. Hai túi, hai cách ăn. Mộc Quả gửi nguyên túi.',
      'Một phần gồm túi sầu riêng sấy thăng hoa Cheers+ và túi mít sấy Thái giòn Fresh & Healthy. Béo tan gặp giòn thơm. Không trộn chung một túi.',
      [
        'Hai túi, hai tính. Sầu riêng Cheers+ giòn xốp, béo ngọt, nhãn ghi 100% sầu riêng tươi, bên trong 3 gói nhỏ. Mít sấy Thái giòn rụm, vàng, thơm mít chín, không dẻo. Ăn sầu riêng trước thì mít sau như một nhịp nghỉ. Ai ngại mùi sầu riêng thì túi mít vẫn đứng riêng, không bị lây.',
        `Quy cách trên trang này là ${w}: một túi Cheers+ 105g và một túi mít sấy Thái Fresh & Healthy 300g. Mít giao túi mới, vì mẫu bao bì vàng cũ đã hết. Sầu riêng sấy thăng hoa. Mít sấy giòn. Đừng gọi mít là thăng hoa. Hai túi nằm riêng, không sang chiết chung.`,
        'Thành phần sầu riêng Cheers+ trên nhãn là 100% sầu riêng tươi. Túi mít, danh mục không chép dòng thành phần, nên trang combo cũng không bịa. Mỗi túi đọc bao bì của túi đó. Không có một nhãn “combo” thay cho hai nhãn gốc. Chứng nhận Halal và Natural Guaranteed 100% là chữ trên túi Cheers+, không tự động ghi sang túi mít.',
        'Hạn dùng in trên bao bì từng túi, Mộc Quả luôn gửi lô mới. Hai túi có thể khác ngày. Cả hai đều túi Viza Food hàn kín. Mở túi nào ăn ngay, muộn nhất trong ba ngày. Túi chưa mở để khô mát, tránh nắng. Gói nhỏ sầu riêng là phần một lần; túi mít thì chia nhà cùng ăn.',
        `Phần này là quà hai món, không phải một bữa ăn hết. ${toneLine(tone, {
          tet: 'Tết đưa cả hai túi. Khách chọn béo hoặc giòn, khỏi phải giải thích lâu.',
          anvat: 'Để nhà, hôm nay mít giòn, hôm khác một gói sầu riêng. Không cần mở cả hai cùng lúc.',
          qua: 'Hộp quà chỉ cần hai túi nguyên. Người nhận thấy nhãn Cheers+ và Fresh & Healthy.',
        })}`,
        'Hợp người muốn thử cả sầu riêng thăng hoa và mít sấy Thái mà chưa chắc túi nào hợp. Vẫn nên biết mình ăn được sầu riêng trước khi lấy cả phần. Muốn tách, shop có từng túi lẻ. Anh/chị muốn nếm thử, cứ thêm một phần vào giỏ — Mộc Quả gói cẩn thận gửi tận tay. Cần hỏi thêm vị hay cách biếu, nhắn Zalo cho Mộc Quả nhé.',
      ],
      [
        { q: 'Hai món có trộn một túi không?', a: 'Không. Combo là hai túi nguyên: Cheers+ 105g và mít sấy Thái giòn 300g.' },
        { q: 'Mít có phải sấy thăng hoa không?', a: 'Không. Mít là sấy giòn. Sầu riêng Cheers+ mới là sấy thăng hoa.' },
      ],
    );
  },
  'vz-mix-cb-xmi'(facts, tone) {
    const w = weight(facts, '300g + 200g');
    return doc(
      'Combo mít sấy Thái giòn và xoài sấy dẻo Fresh & Healthy. Giòn gặp dẻo, hai túi riêng. Mộc Quả gửi nguyên túi.',
      'Một túi mít sấy Thái giòn và một túi xoài sấy dẻo. Cùng dòng Fresh & Healthy, hai cách làm khác nhau. Không phải một vị trộn.',
      [
        'Mít sấy Thái giòn rụm, vàng, thơm mít chín, cắn có tiếng nhẹ. Xoài dẻo mềm, chua ngọt, không muối ớt. Giòn một túi, dẻo túi kia. Đổi thứ tự cũng được, miệng vẫn nhận ra từng món. Không có me, không có cóc, không có một bao trộn.',
        `Quy cách trang này là ${w}: một túi mít sấy Thái Fresh & Healthy 300g và một túi xoài sấy dẻo Fresh & Healthy 200g, ảnh danh mục là túi vàng. Mít giao túi mới, mẫu vàng cũ đã hết. Mít sấy giòn. Xoài sấy dẻo, không phải thăng hoa. Cả hai nguyên túi Viza Food.`,
        'Danh mục không chép thành phần chi tiết của túi mít, cũng không ghi tỷ lệ xoài và đường của túi dẻo Fresh & Healthy này. Tỷ lệ 95% xoài là nhãn Cheers+, không dùng cho combo. Anh/chị đọc từng túi. Shop không in một bảng thành phần gộp. Không có calo trên trang.',
        'Hạn dùng in trên bao bì từng túi, Mộc Quả luôn gửi lô mới. Ngày trên mít và trên xoài có thể khác nhau. Hai túi hàn kín. Mở rồi ăn ngay, muộn nhất trong ba ngày: mít hết giòn, xoài dai nếu để lâu. Túi chưa mở để khô mát, tránh nắng. Gửi đi, hai túi xếp nằm, không ép mít vỡ.',
        `Nhà ăn mít hôm nay, xoài hôm sau. ${toneLine(tone, {
          tet: 'Đĩa Tết có cả miếng giòn và lát dẻo, khách tự gắp, khỏi một món duy nhất.',
          anvat: 'Để bàn, đổi vị giữa giờ. Giòn một lúc, dẻo một lúc, đỡ ngán.',
          qua: 'Hai túi một dòng, dễ giải thích khi biếu. Người nhận không phải hỏi “trong này là gì”.',
        })}`,
        'Hợp người muốn mít sấy Thái và xoài dẻo nguyên vị, chưa cần muối ớt hay sầu riêng. Nếu chỉ thích một món, lấy túi lẻ rẻ hơn phần đôi. Anh/chị muốn nếm thử, cứ thêm một phần vào giỏ — Mộc Quả gói cẩn thận gửi tận tay. Cần hỏi thêm vị hay cách biếu, nhắn Zalo cho Mộc Quả nhé.',
      ],
      [
        { q: 'Xoài trong combo là muối ớt không?', a: 'Không. Đây là xoài sấy dẻo Fresh & Healthy nguyên vị, đi với mít sấy Thái giòn.' },
        { q: 'Vì sao không gộp một túi?', a: 'Hai cách sấy khác nhau. Để riêng thì mít còn giòn, xoài còn dẻo, nhãn từng túi vẫn đọc được.' },
      ],
    );
  },
  'vz-mix-cb-ymmc'(facts, tone) {
    const w = weight(facts, '105g + 100g');
    return doc(
      'Combo sầu riêng thăng hoa Yummy và măng cụt thăng hoa GoodGood. Hai túi xốp, hai vị. Mộc Quả gửi nguyên túi.',
      'Cả hai đều sấy thăng hoa, nhưng không cùng vị. Yummy là sầu riêng béo. GoodGood là măng cụt chua ngọt. Hai túi riêng.',
      [
        'Sầu riêng Yummy giòn xốp, béo ngọt, vàng, mùi dịu hơn trái tươi. Măng cụt GoodGood trắng, xốp, chua ngọt thanh, không béo. Béo một túi, thanh túi kia. Ăn xen thì đỡ ngấy, nhưng không phải một mùi chung. Ai không ăn sầu riêng thì măng cụt vẫn nguyên túi của nó.',
        `Quy cách trang này là ${w}: một túi Yummy 105g sầu riêng sấy thăng hoa và một túi măng cụt GoodGood 100g. Nhãn măng cụt ghi 100% Natural, No Additives, và Product of Vietnam. Túi Yummy không có dòng thành phần trong danh mục, nên không bịa 100%. Cả hai sấy thăng hoa, hai túi nhà sản xuất, không trộn múi vàng với múi trắng.`,
        'Măng cụt có dấu nhãn đã ghi trong danh mục: 100% Natural, No Additives, Cholesterol Free, 100% Fresh Fruit, Halal. Những dấu đó không được chép đè lên túi Yummy. Yummy chưa có dòng thành phần trong danh mục. Đọc từng túi. Không có số calo cho cả combo. Mộc Quả không tạo một “bảng dinh dưỡng hỗn hợp”.',
        'Hạn dùng in trên bao bì từng túi, Mộc Quả luôn gửi lô mới. Hai lô có thể khác ngày. Túi Yummy và túi GoodGood đều hàn kín. Mở túi nào ăn ngay, muộn nhất trong ba ngày, múi thăng hoa sợ ẩm. Túi chưa mở để khô mát, tránh nắng. Mỗi túi vừa một lần trà.',
        `Hai túi nhỏ, đủ vài lần trà. ${toneLine(tone, {
          tet: 'Tết mở măng cụt trước cho dễ ăn, sầu riêng để khi khách đã ngồi lâu.',
          anvat: 'Một túi trong ngăn bàn, một túi ở nhà. Đổi vị béo và chua ngọt giữa tuần.',
          qua: 'Hai nhãn Yummy và GoodGood, người nhận thấy hai món thăng hoa chứ không phải một gói mix.',
        })}`,
        'Hợp người muốn thử sầu riêng thăng hoa lẫn măng cụt mà chưa muốn túi lẻ thật nhiều. Nếu chỉ một người ăn được sầu riêng, hãy xem túi lẻ trước. Anh/chị muốn nếm thử, cứ thêm một phần vào giỏ — Mộc Quả gói cẩn thận gửi tận tay. Cần hỏi thêm vị hay cách biếu, nhắn Zalo cho Mộc Quả nhé.',
      ],
      [
        { q: 'Yummy có ghi 100% sầu riêng như Cheers+ không?', a: 'Không thấy dòng đó trong danh mục túi Yummy. 100% sầu riêng tươi là nhãn Cheers+. Túi Yummy shop không chép thành phần.' },
        { q: 'Hai túi có cùng hạn dùng không?', a: 'Mỗi túi in hạn trên bao bì của túi đó. Shop không hứa cùng một ngày.' },
      ],
    );
  },
  'vz-ym-mt'(facts, tone) {
    const w = weight(facts, '~100g');
    return doc(
      'Sầu riêng Monthong sấy thăng hoa Yummy, túi khoảng 100g. Giá tạm tính, Mộc Quả xác nhận khi chốt đơn.',
      'Danh mục gọi túi này là sầu riêng Monthong sấy thăng hoa, nhãn Yummy. Khối lượng ghi khoảng 100g. Giá trên trang là tạm tính.',
      [
        'Shop chưa có đoạn mô tả vị riêng cho Monthong trong danh mục: không ghi độ béo, không ghi mùi nhẹ hay nặng hơn trái tươi. Mộc Quả không lấy câu của túi Yummy đỏ để dán sang túi này. Chỉ chắc một điều danh mục đã ghi: đây là sầu riêng sấy thăng hoa, tức miếng khô xốp, không phải sấy dẻo. Anh/chị muốn biết miệng mình hợp không thì phải nếm. Trang không hứa “ngon hơn túi đỏ”.',
        `Túi trên trang này là ${w}, nhãn Yummy, dòng của Viza Food. Ảnh danh mục là túi Monthong, khác túi sầu riêng Yummy đỏ 105g. Combo đôi trong catalog ghép hai túi đó cạnh nhau, nhưng trang này chỉ bán túi Monthong. Shop không ghi vườn, không ghi mùa, không ghi Monthong trồng ở đâu. Tên Monthong là tên món trong danh mục, không phải giấy xuất xứ.`,
        'Danh mục không chép thành phần, không có dòng “100% sầu riêng”. Câu đó thuộc nhãn Cheers+, không thuộc túi Yummy này. Không có chứng nhận, không có calo. Anh/chị đọc bao bì khi nhận. Mộc Quả bán nguyên túi hàn kín, không sang chiết múi ra túi khác.',
        'Hạn dùng in trên bao bì, Mộc Quả luôn gửi lô mới. Không có số tháng. Túi Yummy hàn kín, mở ra không đậy lại được. Ăn ngay, muộn nhất trong ba ngày, vì sấy thăng hoa hút ẩm. Túi chưa mở để nơi khô mát, tránh nắng. Cỡ khoảng 100g vừa một lần ngồi hoặc chia hai người, khỏi để phần dở.',
        `Vì giá ghi là tạm tính, Mộc Quả xác nhận số tiền khi chốt đơn, không chốt giúp trên bài viết. ${toneLine(tone, {
          tet: 'Tết nếu muốn túi Monthong trong mâm trà, nhắn trước để shop xác nhận giá và còn hàng.',
          anvat: 'Muốn ăn vặt một lần, cỡ này gọn hơn túi lớn. Vẫn nên hỏi giá trước khi chuyển khoản.',
          qua: 'Biếu thì để túi nguyên, nhãn Yummy. Kèm một lời nhắn, và nhớ giá phải được shop xác nhận.',
        })}`,
        'Hợp người đang tìm đúng túi Monthong Yummy, không phải túi đỏ 105g và không phải Cheers+. Nên hỏi shop một câu trước khi lấy combo đôi. Anh/chị muốn nếm thử, cứ thêm một túi vào giỏ — Mộc Quả gói cẩn thận gửi tận tay. Cần hỏi thêm vị hay cách biếu, nhắn Zalo cho Mộc Quả nhé.',
      ],
      [
        { q: 'Giá Monthong đã chốt chưa?', a: 'Danh mục ghi giá tạm tính. Mộc Quả xác nhận khi chốt đơn, không ghi số cố định trong bài.' },
        { q: 'Có phải túi Yummy đỏ 105g không?', a: 'Không. Túi đỏ 105g là món khác. Trang này là Monthong, khoảng 100g.' },
      ],
    );
  },
  'xoai-chin-cay'(facts, tone) {
    const w = weight(facts, 'túi');
    return doc(
      'Xoài sấy dẻo Cheers+, xoài chín cây, nhãn ghi 95% xoài và 5% đường. Mộc Quả gửi nguyên túi.',
      'Cheers+ là xoài chín cây sấy dẻo của Viza Food. Lát vàng cam, dẻo, ngọt sâu. Nhãn ghi chọn từ xoài chín tự nhiên.',
      [
        'Ngọt đậm mà không gắt, cuối lát có chua nhẹ cho đỡ ngấy. Lát dày vừa, dẻo từ ngoài vào trong, không khô cứng mặt. Danh mục tả mùi thơm khi xé túi, khác xoài hái xanh rồi ép chín. Mộc Quả không thêm lời “ngọt nhất”. Vị ngọt phần lớn là của quả, vì đường thêm trên nhãn chỉ 5%. Đây là sấy dẻo, không phải xoài thăng hoa giòn xốp.',
        `Túi đang bán trên trang này là ${w}. Dòng có túi tròn 200g in cô gái áo dài, chữ Natural-ripened mango, và túi đứng 250g hoặc 300g, nhãn đỏ hoặc xanh lá, cùng một loại xoài, cùng giá theo khối lượng. Danh mục còn nhận đóng 300–350g theo yêu cầu, nhắn Zalo. Đóng gói tại Công ty Cổ phần X-Star, Phú Hữu, TP. Thủ Đức, cho Công ty Cổ phần Viza Food. Xuất xứ in Made in Vietnam. Số công bố trên nhãn: 01/X-STAR/2024. Shop không bịa vườn ngoài những dòng đó.`,
        'Thành phần in sau túi, danh mục đã chép: 95% xoài, 5% đường. Năng lượng in trên nhãn 323 kcal trên 100g. Mộc Quả chỉ nhắc số đó vì nó có trên bao bì, không phải lời khuyên ăn kiêng. Tên túi: Dried Mango, Xoài sấy dẻo. Không sang chiết. Muốn chắc, đọc chính túi khi nhận.',
        'Hạn dùng in trên bao bì, Mộc Quả luôn gửi lô mới. Nhãn dặn túi chưa mở để nơi khô ráo, thoáng mát, tránh nắng. Túi Cheers+ hàn kín, không đậy lại được. Mở ra ăn ngay, muộn nhất trong ba ngày. Nhãn còn nói màu xoài có thể đổi theo thời gian và chỗ để: đó là xoài không phẩm màu, không phải túi hỏng. Ăn một mình chọn túi 200g; nhà đông thì 300g, ăn một lần cho hết.',
        `Nhãn gợi ý ăn liền, hoặc làm kem, bánh trái cây, sữa chua, cắt nhỏ trộn granola. ${toneLine(tone, {
          tet: 'Tết, túi trắng nhãn đỏ hoặc xanh, cành xoài in trên túi, để mâm trà được. Nhãn có tiếng Anh nếu biếu khách nước ngoài.',
          anvat: 'Một lát giữa giờ là đủ ngọt. Túi nhỏ khỏi phải ăn dở.',
          qua: 'Túi tròn áo dài nhìn là quà. Túi đứng thì gọn trong hộp. Cả hai đều ăn được ngay.',
        })}`,
        'Hợp người muốn xoài dẻo ngọt đậm, đọc được thành phần hai món trên nhãn. Khác túi Fresh & Healthy, nơi danh mục không ghi tỷ lệ 95%. Nên nếm một túi trước khi lấy combo ba túi. Anh/chị muốn nếm thử, cứ thêm một túi vào giỏ — Mộc Quả gói cẩn thận gửi tận tay. Cần hỏi thêm vị hay cách biếu, nhắn Zalo cho Mộc Quả nhé.',
      ],
      [
        { q: '95% xoài là của mọi túi xoài không?', a: 'Không. Đó là thành phần in trên Cheers+. Túi Fresh & Healthy trong danh mục không ghi tỷ lệ này.' },
        { q: 'Túi đỏ và túi xanh có khác xoài không?', a: 'Danh mục ghi cùng khối lượng thì cùng giá, cùng một loại xoài chín cây. Khác màu nhãn.' },
      ],
    );
  },
  'xoai-say-thang-hoa'(facts, tone) {
    const w = weight(facts, '100g');
    return doc(
      'Xoài sấy thăng hoa Cheers+, miếng giòn xốp, giữ màu và hương gần xoài tươi. Mộc Quả gửi nguyên túi.',
      'Xoài này sấy thăng hoa, không phải xoài dẻo Cheers+. Miếng giòn xốp, tan nhẹ, màu và hương gần trái tươi. Dòng Cheers+ của Viza Food.',
      [
        'Cắn giòn xốp rồi tan, không dai như lát sấy dẻo. Danh mục ghi giữ màu, hình và hương tự nhiên, cảm giác giòn tan lạ miệng. Mộc Quả không chép vị ngọt đậm hay tỷ lệ đường của túi xoài chín cây sang đây. Hai món cùng nhãn Cheers+ nhưng hai cách sấy. Ai thích dẻo thì chọn túi chín cây. Ai thích xốp thì túi này.',
        `Túi trên trang này là ${w}. Mã trong danh mục là dòng Cheers+. Ảnh có túi in cô gái áo dài và nón lá, chữ Freeze Dried Mango. Danh mục nói nước được rút ở nhiệt độ rất thấp nên miếng không bị chín nhiệt. Shop không ghi nhà máy riêng cho túi thăng hoa này, không lấy địa chỉ X-Star của túi dẻo nếu bao bì trang này không chép. Không bịa vườn. Bán nguyên túi.`,
        'Danh mục không chép thành phần, không có 95% xoài, không có 323 kcal. Những số đó thuộc nhãn xoài dẻo Cheers+. Túi thăng hoa này trang shop không thấy bảng đó, nên không điền. Anh/chị đọc bao bì khi nhận. Không có chứng nhận được chép vào danh mục của món này.',
        'Hạn dùng in trên bao bì, Mộc Quả luôn gửi lô mới. Không có số tháng. Túi Cheers+ hàn kín, không đậy lại được. Sấy thăng hoa hút ẩm rất nhanh: mở ra ăn ngay, muộn nhất trong ba ngày. Túi chưa mở để nơi khô mát, tránh nắng. Túi khoảng 100g vừa một lần trà, hoặc chia vài người mỗi người vài miếng.',
        `Hợp để ăn không, không cần chế biến. ${toneLine(tone, {
          tet: 'Tết, miếng xốp để đĩa cho khách lạ tay với xoài dẻo. Nhẹ, không dính.',
          anvat: 'Ngăn bàn, một nhúm giữa giờ. Xốp nên ăn chậm, không cần nhiều.',
          qua: 'Túi nhỏ, nhãn Cheers+, bỏ vào hộp quà cạnh một túi dẻo là hai kiểu xoài.',
        })}`,
        'Hợp người muốn xoài giòn xốp, không muốn lát dẻo ngọt đậm. Nên nếm túi này trước khi ghép quà nhiều vị. Anh/chị muốn nếm thử, cứ thêm một túi vào giỏ — Mộc Quả gói cẩn thận gửi tận tay. Cần hỏi thêm vị hay cách biếu, nhắn Zalo cho Mộc Quả nhé.',
      ],
      [
        { q: 'Có phải xoài chín cây 95% không?', a: 'Không. 95% xoài và 5% đường là túi sấy dẻo Cheers+. Túi này là sấy thăng hoa, danh mục không ghi tỷ lệ đó.' },
        { q: 'Giòn xốp hay dẻo?', a: 'Giòn xốp, tan nhẹ. Xoài dẻo Cheers+ là món khác.' },
      ],
    );
  },
  'sau-rieng-say-goodgood'(facts, tone) {
    const w = weight(facts, '100g');
    return doc(
      'Sầu riêng sấy giòn GoodGood, túi 100g béo thơm, ít mùi hơn trái tươi. Mộc Quả gửi nguyên túi.',
      'Sầu riêng sấy giòn GoodGood, túi 100g của Viza Food. Múi vàng, giòn rụm, béo thơm, mùi dịu hơn trái tươi.',
      [
        'Múi sầu riêng vàng ươm, sấy khô giòn rụm, cắn vào béo và thơm dịu. Mùi nhẹ hơn hẳn trái tươi, nên ăn ở văn phòng hay phòng máy lạnh cũng không phải lo ám mùi. Đây là sấy giòn, không phải sấy thăng hoa xốp tan. Một miếng là biết có hợp miệng hay không. Không cần bổ trái, không cần thìa.',
        `Túi trên trang này là ${w}. Sầu riêng chín được tách múi rồi sấy giòn, giữ màu vàng của cơm sầu. Dòng GoodGood của Viza Food, bán nguyên túi, hàn kín. Túi nhỏ, bỏ vali được, mang đi chơi được. Giá trên trang lấy theo danh mục đang bán, không ghi cứng trong bài.`,
        'Mộc Quả bán nguyên túi từ Viza Food, không tẩm ướp thêm tại cửa hàng. Thành phần và hạn dùng in trên bao bì từng túi. Anh/chị đọc mặt túi khi nhận hàng. Shop không mượn dấu của túi khác để ghi vào trang này.',
        'Hạn dùng in trên bao bì. Mộc Quả luôn ưu tiên gửi lô hàng mới nhất. Túi chưa mở để nơi khô ráo, thoáng mát, tránh nắng. Túi hàn kín, mở rồi không có khóa kéo. Ăn ngay, muộn nhất trong ba ngày, để múi còn giòn. Phần chưa ăn hết thì dùng cho hết trong mấy ngày đó, đừng để lâu.',
        `Túi ${w} vừa một lần ngồi, hoặc chia vài người. ${toneLine(tone, {
          tet: 'Tết, để túi cạnh ấm trà. Khách lấy vài múi, không nặng mâm, không ngán.',
          anvat: 'Giờ nghỉ, một nhúm béo thơm. Ăn xong túi thì thôi, không phải cất phần dở.',
          qua: 'Túi nhỏ, nhãn rõ, đưa tay là thành món quà. Người nhận mở ra ăn được ngay.',
        })}`,
        'Hợp người thích sầu riêng giòn, béo thơm, mùi vừa phải, và muốn nếm trước khi lên dòng sấy thăng hoa. Đi chơi, bỏ vali, hay nhâm nhi với trà đều được. Anh/chị muốn nếm thử, cứ thêm một túi vào giỏ — Mộc Quả gói cẩn thận gửi tận tay. Cần hỏi thêm vị hay cách biếu, nhắn Zalo cho Mộc Quả nhé.',
      ],
      [
        { q: 'Sầu riêng sấy GoodGood là sấy giòn hay sấy thăng hoa?', a: 'Đây là dòng sấy khô giòn của Viza Food, giòn rụm và béo thơm. Khác với dòng sấy thăng hoa xốp tan.' },
        { q: 'Tôi xem thành phần và hạn sử dụng ở đâu?', a: 'Thành phần và hạn dùng in trên bao bì từng túi. Mộc Quả bán nguyên túi và ưu tiên gửi lô mới.' },
      ],
    );
  },
  'sau-rieng-say-kita'(facts, tone) {
    const w = weight(facts, '100g');
    return doc(
      'Sầu riêng sấy giòn KITA, túi 100g béo thơm, để ăn thử hoặc chia nhau. Mộc Quả gửi nguyên bao bì.',
      'Dòng KITA của Viza Food. Sầu riêng chín tách múi, sấy giòn, vị béo ngọt tự nhiên. Không phải túi thăng hoa.',
      [
        'Béo, thơm, giòn. Danh mục không tả mùi nhẹ hơn trái tươi cho riêng KITA, nên Mộc Quả không chép câu đó từ túi GoodGood sang. Chỉ nói điều có trong trang KITA: sấy giòn, béo ngọt tự nhiên. Ăn một múi là biết có hợp không. Không có vị chua trong mô tả.',
        `Túi này là ${w}, nguyên bao bì gốc, nhãn KITA. Danh mục gọi mức giá là dễ chịu để ăn thử hay chia nhau. Shop không ghi số tiền trong bài, giá lấy ở giỏ. Không có tên vườn. Không có bài so sánh KITA với GoodGood ngoài việc là hai dòng khác nhau, cùng nhà Viza Food.`,
        'Không thấy dòng thành phần, không thấy dấu Halal hay 100% Natural trên mô tả KITA. Mộc Quả không mượn nhãn túi khác. Khi nhận, đọc mặt túi. Shop không rang lại, không thêm đường tại quầy.',
        'Hạn dùng in trên bao bì, Mộc Quả luôn gửi lô mới. Không có số tháng. Túi KITA hàn kín. Mở ra ăn ngay, muộn nhất trong ba ngày. Túi chưa mở để khô mát, tránh nắng. Vì danh mục gợi ý chia nhau, túi 100g hợp bóc một lần cho vài người, khỏi để phần mở.',
        `Ăn thử là đúng ý túi này. ${toneLine(tone, {
          tet: 'Tết muốn có sầu riêng mà chưa chắc khách mê, một túi KITA để thử là đủ, không cần túi lớn.',
          anvat: 'Chia đồng nghiệp một nhúm. Ai gật thì lần sau lấy túi khác.',
          qua: 'Quà nhỏ, không màu mè. Nhãn KITA, bao bì gốc, người nhận tự bóc.',
        })}`,
        'Hợp người lần đầu ăn sầu riêng sấy, hoặc muốn chia một túi nhỏ. KITA không có bài so sánh vị với GoodGood trong danh mục, nên shop không xếp hạng hai túi. Chưa cần Yummy thăng hoa hay Cheers+. Anh/chị muốn nếm thử, cứ thêm một túi vào giỏ — Mộc Quả gói cẩn thận gửi tận tay. Cần hỏi thêm vị hay cách biếu, nhắn Zalo cho Mộc Quả nhé.',
      ],
      [
        { q: 'KITA có phải sấy thăng hoa không?', a: 'Không. Danh mục ghi sấy giòn. Thăng hoa là các túi Yummy, Cheers+ và Fresh & Healthy.' },
        { q: 'Giá có ghi trong bài không?', a: 'Không. Bài không chốt số tiền. Giá đang bán nằm ở giỏ và danh mục.' },
      ],
    );
  },
  'sau-rieng-say-viza-food'(facts, tone) {
    const w = weight(facts, '100g');
    return doc(
      'Sầu riêng sấy giòn nhãn Viza Food, 100g. Bao bì cam vàng đã hết, shop đang giao túi GoodGood đỏ cùng loại.',
      'Món này là sầu riêng chín tách múi, sấy giòn, béo thơm. Nhãn cũ in Durian Dried. Lô bao bì đó đã hết.',
      [
        'Vị trong danh mục: béo, thơm, màu vàng cơm sầu, giòn, không nồng như trái tươi. Mộc Quả không thêm mùi “nhẹ hơn” nếu câu đó không nằm ở trang này. Trang này nói ăn thơm, béo ngọt. Cách sấy là giòn, không phải thăng hoa. Nếm một múi là đủ hiểu.',
        `Khối lượng ${w}. Túi cũ màu cam vàng, in “Sầu riêng sấy – Durian Dried · 100% Natural”, ảnh chụp trên kệ. Danh mục ghi mẫu bao bì đó đã hết. Hiện giao túi GoodGood đỏ cùng loại, cùng 100g. Shop không hẹn trả lại túi cam vàng. Giá cùng tầm túi GoodGood 100g, số tiền xem ở giỏ, không chép vào bài. Không có vườn trồng trong mô tả.`,
        'Dòng 100% Natural là chữ in trên túi Viza Food cũ, theo danh mục. Túi GoodGood đỏ đang giao là “cùng loại”, nhưng trang này không chép giúp bảng thành phần của túi đỏ. Anh/chị xem bao bì nhận được. Shop không sang chiết.',
        'Hạn dùng in trên bao bì túi đang gửi, Mộc Quả luôn gửi lô mới. Không có số tháng. Dù túi đỏ hay túi cũ, đều là túi Viza Food hàn kín. Mở ra ăn ngay, muộn nhất trong ba ngày. Túi chưa mở để khô mát, tránh nắng. 100g vừa một lần mang đi.',
        `Khi đặt, hãy biết mình sẽ nhận túi GoodGood đỏ, không phải ảnh cam vàng nếu lô cũ đã hết. ${toneLine(tone, {
          tet: 'Tết cần đúng màu túi cam vàng thì hỏi shop trước. Không còn thì đừng hẹn khách theo ảnh cũ.',
          anvat: 'Ăn vặt thì túi đỏ cùng loại vẫn là sầu riêng sấy giòn 100g. Ảnh chỉ để nhận ra món.',
          qua: 'Biếu thì nói rõ bao bì đang giao là GoodGood đỏ, tránh người nhận chờ túi cam.',
        })}`,
        'Hợp người muốn sầu riêng sấy giòn 100g nhãn Viza, và chấp nhận túi GoodGood đỏ đang bán. Anh/chị muốn nếm thử, cứ thêm một túi vào giỏ — Mộc Quả gói cẩn thận gửi tận tay. Cần hỏi thêm vị hay cách biếu, nhắn Zalo cho Mộc Quả nhé.',
      ],
      [
        { q: 'Còn túi cam vàng không?', a: 'Danh mục ghi mẫu đó đã hết. Shop đang giao túi GoodGood đỏ cùng loại, cùng 100g.' },
        { q: '100% Natural áp vào túi đỏ không?', a: 'Chữ đó in trên túi Viza Food cũ. Túi đỏ nhận được, anh/chị đọc nhãn trên chính túi đó.' },
      ],
    );
  },
  'sau-rieng-say-thang-hoa-fh'(facts, tone) {
    const w = weight(facts, '80g');
    return doc(
      'Sầu riêng sấy thăng hoa Fresh & Healthy, túi 80g giòn xốp béo ngọt. Nhãn ghi 100% Natural. Mộc Quả gửi nguyên túi.',
      'Túi trắng xanh lá, chữ Freeze-Dried Durian. Múi khô, không dính tay, giòn xốp rồi tan vị béo. Cỡ nhỏ để thử.',
      [
        'Giòn xốp, béo, ngọt tự nhiên của sầu riêng chín. Danh mục nói ăn vài miếng là đã đậm, hợp trà không đường. Mùi còn nhưng nhẹ hơn trái tươi. Cầm không dính tay. Mộc Quả không biến thành “không mùi”. Vẫn là sầu riêng. Đây là sấy thăng hoa, khác túi giòn GoodGood và KITA.',
        `Túi này là ${w}. Tên in: Sầu Riêng Sấy Thăng Hoa · Freeze-Dried Durian. Nhãn Fresh & Healthy, Viza Food. Dấu đã chép: 100% Natural, Natural Guaranteed 100%, No Cholesterol, Fresh Fruit. Có lỗ treo. Danh mục không ghi nhà máy. Không bịa địa chỉ. Túi nhỏ, hợp thử trước túi 105g.`,
        'Thành phần chi tiết không được liệt kê ngoài các dấu trên nhãn. Không có dòng “100% sầu riêng tươi” như Cheers+. Mộc Quả không điền thêm. Không có calo. Đọc túi khi nhận. Shop bán nguyên túi, không sang chiết.',
        'Hạn dùng in trên bao bì, Mộc Quả luôn gửi lô mới. Ô ngày ghi xem trên bao bì. Túi hàn kín, không đậy lại được. Sấy thăng hoa hút ẩm rất nhanh: mở ra ăn ngay, muộn nhất trong ba ngày. Túi chưa mở để khô mát, tránh nắng. 80g vừa một người vài lần, hoặc một lần chia nhẹ.',
        `Danh mục gợi ý mang đi đường. ${toneLine(tone, {
          tet: 'Tết, túi nhỏ này để khách lạ sầu riêng nếm vài múi, không cần mở túi lớn.',
          anvat: 'Bỏ balo. Trà không đường và vài múi là đủ một buổi.',
          qua: 'Túi trắng xanh, nhãn rõ, là quà thử vị. Người nhận ăn hết cũng không ngợp.',
        })}`,
        'Hợp người ngại mùi trái tươi, muốn thử thăng hoa cỡ 80g trước combo với xoài và măng cụt. Túi trắng xanh có lỗ treo, danh mục không ghi thêm phụ kiện. Anh/chị muốn nếm thử, cứ thêm một túi vào giỏ — Mộc Quả gói cẩn thận gửi tận tay. Cần hỏi thêm vị hay cách biếu, nhắn Zalo cho Mộc Quả nhé.',
      ],
      [
        { q: 'Nhãn ghi những dấu nào?', a: '100% Natural, Natural Guaranteed 100%, No Cholesterol, Fresh Fruit. Shop không thêm dấu khác.' },
        { q: 'Khác Cheers+ chỗ nào?', a: 'Túi này 80g, Fresh & Healthy. Cheers+ là túi khác, thành phần nhãn ghi 100% sầu riêng tươi và có ba gói nhỏ. Trang này không có câu đó.' },
      ],
    );
  },
  'xoai-say-deo-goodgood'(facts, tone) {
    const w = weight(facts, 'túi');
    return doc(
      'Xoài sấy dẻo GoodGood, túi trắng đáy vàng, lát dẻo chua ngọt. Mộc Quả gửi nguyên túi.',
      'Xoài chín thái lát, sấy dẻo, giữ màu vàng tự nhiên. Dòng GoodGood của Viza Food, túi trắng đáy vàng, có 100g và 200g. Không phải túi Fresh & Healthy và không phải Cheers+ chín cây.',
      [
        'Lát dẻo, chua ngọt. Danh mục không tả thêm “ngọt đậm” hay “chua nhẹ cuối lát” như Cheers+. Mộc Quả giữ đúng hai chữ chua ngọt. Không giòn xốp. Ăn từng lát thì rõ hơn nhai một nắm. Không có muối ớt trên túi này.',
        `Túi đang bán là ${w}. Dòng GoodGood có túi trắng đáy vàng 100g và 200g. Shop không nói túi vàng GoodGood cùng giá mọi màu như bên Fresh & Healthy, vì câu đó không nằm ở trang GoodGood. Không ghi vườn. Bán nguyên túi, không trộn lát túi khác.`,
        'Không có tỷ lệ xoài và đường. 95% xoài và 5% đường là nhãn Cheers+. Túi GoodGood này danh mục không ghi tỷ lệ, không ghi calo, không ghi chứng nhận. Anh/chị đọc bao bì. Shop không thêm đường khi đóng hàng.',
        'Hạn dùng in trên bao bì, Mộc Quả luôn gửi lô mới. Không có số tháng. Túi GoodGood hàn kín. Mở ra ăn ngay, muộn nhất trong ba ngày, lát để lâu sẽ dai. Túi chưa mở để khô mát, tránh nắng. 100g vừa một lần; 200g thì chia nhà.',
        `Xoài dẻo thuần, dễ ăn với trà. ${toneLine(tone, {
          tet: 'Tết, túi trắng đáy vàng để đĩa, khách lấy lát, không cần trái tươi.',
          anvat: 'Ngăn bàn, một lát giữa giờ. Chua ngọt, không cay.',
          qua: 'Túi gọn, nhãn GoodGood. Biếu một túi nhỏ là đủ, không cần hộp.',
        })}`,
        'Hợp người muốn xoài dẻo GoodGood, chưa cần muối ớt và chưa cần vị chín cây của Cheers+. Túi trắng đáy vàng là điều danh mục mô tả, không có mẫu màu thứ hai trên trang này. Nên chọn đúng khối lượng mình ăn một lần. Anh/chị muốn nếm thử, cứ thêm một túi vào giỏ — Mộc Quả gói cẩn thận gửi tận tay. Cần hỏi thêm vị hay cách biếu, nhắn Zalo cho Mộc Quả nhé.',
      ],
      [
        { q: 'Có phải xoài 95% không?', a: 'Không. Tỷ lệ đó là Cheers+. GoodGood trang này không ghi tỷ lệ xoài và đường.' },
        { q: 'Có túi 300g GoodGood không?', a: 'Trang này chỉ ghi 100g và 200g, túi trắng đáy vàng. Cỡ khác thuộc món khác.' },
      ],
    );
  },
  'xoai-say-deo-muoi-ot-goodgood'(facts, tone) {
    const w = weight(facts, 'túi');
    return doc(
      'Xoài sấy dẻo muối ớt GoodGood, lát dẻo áo mặn cay. Mộc Quả gửi nguyên túi.',
      'Xoài chín sấy dẻo rồi mới gặp muối ớt. Dòng GoodGood của Viza Food. Có túi 200g, 300g và túi vuông nhỏ 80g. Trang này không gồm mã 100g đứng riêng.',
      [
        'Dẻo, không xốp. Ngọt xoài với mặn cay của muối ớt. Danh mục không đo độ cay. Mộc Quả không hứa “cay nhiều” hay “cay ít”. Lớp áo là phần khiến dễ ăn thêm. Nếm một lát trước khi lấy túi 300g. Không lẫn với xoài GoodGood nguyên vị.',
        `Túi trên trang này là ${w}. Ba cỡ trong cùng món: 80g túi vuông, 200g và 300g. Nhãn GoodGood, Viza Food. Không có tên vườn. Không có công thức muối và ớt. Shop không áo thêm gia vị khi giao. Bán nguyên túi.`,
        'Thành phần không được chép trên trang. Không có 95% xoài. Không có calo. Chứng nhận không thấy trong mô tả món này. Đọc bao bì lúc nhận. Đừng dùng bảng của túi me hay túi cóc để suy ra túi xoài.',
        'Hạn dùng in trên bao bì, Mộc Quả luôn gửi lô mới. Không có số tháng. Túi hàn kín. Muối dễ hút ẩm, nên mở ra ăn ngay, muộn nhất trong ba ngày. Túi chưa mở để khô mát, tránh nắng. Túi vuông 80g là một lần ngồi. Túi 300g nên có người ăn cùng.',
        `Vị này hợp nhâm nhi, không hợp ăn thật nhanh một mình cả túi lớn. ${toneLine(tone, {
          tet: 'Tết để cạnh xoài không muối, khách tự chọn cay hay không.',
          anvat: 'Một lát giữa giờ là đủ mặn. Túi nhỏ đỡ ăn quá tay.',
          qua: 'Là quà vui. Nói trước có muối ớt, kẻo người nhận tưởng xoài thuần.',
        })}`,
        'Hợp người đã thích xoài muối ớt GoodGood. Túi vuông 80g nhìn khác túi đứng, nhưng trang không ghi khác vị. Túi 100g là một mã danh mục khác, không nằm trong ba cỡ của trang này. Anh/chị muốn nếm thử, cứ thêm một túi vào giỏ — Mộc Quả gói cẩn thận gửi tận tay. Cần hỏi thêm vị hay cách biếu, nhắn Zalo cho Mộc Quả nhé.',
      ],
      [
        { q: '80g, 200g, 300g có khác vị không?', a: 'Cùng món xoài dẻo muối ớt GoodGood. Khác khối lượng. Trang không ghi khác công thức.' },
        { q: 'Túi 100g ở đâu?', a: 'Có một mã danh mục riêng cho túi 100g. Trang này là 80g, 200g và 300g.' },
      ],
    );
  },
  'vz-gg-xdmo'(facts, tone) {
    const w = weight(facts, '100g');
    return doc(
      'Xoài sấy dẻo muối ớt GoodGood, túi 100g. Mộc Quả gửi nguyên túi, không kể thêm vị ngoài danh mục.',
      'Mã này chỉ ghi xoài sấy dẻo muối ớt, GoodGood, một trăm gram. Không có đoạn vị dài như các túi GoodGood 80g, 200g và 300g. Shop không nối hai trang thành một công thức.',
      [
        'Danh mục không tả chua, ngọt hay độ cay của riêng túi 100g này. Mộc Quả không chép đoạn vị của túi 200g sang. Chỉ chắc tên món: xoài sấy dẻo, có muối ớt, không phải xoài thăng hoa, không phải xoài nguyên vị. Muốn biết cay thế nào thì nếm. Trang không đoán.',
        `Túi là ${w}, nhãn GoodGood, Viza Food. Không thấy màu túi, không thấy chữ in, không thấy vườn. Shop không bịa “túi đỏ” hay “túi vàng” cho mã này. Bán nguyên túi hàn kín. Các cỡ 80g, 200g, 300g là món danh mục khác, không tự cộng vào trang 100g.`,
        'Không có thành phần, không có tỷ lệ, không có calo, không có dấu Halal trong mô tả mã này. Mộc Quả không điền từ túi me. Anh/chị đọc bao bì khi hàng tới. Shop không mở túi để nêm lại.',
        'Hạn dùng in trên bao bì, Mộc Quả luôn gửi lô mới. Không có số tháng. Túi hàn kín, mở ra ăn ngay, muộn nhất trong ba ngày. Túi chưa mở để khô mát, tránh nắng. 100g vừa một lần ngồi, hợp nếu chưa muốn túi 300g.',
        `Vì mô tả ngắn, shop sẵn sàng xem túi trên kệ nếu anh/chị hỏi màu và chữ in. ${toneLine(tone, {
          tet: 'Tết cần ảnh đúng túi thì nhắn trước, đừng đoán theo túi muối ớt cỡ khác.',
          anvat: 'Một túi 100g là phần ăn vặt một buổi, khỏi để dành.',
          qua: 'Quà nhỏ. Nói có muối ớt. Phần còn lại để người nhận đọc nhãn.',
        })}`,
        'Hợp người muốn đúng túi muối ớt GoodGood 100g, chấp nhận trang shop chưa có bài vị dài. Hỏi màu túi và chữ in thì shop xem kệ, không đoán trong bài. Anh/chị muốn nếm thử, cứ thêm một túi vào giỏ — Mộc Quả gói cẩn thận gửi tận tay. Cần hỏi thêm vị hay cách biếu, nhắn Zalo cho Mộc Quả nhé.',
      ],
      [
        { q: 'Sao bài ngắn hơn túi 200g?', a: 'Vì danh mục mã 100g chỉ ghi tên, dòng và khối lượng. Shop không bịa thêm cho đủ chữ.' },
        { q: 'Có muối ớt không?', a: 'Tên món ghi xoài sấy dẻo muối ớt. Chi tiết gia vị xem trên bao bì.' },
      ],
    );
  },
  'vz-fh-xd'(facts, tone) {
    const w = weight(facts, '250g');
    return doc(
      'Xoài sấy dẻo Fresh & Healthy, túi trắng xanh 250g. Mộc Quả gửi nguyên túi.',
      'Mã này là một túi xoài sấy dẻo, màu trắng xanh, dòng Fresh & Healthy, khối lượng 250g. Danh mục không viết thêm vị.',
      [
        'Shop không có câu “vàng óng, chua ngọt hài hoà” cho riêng mã 250g này. Câu đó thuộc trang xoài Fresh & Healthy nhiều cỡ. Mộc Quả không chép nguyên sang. Trang này chỉ nói xoài sấy dẻo, tức lát mềm, không phải thăng hoa giòn. Vị chi tiết anh/chị nếm hoặc đọc túi.',
        `Túi là ${w}, trắng xanh, Fresh & Healthy, Viza Food. Không thấy danh sách màu khác trên mã này, nên không kết luận cùng giá với túi vàng. Không có vườn. Không có nhà máy. Bán nguyên túi. Combo 100g cộng 250g là món khác trong catalog, không gộp vào túi lẻ này.`,
        'Không có 95% xoài, không có calo, không có chứng nhận trong mô tả. Những số của Cheers+ không dùng ở đây. Thành phần xem trên bao bì. Shop không thêm đường khi gửi.',
        'Hạn dùng in trên bao bì, Mộc Quả luôn gửi lô mới. Không có số tháng. Túi hàn kín. 250g là hơi nhiều cho một người nếu ăn dở, nên mở ra ăn ngay, muộn nhất trong ba ngày, hoặc chia từ đầu. Túi chưa mở để khô mát, tránh nắng.',
        `Hỏi shop nếu cần ảnh túi trắng xanh trước khi biếu. ${toneLine(tone, {
          tet: 'Tết, 250g là phần cả nhà một lần mở, không phải túi bỏ túi áo.',
          anvat: 'Để nhà, mở khi có vài người. Ăn một mình thì cân nhắc túi nhỏ hơn của dòng khác.',
          qua: 'Túi 250g hơi đầy cho quà tay. Hợp hộp quà gia đình hơn là một người.',
        })}`,
        'Hợp người đang tìm đúng túi trắng xanh 250g Fresh & Healthy, và hiểu bài viết không dài hơn dữ liệu. Muốn lát vàng óng mô tả kỹ thì xem trang xoài Fresh & Healthy nhiều cỡ, đừng trộn hai mã. Anh/chị muốn nếm thử, cứ thêm một túi vào giỏ — Mộc Quả gói cẩn thận gửi tận tay. Cần hỏi thêm vị hay cách biếu, nhắn Zalo cho Mộc Quả nhé.',
      ],
      [
        { q: '250g này có cùng vị với túi 100g Fresh & Healthy không?', a: 'Danh mục mã này không ghi. Shop không kết luận giúp. Đọc túi hoặc hỏi khi cần đối chiếu.' },
        { q: 'Có phải Cheers+ không?', a: 'Không. Đây là Fresh & Healthy, túi trắng xanh 250g.' },
      ],
    );
  },
  'coc-say-deo-muoi-ot-goodgood'(facts, tone) {
    const w = weight(facts, '80g');
    return doc(
      'Cóc sấy dẻo muối ớt GoodGood, chua là chính, sần sật, mặn cay nhẹ. Mộc Quả gửi nguyên túi.',
      'Cóc sấy dẻo, áo muối ớt mặn cay vừa. Chua thanh, vẫn còn độ sần của thịt cóc, ngọt rất ít. Túi GoodGood của Viza Food, tên in Dried Ambarella.',
      [
        'Chua là chính, ngọt rất ít, mặn cay vừa. Miếng dẻo nhưng không nhũn, nhai vẫn sần sật. Danh mục tả đúng vậy. Mộc Quả không gọi là kẹo cóc. Không đo độ cay. Người ăn cay ít vẫn được nhắc là cay nhẹ. Nếm một miếng trước túi lớn.',
        `Túi trên trang này là ${w}. Có túi xanh 80g và túi đỏ 100g trong cùng món. Tên in Dried Ambarella, Cóc sấy dẻo muối ớt. Khối lượng 80g theo bảng quy cách Viza Food, nhãn trước có thể không in số gram. Có lỗ treo. Không có vườn. Shop bán nguyên túi.`,
        'Dấu trên nhãn đã chép: Natural Guaranteed 100%, No Cholesterol, Fresh Fruit. Không thấy Halal trong bảng cóc. Không có calo. Không có tỷ lệ muối. Đừng lấy bảng me sang. Anh/chị đọc túi nhận được.',
        'Hạn dùng in trên bao bì, Mộc Quả luôn gửi lô mới. Không có số tháng. Túi GoodGood hàn kín, mở ra ăn ngay, muộn nhất trong ba ngày. Túi chưa mở để khô mát, tránh nắng. Gói 80g vừa một lần; túi đỏ 100g cũng nên ăn một hơi hoặc chia ngay.',
        `Danh mục để cóc cạnh me, vì ai thích chua mặn thường lấy cả hai. ${toneLine(tone, {
          tet: 'Tết, cóc là vị chua cho mâm đỡ ngọt. Nói trước có muối ớt.',
          anvat: 'Bỏ túi đi học, đi làm. Một miếng chua là tỉnh.',
          qua: 'Quà vui, không phải quà trang trọng. Hợp người đã ăn cóc muối ớt.',
        })}`,
        'Hợp người nhớ vị cóc cổng trường nhưng muốn túi nguyên, nhãn rõ, ăn liền. Danh mục để cóc cạnh me vì cùng hướng chua mặn, không phải vì cùng một trái. Shop không nấu, không tẩm thêm. Anh/chị muốn nếm thử, cứ thêm một túi vào giỏ — Mộc Quả gói cẩn thận gửi tận tay. Cần hỏi thêm vị hay cách biếu, nhắn Zalo cho Mộc Quả nhé.',
      ],
      [
        { q: 'Túi xanh và túi đỏ khác vị không?', a: 'Cùng món cóc muối ớt GoodGood. Xanh 80g, đỏ 100g. Trang không ghi khác công thức.' },
        { q: 'Có Halal trên túi cóc không?', a: 'Bảng danh mục cóc không ghi Halal. Dấu có: Natural Guaranteed 100%, No Cholesterol, Fresh Fruit.' },
      ],
    );
  },
  'me-say-deo-muoi-ot'(facts, tone) {
    const w = weight(facts, '80g');
    return doc(
      'Me sấy dẻo muối ớt GoodGood, chua trước, ngọt sau, cay mặn nhẹ. Mộc Quả gửi nguyên túi.',
      'Me sấy dẻo, tẩm muối ớt, giữ vị chua đặc trưng của me. Túi nâu GoodGood của Viza Food, in Dried Salted Chili Tamarind. Gói nhỏ để bàn hoặc bỏ túi: chua tới trước, ngọt theo sau, cay mặn chỉ nhẹ.',
      [
        'Chua là chính, có ngọt, cay mặn nhẹ. Danh mục nói ai thích chua đậm sẽ hợp, người ăn cay ít vẫn ăn được. Mộc Quả không thêm “càng cay càng đã”. Miếng dẻo, không giòn xốp. Ăn chậm thì hết chua rồi mới ngọt.',
        `Gói này là ${w}. Tên in Dried Salted Chili Tamarind, Me sấy dẻo muối ớt. Túi đứng màu nâu, có lỗ treo. Khối lượng theo bảng Viza Food, nhãn trước có thể không in gram. Không có vườn me. Shop bán nguyên túi, không viên lại.`,
        'Dấu đã chép: Natural Guaranteed 100%, No Cholesterol, Halal, Fresh Fruit. Không có calo. Không có tỷ lệ me, đường, muối. Đọc bao bì khi nhận. Không lấy thành phần cóc để suy ra me.',
        'Hạn dùng in trên bao bì, Mộc Quả luôn gửi lô mới. Không có số tháng. Túi hàn kín. Mở ra ăn ngay, muộn nhất trong ba ngày, me dẻo để lâu dễ dính. Túi chưa mở để khô mát, tránh nắng. 80g vừa một lần bàn làm việc hoặc chia vài người.',
        `Hợp để cạnh cóc nếu nhà thích chua. ${toneLine(tone, {
          tet: 'Tết, một gói me cho mâm có vị chua, không cần mứt ngọt thêm.',
          anvat: 'Ngăn kéo, một miếng giữa giờ. Chua trước, ngọt sau.',
          qua: 'Quà nhỏ, nói có muối ớt. Túi nâu, nhãn song ngữ, người nhận đọc được.',
        })}`,
        'Hợp người thích me chua và ăn cay nhẹ. Chua tới trước, ngọt theo sau, đúng thứ tự danh mục đã viết. Túi nâu có lỗ treo, khối lượng lấy theo bảng quy cách vì nhãn trước có thể không in gram. Một gói là đủ biết, chưa cần túi lớn. Anh/chị muốn nếm thử, cứ thêm một túi vào giỏ — Mộc Quả gói cẩn thận gửi tận tay. Cần hỏi thêm vị hay cách biếu, nhắn Zalo cho Mộc Quả nhé.',
      ],
      [
        { q: 'Cay nhiều không?', a: 'Danh mục ghi cay mặn nhẹ. Người ăn cay ít vẫn ăn được. Shop không có thang cay.' },
        { q: 'Nhãn có Halal không?', a: 'Có, trong các dấu đã chép của túi me: Natural Guaranteed 100%, No Cholesterol, Halal, Fresh Fruit.' },
      ],
    );
  },
  'thanh-long-say-deo'(facts, tone) {
    const w = weight(facts, '80g');
    return doc(
      'Thanh long ruột đỏ sấy dẻo, hồng tím tự nhiên, ngọt nhẹ. Gói nhỏ. Mộc Quả gửi nguyên gói.',
      'Thanh long ruột đỏ sấy dẻo, giữ sắc hồng tím tự nhiên, ngọt nhẹ. Danh mục ghi chữ Dried Dragon trên gói 80g. Dòng GoodGood của Viza Food. Không có muối ớt, không có bảng thành phần trên trang.',
      [
        'Ngọt nhẹ, không chua gắt như cóc hay me. Màu hồng tím được gọi là tự nhiên, không phải siro. Miếng dẻo, không giòn xốp. Danh mục không tả mùi mạnh hay yếu hơn trái tươi. Mộc Quả không bịa. Nếm một miếng là thấy có ngọt vừa không.',
        `Gói này là ${w}. Tên gọi thêm Dried Dragon trong mô tả. Nhãn GoodGood, Viza Food. Không có bài nhà máy, không có vườn. Ảnh bao bì không được mô tả chi tiết màu túi. Shop không đoán. Bán nguyên gói.`,
        'Không có thành phần, không có calo, không có Halal hay Natural Guaranteed trong trang thanh long. Mộc Quả không mượn dấu của túi đu đủ. Anh/chị đọc bao bì. Thiếu thì thiếu.',
        'Hạn dùng in trên bao bì, Mộc Quả luôn gửi lô mới. Không có số tháng. Gói thanh long hàn kín. Mở ra ăn ngay, muộn nhất trong ba ngày, miếng dẻo để lâu dễ khô. Gói chưa mở để khô mát, tránh nắng. 80g vừa một lần, khỏi để dành. Shop không biết vườn trồng.',
        `Là vị ngọt nhẹ trong nhà có trẻ hoặc người không ăn cay. ${toneLine(tone, {
          tet: 'Tết, màu hồng tím trên đĩa nhìn khác xoài vàng. Ngọt nhẹ, trẻ ăn được.',
          anvat: 'Một miếng giữa giờ, không cay, không chua nhiều.',
          qua: 'Gói nhỏ, dễ bỏ vào túi quà cho người ăn thanh.',
        })}`,
        'Hợp người muốn thanh long ruột đỏ sấy dẻo, chưa cần muối ớt. Màu hồng tím tự nhiên và chữ Dried Dragon là hai chi tiết danh mục cho gói 80g này, ngoài vị ngọt nhẹ. Không có nhà vườn trong bài. Dữ liệu shop ngắn, nên bài cũng không dài hơn sự thật. Anh/chị muốn nếm thử, cứ thêm một túi vào giỏ — Mộc Quả gói cẩn thận gửi tận tay. Cần hỏi thêm vị hay cách biếu, nhắn Zalo cho Mộc Quả nhé.',
      ],
      [
        { q: 'Ruột đỏ hay trắng?', a: 'Danh mục ghi thanh long ruột đỏ, màu hồng tím tự nhiên.' },
        { q: 'Có bảng thành phần không?', a: 'Trang này không có. Xem trên gói. Shop không điền dấu từ túi khác.' },
      ],
    );
  },
  'du-du-say-deo'(facts, tone) {
    const w = weight(facts, '80g');
    return doc(
      'Đu đủ sấy dẻo GoodGood, miếng cam, ngọt dịu, dẻo mềm. Mộc Quả gửi nguyên túi.',
      'Đu đủ chín sấy dẻo, miếng cam, ngọt thanh không gắt. Túi GoodGood của Viza Food, in Dried Papaya. Danh mục nói miếng dẻo mềm, hợp ăn không hoặc cắt trộn sữa chua.',
      [
        'Ngọt thanh, thơm nhẹ mùi đu đủ chín. Miếng dẻo vừa, màu cam của quả chín. Danh mục nói hợp người lớn tuổi và trẻ, ăn mãi không nghe mô tả nào về cay. Mộc Quả không thêm ớt. Không giòn. Khô quá thì dai, túi này được tả là mềm.',
        `Gói là ${w}. Tên in Dried Papaya, Đu đủ sấy dẻo. Túi màu cam, có lỗ treo. Khối lượng theo bảng Viza Food, nhãn trước có thể không in gram. Không có vườn. Shop bán nguyên túi. Danh mục còn gợi ý cắt nhỏ trộn sữa chua hoặc yến mạch, đó là cách ăn, không phải thành phần thêm sẵn.`,
        'Dấu đã chép: Natural Guaranteed 100%, No Cholesterol, Halal, Fresh Fruit. Không có calo. Không có tỷ lệ đu đủ và đường. Đọc bao bì. Shop không tẩm khi giao.',
        'Hạn dùng in trên bao bì, Mộc Quả luôn gửi lô mới. Không có số tháng. Túi hàn kín. Mở ra ăn ngay, muộn nhất trong ba ngày, hoặc cắt phần định ăn rồi ăn hết phần đã mở. Túi chưa mở để khô mát, tránh nắng. 80g vừa một lần hoặc một hũ sữa chua.',
        `Ngọt dịu nên dễ cho người không ăn me, không ăn cóc. ${toneLine(tone, {
          tet: 'Tết, miếng cam trên đĩa là vị hiền, trẻ lấy được.',
          anvat: 'Một miếng với sữa chua nếu thích. Ăn không cũng được.',
          qua: 'Túi cam, nhãn song ngữ, quà nhẹ cho người ăn ngọt thanh.',
        })}`,
        'Hợp nhà muốn món dẻo ngọt dịu, có dấu Halal trên nhãn đã chép. Miếng cam, thơm nhẹ đu đủ chín, không cay, danh mục còn nói hợp cả người lớn tuổi và trẻ. Anh/chị muốn nếm thử, cứ thêm một túi vào giỏ — Mộc Quả gói cẩn thận gửi tận tay. Cần hỏi thêm vị hay cách biếu, nhắn Zalo cho Mộc Quả nhé.',
      ],
      [
        { q: 'Có trộn sữa chua sẵn không?', a: 'Không. Sữa chua và yến mạch là gợi ý ăn thêm, không nằm trong túi.' },
        { q: 'Nhãn ghi gì?', a: 'Dried Papaya, Đu đủ sấy dẻo, và các dấu Natural Guaranteed 100%, No Cholesterol, Halal, Fresh Fruit.' },
      ],
    );
  },
  'mang-cau-say-deo'(facts, tone) {
    const w = weight(facts, '80g');
    return doc(
      'Mãng cầu sấy dẻo, thơm, chua ngọt dịu, gói 80g. Mộc Quả gửi nguyên gói.',
      'Mãng cầu chín sấy dẻo, giữ hương thơm đặc trưng, chua ngọt dịu, dùng như một vị quà khác lạ. Danh mục còn ghi ảnh bao bì đang được cập nhật, nên màu túi và chữ in chưa được kể trong bài.',
      [
        'Thơm, chua ngọt dịu. Không có muối ớt trong tên món. Không giòn xốp. Danh mục gọi là vị quà khác lạ, không kể chi tiết múi hay hạt. Mộc Quả không bịa “không hạt” hay “ngọt như mãng cầu tươi”. Nếm mới biết hợp.',
        `Gói là ${w}, nhãn trong danh mục gắn GoodGood, Viza Food. Ảnh bao bì đang được cập nhật, nên bài không mô tả màu túi. Không có vườn. Không có chữ in tiếng Anh trong trang này. Shop bán nguyên gói khi có hàng đúng mã.`,
        'Không có thành phần, không có calo, không có chứng nhận. Mộc Quả không điền. Anh/chị xem gói khi nhận, nếu ảnh trên web chưa khớp vì đang cập nhật. Hỏi shop khi cần ảnh mới.',
        'Hạn dùng in trên bao bì, Mộc Quả luôn gửi lô mới. Không có số tháng. Gói mãng cầu hàn kín. Mở ra ăn ngay, muộn nhất trong ba ngày. Gói chưa mở để khô mát, tránh nắng. 80g vừa một lần, hợp vì chưa có bài vị dài để quyết túi to. Ảnh túi shop sẽ gửi khi có.',
        `Là món để thử cho lạ miệng. ${toneLine(tone, {
          tet: 'Tết, một gói mãng cầu trong giỏ quà là vị khách ít gặp, không cần kể nhiều.',
          anvat: 'Một gói nhỏ để nếm. Hợp thì hỏi shop còn cỡ khác không, đừng đoán.',
          qua: 'Quà lạ. Nói là mãng cầu sấy dẻo, và ảnh túi trên web có thể chưa mới.',
        })}`,
        'Hợp người muốn thử mãng cầu sấy, chấp nhận dữ liệu và ảnh còn mỏng. Hương được gọi là đặc trưng của mãng cầu chín đem sấy dẻo, không kèm mô tả hạt, múi hay vùng trồng. Gói 80g là cỡ duy nhất trên trang này. Anh/chị muốn nếm thử, cứ thêm một túi vào giỏ — Mộc Quả gói cẩn thận gửi tận tay. Cần hỏi thêm vị hay cách biếu, nhắn Zalo cho Mộc Quả nhé.',
      ],
      [
        { q: 'Ảnh túi đã đúng chưa?', a: 'Danh mục ghi ảnh bao bì đang được cập nhật. Cần ảnh hiện tại thì nhắn shop.' },
        { q: 'Có muối ớt không?', a: 'Tên món không có muối ớt. Chỉ mãng cầu sấy dẻo.' },
      ],
    );
  },
  'vz-ps-gd'(facts, tone) {
    const w = weight(facts, '100g');
    return doc(
      'Golden Durian 100g, sầu riêng sấy thăng hoa Premium Shrinking, múi giòn, hương đậm. Mộc Quả gửi túi lẻ.',
      'Golden là một túi trong dòng Premium Shrinking Dried Durian. Giòn xốp, hương đậm, cùng câu catalog dùng cho Royal và Yummy Durian. Bộ ba túi đã hết. Túi lẻ 100g còn bán.',
      [
        'Danh mục dùng cùng một câu vị cho Golden, Royal và Yummy Durian: múi giòn xốp, hương đậm. Mộc Quả không bịa Golden ngọt hơn hay béo hơn. Khác nhau ở tên trên túi. Muốn phân biệt miệng thì phải nếm. Không có mô tả mùi nhẹ hơn trái tươi cho riêng Golden.',
        `Túi lẻ là ${w}, đang bán. Bộ ba Golden, Royal và Yummy là phiên bản giới hạn và đã hết. Danh mục nói bộ hai túi vẫn còn, nhắn shop hai tên muốn. Trang này chỉ là túi Golden. Dòng Premium Shrinking, Viza Food. Không ghi vườn. Không ghi nhà máy. Bán nguyên túi.`,
        'Không có thành phần, không có 100% sầu riêng, không có calo, không có Halal trong mô tả Golden. Đừng lấy nhãn Cheers+. Anh/chị đọc túi. Shop không tách múi sang bao khác.',
        'Hạn dùng in trên bao bì, Mộc Quả luôn gửi lô mới. Không có số tháng. Túi hàn kín. Mở ra ăn ngay, muộn nhất trong ba ngày, múi thăng hoa sợ ẩm. Túi chưa mở để khô mát, tránh nắng. 100g vừa một lần hoặc chia nhẹ.',
        `Vì bộ ba hết, đừng hẹn khách đủ ba tên nếu shop không xác nhận. ${toneLine(tone, {
          tet: 'Tết muốn đủ bộ thì hỏi trước. Túi Golden lẻ vẫn đặt được khi còn hàng.',
          anvat: 'Một túi Golden là đủ một buổi. Không cần chờ bộ.',
          qua: 'Biếu một túi thì nói tên Golden. Bộ ba đã hết, đừng in thiệp “bộ ba vị”.',
        })}`,
        'Hợp người muốn thử đúng túi Golden, hiểu catalog không tả khác Royal. Túi lẻ 100g là món đang bán. Bộ ba chỉ còn trong ảnh giới thiệu, không đặt được. Anh/chị muốn nếm thử, cứ thêm một túi vào giỏ — Mộc Quả gói cẩn thận gửi tận tay. Cần hỏi thêm vị hay cách biếu, nhắn Zalo cho Mộc Quả nhé.',
      ],
      [
        { q: 'Bộ ba còn không?', a: 'Danh mục ghi bộ ba Golden, Royal và Yummy đã hết. Túi lẻ Golden còn trong trang này. Bộ hai túi nhắn shop.' },
        { q: 'Golden khác Royal thế nào?', a: 'Catalog mô tả cùng giòn xốp, hương đậm. Shop không bịa khác biệt vị. Khác tên túi.' },
      ],
    );
  },
  'vz-ps-ry'(facts, tone) {
    const w = weight(facts, '100g');
    return doc(
      'Royal Durian 100g, sầu riêng sấy thăng hoa Premium Shrinking, múi giòn, hương đậm. Mộc Quả gửi túi lẻ.',
      'Royal nằm cùng dòng với Golden và Yummy Durian. Sấy thăng hoa, giòn xốp, hương đậm, không có câu vị riêng. Bộ ba giới hạn đã hết. Túi lẻ vẫn là món riêng, không đổi tên giúp.',
      [
        'Hương đậm, múi giòn xốp. Câu này catalog dùng cho cả ba tên. Mộc Quả không viết Royal “thanh hơn” hay “đậm hơn Golden” vì không có câu đó. Nếu anh/chị cần khác biệt, shop chỉ chỉ được chữ Royal trên túi. Vị thì nếm. Không phải sấy dẻo, không phải sấy giòn kiểu KITA.',
        `Túi lẻ ${w} đang bán. Bộ ba đã hết. Bộ hai vẫn còn theo dòng chú thích, chọn hai trong ba tên và nhắn shop. Trang này không bán hộp ba. Không có xuất xứ vườn. Nhãn dòng là Premium Shrinking Dried Durian, Viza Food. Nguyên túi.`,
        'Thành phần không được chép. Không có dấu 100% Natural trong mô tả Royal. Không có kcal. Đọc bao bì. Shop không gán chứng nhận của túi Fresh & Healthy cho dòng này.',
        'Hạn dùng in trên bao bì, Mộc Quả luôn gửi lô mới. Không có số tháng. Túi Royal hàn kín, mở không đậy lại. Ăn ngay, muộn nhất trong ba ngày. Túi chưa mở để khô mát, tránh nắng. 100g nên tính một lần ăn hoặc chia ngay khi mở. Đừng để túi mở qua đêm.',
        `Đặt Royal khi muốn đúng tên đó, không thay bằng Golden nếu khách chỉ định. ${toneLine(tone, {
          tet: 'Tết, xác nhận còn túi Royal trước khi ghi vào danh sách quà.',
          anvat: 'Một túi là một lần. Hương đậm nên ăn chậm, catalog không bảo ăn nhiều.',
          qua: 'Người nhận thấy chữ Royal. Đừng kèm lời “đủ ba vị” nếu không có bộ.',
        })}`,
        'Hợp người chọn Royal trong dòng Premium Shrinking và chấp nhận mô tả vị trùng Golden trên catalog. Shop không chấm điểm Royal cao hơn hay thấp hơn. Muốn cặp với Golden hoặc Yummy Durian thì nhắn bộ hai, đừng đặt bộ ba đã hết. Anh/chị muốn nếm thử, cứ thêm một túi vào giỏ — Mộc Quả gói cẩn thận gửi tận tay. Cần hỏi thêm vị hay cách biếu, nhắn Zalo cho Mộc Quả nhé.',
      ],
      [
        { q: 'Royal còn bán lẻ không?', a: 'Túi lẻ 100g đang có trong danh mục. Bộ ba đã hết.' },
        { q: 'Có bảng thành phần không?', a: 'Không thấy trong mô tả Royal. Xem trên túi.' },
      ],
    );
  },
  'vz-ps-yd'(facts, tone) {
    const w = weight(facts, '100g');
    return doc(
      'Yummy Durian 100g dòng Premium Shrinking, sầu riêng sấy thăng hoa, múi giòn, hương đậm. Không phải túi Yummy đỏ.',
      'Túi này mang tên Yummy Durian nhưng thuộc Premium Shrinking, không phải sầu riêng thăng hoa Yummy 105g túi đỏ và không phải Monthong. Catalog chỉ ghi giòn xốp, hương đậm, giống câu của Golden và Royal.',
      [
        'Catalog ghi giòn xốp, hương đậm, cùng câu với Golden và Royal. Mộc Quả không bảo Yummy Durian béo hơn hai túi kia. Cũng không lấy “ít mùi hơn trái tươi” của túi Yummy đỏ 105g, vì câu đó không ở trang này. Nếm nếu cần so. Cách làm là sấy thăng hoa.',
        `Túi lẻ ${w}. Bộ ba Golden, Royal, Yummy Durian đã hết. Bộ hai túi còn, nhắn shop cặp tên. Đừng gọi nhầm túi đỏ Yummy 105g hay Monthong khoảng 100g: đó là hai mã khác, nhãn Yummy thường, không phải Premium Shrinking. Không có vườn. Nguyên túi Viza Food.`,
        'Không có thành phần, không có 100% sầu riêng, không có calo. Chữ trên túi Yummy đỏ không được copy sang. Đọc bao bì túi Premium. Shop không sang chiết.',
        'Hạn dùng in trên bao bì, Mộc Quả luôn gửi lô mới. Không có số tháng. Túi Yummy Durian hàn kín. Mở ra ăn ngay, muộn nhất trong ba ngày. Túi chưa mở để khô mát, tránh nắng. 100g vừa một lần, hợp vì hương catalog ghi là đậm. Đừng để miệng túi hở.',
        `Khi biếu, nói đủ “Yummy Durian Premium Shrinking”, kẻo người nhận tưởng túi đỏ. ${toneLine(tone, {
          tet: 'Tết, kiểm tra còn đúng túi này trước khi hứa trong hộp quà.',
          anvat: 'Một túi một lần. Hương đậm, ăn ít cũng đã rõ.',
          qua: 'Quà thì để túi nguyên, tên đủ. Bộ ba đã hết thì không ghi bộ sưu tập.',
        })}`,
        'Hợp người muốn đúng túi Yummy trong dòng Premium, không lẫn Yummy 105g túi đỏ và không lẫn Monthong khoảng 100g. Ảnh bộ ba chỉ để nhận ra ba túi đứng cạnh nhau, không có nghĩa bộ đó còn hàng. Túi lẻ thì còn. Anh/chị muốn nếm thử, cứ thêm một túi vào giỏ — Mộc Quả gói cẩn thận gửi tận tay. Cần hỏi thêm vị hay cách biếu, nhắn Zalo cho Mộc Quả nhé.',
      ],
      [
        { q: 'Có phải túi Yummy đỏ 105g không?', a: 'Không. Túi đỏ 105g và Monthong là mã khác. Đây là Yummy Durian 100g, dòng Premium Shrinking.' },
        { q: 'Bộ ba còn không?', a: 'Đã hết. Túi lẻ còn. Bộ hai túi nhắn shop hai vị muốn.' },
      ],
    );
  },
  'vz-gg-cb-xc'(facts, tone) {
    const w = weight(facts, '2 × 100g');
    return doc(
      'Combo GoodGood: một túi xoài sấy dẻo muối ớt và một túi cóc sấy dẻo muối ớt. Hai túi, hai vị. Mộc Quả gửi nguyên túi.',
      'Xoài mặn cay đi trước, cóc chua sần đáp lại. Không phải một túi trộn. Mỗi trái nằm trong túi của nó.',
      [
        'Túi xoài là xoài chín sấy dẻo, áo muối ớt, dẻo chứ không xốp. Túi cóc chua là chính, ngọt rất ít, mặn cay nhẹ, miếng vẫn sần sật. Cùng hướng muối ớt nhưng hai miệng khác nhau: xoài ngọt hơn, cóc chua hơn. Ăn xoài rồi cóc thì chua nổi. Ăn cóc rồi xoài thì ngọt dịu lại. Danh mục không ghi độ cay từng túi, nên Mộc Quả không chấm điểm. Không có me trong phần này.',
        `Quy cách trang này là ${w}: một túi xoài sấy dẻo muối ớt GoodGood 100g và một túi cóc sấy dẻo muối ớt GoodGood 100g, túi cóc đỏ trong danh mục cóc. Cả hai sấy dẻo, nhãn GoodGood, Viza Food. Xoài không phải thăng hoa. Cóc không phải xoài. Hai túi để riêng, không sang chiết chung. Mã xoài 100g này là trang danh mục riêng, ngắn hơn các cỡ 80g, 200g, 300g.`,
        'Thành phần không được gộp. Túi cóc có dấu đã chép: Natural Guaranteed 100%, No Cholesterol, Fresh Fruit. Không thấy Halal trên bảng cóc. Túi xoài 100g danh mục không chép thành phần, không có 95% xoài, không có calo. Đọc từng túi khi nhận. Shop không áo thêm ớt.',
        'Hạn dùng in trên bao bì từng túi, Mộc Quả luôn gửi lô mới. Hai túi có thể khác ngày. Cả hai hàn kín, mở ra không đậy lại được. Ăn ngay, muộn nhất trong ba ngày, muối ớt dễ hút ẩm. Túi chưa mở để khô mát, tránh nắng. Mỗi túi 100g vừa một lần ngồi. Mở một túi, để túi kia chưa bóc.',
        `Hai túi nhỏ, hợp nhâm nhi chứ không phải một bữa. ${toneLine(tone, {
          tet: 'Tết, để cả hai trên đĩa. Khách thích ngọt lấy xoài, thích chua lấy cóc.',
          anvat: 'Giờ nghỉ mở một túi. Túi kia để lần sau, còn nguyên.',
          qua: 'Quà vui, nói trước có muối ớt. Hai nhãn GoodGood, người nhận thấy hai trái khác nhau.',
        })}`,
        'Hợp người đã ăn xoài muối ớt hoặc cóc muối ớt và muốn cả hai mà không mua lẻ từng mã. Nếu chỉ một người ăn cay, hỏi túi lẻ trước. Anh/chị muốn nếm thử, cứ thêm một phần vào giỏ — Mộc Quả gói cẩn thận gửi tận tay. Cần hỏi thêm vị hay cách biếu, nhắn Zalo cho Mộc Quả nhé.',
      ],
      [
        { q: 'Hai vị có trộn trong một túi không?', a: 'Không. Một túi xoài muối ớt 100g và một túi cóc muối ớt 100g, mỗi túi riêng.' },
        { q: 'Cóc có Halal như me không?', a: 'Bảng danh mục cóc không ghi Halal. Dấu cóc đã chép là Natural Guaranteed 100%, No Cholesterol, Fresh Fruit.' },
      ],
    );
  },
};

export function essayFor(facts, tone = 'anvat') {
  const build = ESSAYS[facts?.id];
  if (!build) return null;
  return build(facts, tone);
}

export function essayIds() {
  return Object.keys(ESSAYS);
}
