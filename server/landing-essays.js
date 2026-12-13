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
        'Hai vị khác nhau, ăn riêng mới thấy. Sầu riêng Cheers+ giòn xốp, béo ngọt, thành phần nhãn ghi 100% sầu riêng tươi, bên trong 3 gói nhỏ. Mít sấy Thái giòn rụm, vàng, thơm mít chín, không dẻo. Danh mục gọi đây là hai vị trái cây đi cùng một phần quà. Mộc Quả không nói “vị trộn”. Ai không ăn được mùi sầu riêng thì vẫn ăn túi mít.',
        `Quy cách trên trang này là ${w}: túi Cheers+ 105g và túi mít sấy Thái Fresh & Healthy 300g. Mít giao túi mới, vì mẫu bao bì vàng cũ đã hết theo danh mục mít. Sầu riêng là sấy thăng hoa. Mít là sấy giòn. Shop không gọi mít là thăng hoa. Hai túi để riêng trong phần combo, không sang chiết chung.`,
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
        'Mít giòn rụm, vàng, thơm mít chín, cắn có tiếng nhẹ. Xoài dẻo, lát mềm, chua ngọt hài hoà, không có muối ớt trong combo này. Ăn mít trước rồi xoài, hoặc ngược lại, miệng sẽ thấy giòn rồi dẻo. Danh mục ghép đúng hai túi đó. Mộc Quả không thêm me, không thêm cóc, không gọi là mix vị trong một bao.',
        `Quy cách trang này là ${w}: mít sấy Thái Fresh & Healthy 300g và xoài sấy dẻo Fresh & Healthy 200g. Ảnh danh mục xoài của phần này là túi vàng. Mít giao túi mới, mẫu vàng cũ đã hết. Mít sấy giòn. Xoài sấy dẻo. Shop không viết nhầm xoài thăng hoa. Cả hai là Viza Food, dòng Fresh & Healthy, bán nguyên túi.`,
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
        'Sầu riêng Yummy giòn xốp, béo ngọt, vàng, mùi dịu hơn trái tươi. Măng cụt GoodGood trắng, giòn xốp, chua ngọt thanh, nhẹ hơn, không béo. Ăn xen thì miệng đỡ ngấy sầu riêng. Danh mục không nói hai món này cùng một mùi. Mộc Quả cũng không nói vậy. Ai không ăn sầu riêng thì phần măng cụt vẫn ăn riêng được.',
        `Quy cách trang này là ${w}: túi Yummy ${'105g'} sầu riêng sấy thăng hoa và túi măng cụt GoodGood 100g. Nhãn măng cụt ghi 100% Natural, No Additives, và Product of Vietnam. Túi Yummy, danh mục không chép dòng thành phần, nên không bịa 100% cho Yummy. Cả hai sấy thăng hoa, giữ túi nhà sản xuất, Viza Food. Shop không trộn múi vàng và múi trắng vào một bao.`,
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
};

export function essayFor(facts, tone = 'anvat') {
  const build = ESSAYS[facts?.id];
  if (!build) return null;
  return build(facts, tone);
}

export function essayIds() {
  return Object.keys(ESSAYS);
}
