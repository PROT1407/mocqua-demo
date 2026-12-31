// Bản 4: một khuôn trang bán. Mỗi món một bài. Giá và phí giao gắn lúc render, không ghi số ở đây.
import { shopContact } from './contact.js';
import { applyPlaceholders, mark, PROMPTS } from './landing-ban3.js';

const BAN4 = {
  'vz-gg-cb-xc'(facts) {
    const parts = Array.isArray(facts?.parts) ? facts.parts : [];
    const bags = parts.length
      ? parts.map((part) => `Một túi ${part.name}${part.weight ? `, ${part.weight}` : ''}.`)
      : [
        'Một túi Xoài sấy dẻo muối ớt GoodGood, 100g.',
        'Một túi Cóc sấy dẻo muối ớt GoodGood, 100g · túi đỏ.',
      ];
    const grams = parts.reduce((sum, part) => sum + gramOf(part.weight), 0);
    const total = grams > 0 ? `${grams}g` : '200g';
    const address = shopContact.address;
    return {
      meta: 'Combo xoài muối ớt và cóc muối ớt GoodGood, hai túi 100g riêng. Mộc Quả không sang chiết.',
      hero: {
        eyebrow: 'MỘC QUẢ · ĐỒ ĂN VẶT TRÁI CÂY SẤY',
        title: 'Combo xoài muối ớt + cóc muối ớt · GoodGood (2 × 100g)',
        note: 'Tách riêng 2 túi, không trộn lẫn',
        bullets: [
          'Nguyên túi từ nhà sản xuất GoodGood. Mộc Quả không sang chiết.',
          '2 túi riêng: 100g xoài và 100g cóc, tiện ăn vặt hoặc chia sẻ.',
          `Giao từ ${address}.`,
        ],
      },
      sections: [
        {
          h: 'Vì sao combo này dễ ăn và tiện mang theo?',
          body: [
            'Hai túi đứng riêng. Hương xoài ở lại túi xoài, hương cóc ở lại túi cóc. Không ai phải ăn một bao đã trộn sẵn.',
            'Cóc chua là chính, ngọt rất ít, mặn cay nhẹ, miếng vẫn sần sật. Xoài là sấy dẻo muối ớt. Ngọt mặn một bên, chua một bên.',
            'Bao bì GoodGood nguyên. Shop không mở ra trộn, không sang chiết.',
          ].join('\n\n'),
        },
        {
          h: 'Bên trong combo gồm những gì?',
          items: bags,
          body: `Tổng khối lượng tính ${total}. Mở túi nào cũng được, túi kia để nguyên.`,
        },
        {
          h: 'Bảo quản & giao nhận',
          ship: true,
          body: [
            `Hạn dùng in trên bao bì từng túi. ${mark('lô hàng mới?')}`,
            'Túi chưa mở: để khô ráo, thoáng mát, tránh nắng.',
            'Túi đã mở thì hàn kín, không đậy miệng lại được. Ăn ngay, muộn nhất trong ba ngày. Ăn chưa hết thì cho vào hộp đậy kín.',
            mark(PROMPTS.ship),
            mark(PROMPTS.pack),
            `Nếu túi rách hoặc hở mép, chụp ảnh gửi Zalo. ${mark('quy trình đổi hoặc bù khi túi rách, hở mép')}`,
          ].join('\n\n'),
        },
        {
          h: 'Hợp với ai',
          body: 'Hợp người muốn xoài muối ớt và cóc muối ớt trong một lần đặt, để ăn vặt hoặc chia hai túi. Ai chỉ ăn một vị thì nhắn Zalo hỏi túi lẻ.',
        },
      ],
      faqs: [
        {
          q: 'Có sang chiết không?',
          a: 'Không. Mộc Quả gửi hai túi GoodGood nguyên, không sang chiết, không trộn chung.',
        },
        {
          q: 'Mở ăn không hết thì bảo quản sao?',
          a: 'Ăn ngay, muộn nhất trong ba ngày. Phần còn cho vào hộp đậy kín, để khô mát, tránh nắng. Túi chưa bóc thì để nguyên.',
        },
        {
          q: 'Đặt hàng ở đâu?',
          a: `Đặt tại Mộc Quả, ${address}. Bấm Mua ngay qua Zalo hoặc Thêm vào giỏ trên trang này.`,
        },
      ],
      close: { h: 'Đặt Combo xoài + cóc muối ớt GoodGood ({price})' },
    };
  },
  'sau-rieng-say-goodgood'() {
    const address = shopContact.address;
    const zalo = shopContact.phones[0]?.display || '';
    return {
      title: 'Sầu Riêng Sấy Giòn GoodGood 100g | Béo Thơm, Tiện Lợi - Mộc Quả',
      meta: 'Sầu riêng sấy giòn GoodGood (Viza Food) túi 100g tại Mộc Quả. Múi vàng giòn rụm, béo thơm, ít mùi nồng hơn trái tươi. Giao nhanh TP.HCM, miễn phí ship từ {freeShipK}.',
      hero: {
        eyebrow: 'MỘC QUẢ · ĐỒ ĂN VẶT TRÁI CÂY SẤY',
        title: 'Sầu riêng sấy giòn GoodGood – Túi 100g (Viza Food)',
        priceLine: '/ túi 100g | Giao nhanh từ TP.HCM',
        note: '',
        bullets: [
          'Nguyên túi chính hãng: Dòng GoodGood của Viza Food, đóng gói hàn kín tiện lợi.',
          'Công nghệ sấy giòn: Múi sầu riêng chín tách múi rồi sấy giòn rụm, không phải sấy thăng hoa.',
          'Hương vị cuốn hút: Béo thơm đặc trưng, mùi dịu nhẹ hơn sầu riêng tươi. Ăn thoải mái ngay tại văn phòng hay phòng máy lạnh.',
          'Ưu đãi hấp dẫn: Miễn phí giao hàng cho đơn từ {freeShip}.',
        ],
      },
      sections: [
        {
          h: 'Ưu đãi & Chính sách giao hàng',
          offers: true,
          body: 'Giá túi lấy theo danh mục đang bán. Phí giao, mức miễn phí và chiết khấu theo đơn tính từ cài đặt của shop.',
        },
        {
          h: 'Hương vị & Trải nghiệm',
          body: 'Múi sầu riêng vàng ươm, sấy khô giòn rụm, cắn vào béo ngậy và thơm dịu. Sầu riêng sấy giòn có mùi nhẹ nhàng hơn hẳn trái tươi, thỏa cơn thèm bất cứ lúc nào mà không cần bổ trái hay lo ám mùi trong phòng.',
        },
        {
          h: 'Phù hợp với ai & Cách thưởng thức',
          body: [
            'Dành cho người thích sầu riêng giòn, béo thơm, mùi vừa phải và muốn dùng thử trước khi nâng cấp lên dòng sấy thăng hoa.',
            'Túi 100g nhỏ gọn, vừa vặn cho chuyến đi chơi, bỏ vali hay làm món nhâm nhi cùng trà dịp Tết. Nhẹ nhàng, lịch sự và không ngán.',
          ].join('\n\n'),
        },
        {
          h: 'Thành phần, Hạn dùng & Bảo quản',
          body: [
            'Shop bán nguyên túi từ Viza Food và không tẩm ướp thêm tại cửa hàng. Chi tiết thành phần và hạn sử dụng in trực tiếp trên bao bì sản phẩm. Mộc Quả luôn ưu tiên gửi lô hàng mới nhất.',
            'Để nơi khô ráo, thoáng mát, tránh ánh nắng trực tiếp. Túi hàn kín, sau khi mở không có khóa kéo, nên thưởng thức ngay hoặc dùng hết trong vòng 3 ngày để giữ trọn độ giòn ngon.',
          ].join('\n\n'),
        },
      ],
      faqs: [
        {
          q: 'Sầu riêng sấy GoodGood là sấy giòn hay sấy thăng hoa?',
          a: 'Đây là dòng sấy khô giòn của Viza Food, mang lại cảm giác giòn rụm và béo thơm đặc trưng, khác với dòng sấy thăng hoa xốp tan.',
        },
        {
          q: 'Tôi xem thành phần và hạn sử dụng ở đâu?',
          a: 'Mọi thông tin chi tiết về thành phần và hạn dùng đều được nhà sản xuất in rõ trên bao bì từng túi. Mộc Quả cam kết bán nguyên túi và giao lô mới.',
        },
        {
          q: 'Phí giao hàng và ưu đãi như thế nào?',
          a: '{shipPolicy}',
        },
      ],
      close: {
        h: 'Đặt sầu riêng sấy giòn GoodGood',
        body: `Mộc Quả, ${address}. Zalo ${zalo}. Nhắn để được tư vấn vị, hoặc đặt combo quà Tết.`,
      },
    };
  },
  'mit-say-gion'(facts) {
    const address = shopContact.address;
    const zalo = shopContact.phones[0]?.display || '';
    const weight = String(facts?.weight || '300g').trim() || '300g';
    return {
      title: 'Mít Thái Sấy Giòn Fresh & Healthy 300g | Thơm Ngọt, Giòn Rụm - Mộc Quả',
      meta: 'Mít Thái sấy giòn Fresh & Healthy (Viza Food) túi 300g tại Mộc Quả. Múi vàng giòn rụm, thơm dịu ngọt thanh, nguyên túi hàn kín. Giao nhanh TP.HCM, miễn phí ship từ {freeShipK}.',
      hero: {
        eyebrow: 'MỘC QUẢ · ĐỒ ĂN VẶT TRÁI CÂY SẤY',
        title: 'Mít Thái sấy giòn Fresh & Healthy – Túi 300g (Viza Food)',
        priceLine: '/ túi {weight} | Giao nhanh từ TP.HCM',
        note: '',
        bullets: [
          'Múi mít Thái chín sấy giòn: Giòn rụm, xốp vừa, không phải mít dẻo hay sấy thăng hoa.',
          'Thơm dịu, ngọt thanh: Hương mít chín rõ nét, ít ngấy, không chua như xoài hay măng cụt.',
          'Nguyên túi chính hãng: Dòng Fresh & Healthy (Jackfruit Chips) của Viza Food, đóng gói hàn kín.',
          'Tiện lợi cho cả nhà: Dễ gắp bày mâm Tết, không dính mủ như mít tươi. {freeshipHint}',
        ],
      },
      sections: [
        {
          h: 'Ưu đãi & Chính sách giao hàng',
          offers: true,
          body: 'Giá túi lấy theo danh mục đang bán. Phí giao, mức miễn phí và chiết khấu theo đơn tính từ cài đặt của shop.',
        },
        {
          h: 'Gợi ý ghép combo tiết kiệm',
          combos: true,
          body: 'Các combo dưới đây lấy tên, đường dẫn và số tiền tiết kiệm từ danh mục đang bán.',
        },
        {
          h: 'Hương vị & Trải nghiệm',
          body: 'Từng múi mít vàng khô, cắn nhẹ đã nghe độ giòn, dậy hương mít chín trước khi cảm nhận vị ngọt thanh. Sấy giòn ráo tay, có thể bày đĩa tiếp khách ngày Tết, nhâm nhi xem phim hoặc cho trẻ nhỏ cùng ăn mà không vướng mủ hay nặng tay như bổ trái tươi.',
        },
        {
          h: 'Quy cách & Nguồn gốc',
          body: [
            `Quy cách: Túi ${weight}. Dòng sản phẩm có cỡ 300g và 500g.`,
            'Mẫu bao bì: Hiện Mộc Quả giao mẫu bao bì Fresh & Healthy mới, chữ Jackfruit Chips trên túi. Mẫu bao bì vàng cũ đã ngừng cập nhật trên trang này.',
            'Phù hợp với gia đình có trẻ nhỏ, người thích vị mít giòn rụm, hoặc khách muốn thử một túi trước khi ghép đơn combo.',
          ].join('\n\n'),
        },
        {
          h: 'Thành phần, Hạn dùng & Bảo quản',
          body: [
            'Mộc Quả giao nguyên túi từ Viza Food, không rang lại và không tẩm hay rắc thêm đường tại shop. Thông tin thành phần, chứng nhận và hạn sử dụng được in trực tiếp trên bao bì từng lô. Shop luôn ưu tiên lô mới.',
            'Để túi chưa mở ở nơi khô ráo, thoáng mát, tránh nắng. Sau khi mở, túi hàn kín, nên dùng ngay hoặc hết trong vòng 3 ngày. Nếu ăn ít, hãy chia ra hũ hoặc túi nhỏ, không để mở qua đêm.',
          ].join('\n\n'),
        },
      ],
      faqs: [
        {
          q: 'Shop còn giao mẫu bao bì vàng cũ không?',
          a: 'Không. Hiện trang này áp dụng mẫu bao bì Fresh & Healthy mới chính hãng từ Viza Food.',
        },
        {
          q: 'Mít Thái sấy giòn khác gì mít sấy thăng hoa?',
          a: 'Sản phẩm là Mít Thái sấy giòn, múi vàng, giòn rụm, xốp vừa. Khác với sấy thăng hoa thường thấy ở sầu riêng hoặc măng cụt, kết cấu xốp tan.',
        },
        {
          q: 'Tôi xem thành phần và hạn dùng ở đâu?',
          a: 'Chi tiết thành phần và hạn sử dụng được in rõ trên bao bì sản phẩm. Mộc Quả bán nguyên túi và gửi lô mới.',
        },
        {
          q: 'Phí giao hàng tính thế nào?',
          a: '{shipPolicy}',
        },
      ],
      close: {
        h: 'Đặt Mít Thái sấy giòn Fresh & Healthy',
        body: `Mộc Quả, ${address}. Zalo ${zalo}. Nhắn để được tư vấn vị, hoặc ghép giỏ quà Tết.`,
      },
    };
  },
  'mang-cut-say-thang-hoa-goodgood'() {
    const address = shopContact.address;
    const zalo = shopContact.phones[0]?.display || '';
    return {
      title: 'Măng Cụt Sấy Thăng Hoa GoodGood 100g | Giòn Xốp, Chua Thanh - Mộc Quả',
      meta: 'Măng cụt sấy thăng hoa GoodGood (Viza Food) túi 100g, múi trắng giòn xốp, chua ngọt thanh, không chất bảo quản. Freeship đơn từ {freeShipK}, giao nhanh TP.HCM.',
      hero: {
        eyebrow: 'MỘC QUẢ · ĐỒ ĂN VẶT TRÁI CÂY SẤY',
        title: 'Măng cụt sấy thăng hoa GoodGood – Túi 100g',
        priceLine: '/ túi 100g | Giao nhanh từ TP.HCM',
        note: '',
        bullets: [
          'Kết cấu sấy thăng hoa: Múi trắng giữ phom, giòn xốp rồi tan nhẹ, không dính tay như măng cụt tươi.',
          'Hương vị cân bằng: Chua thanh xen ngọt dịu đặc trưng, dễ ăn cùng trà, không ngấy.',
          'Nguyên túi chính hãng: Dòng GoodGood của Viza Food (túi vàng đỏ), không sang chiết ra hộp khác.',
          'Sát mốc freeship: {freeshipLine}',
        ],
      },
      sections: [
        {
          h: 'Ưu đãi & Chính sách giao hàng',
          offers: true,
          body: 'Giá túi lấy theo danh mục đang bán. Phí giao, mức miễn phí và chiết khấu theo đơn tính từ cài đặt của shop.',
        },
        {
          h: 'Gợi ý ghép combo',
          combos: true,
          body: 'Các combo dưới đây lấy tên, đường dẫn và mức tiết kiệm từ danh mục đang bán.',
        },
        {
          h: 'Hương vị & Trải nghiệm',
          body: 'Múi măng cụt sấy thăng hoa giữ được sắc trắng tự nhiên, cắn vào giòn xốp và tan nhanh trên đầu lưỡi. Vị chua dịu đặc trưng của măng cụt giúp đổi vị rõ rệt so với các món sấy ngọt đậm. Nếu bạn quen ăn ngọt gắt, có thể thử trước một múi để cảm nhận.',
        },
        {
          h: 'Từ trái chín đến túi sấy',
          body: 'Túi 100g thuộc dòng GoodGood của Viza Food (Mango Steen Dried). Quả được cấp đông và tách ẩm ở nhiệt độ thấp nên giữ được phom múi và hương tự nhiên, xuất xứ Product of Vietnam (Sản phẩm của Việt Nam). Mộc Quả giao nguyên túi hàn kín từ nhà sản xuất.',
        },
        {
          h: 'Thành phần & Thông tin nhãn',
          body: 'Trên bao bì ghi nhận các thông tin: 100% Natural, No Additives, Cholesterol Free, 100% Fresh Fruit và Halal. Trang không niêm yết bảng calo tổng hợp nên bạn có thể đối chiếu trực tiếp bảng thành phần trên túi khi nhận hàng. Sản phẩm không trộn lẫn trái cây khác.',
        },
        {
          h: 'Hạn dùng & Bảo quản',
          body: [
            'Hạn sử dụng in trực tiếp trên bao bì từng lô. Shop luôn ưu tiên giao lô mới.',
            'Để túi chưa mở ở nơi khô mát, tránh nắng. Vì đặc tính sấy thăng hoa hút ẩm nhanh, sau khi mở túi hàn kín bạn nên dùng ngay hoặc hết trong vòng 3 ngày.',
          ].join('\n\n'),
        },
        {
          h: 'Phù hợp với ai & Cách thưởng thức',
          body: 'Rất hợp cho tiệc trà chiều, tiếp khách ngày Tết hoặc làm món quà lạ miệng cho người ngại bóc vỏ măng cụt tươi. Túi 100g vừa vặn để nếm thử trước khi nâng cấp sang các combo quà tặng.',
        },
      ],
      faqs: [
        {
          q: 'Múi có giữ được màu trắng tự nhiên không?',
          a: 'Có, công nghệ sấy thăng hoa giúp giữ dáng và màu trắng nguyên bản của múi, không nhuộm màu.',
        },
        {
          q: 'Nhãn có cam kết phụ gia hay chứng nhận gì?',
          a: 'Bao bì ghi 100% Natural, No Additives, Cholesterol Free, 100% Fresh Fruit và Halal.',
        },
        {
          q: 'Phí giao hàng tính thế nào?',
          a: '{shipFaq}',
        },
      ],
      close: {
        h: 'Đặt măng cụt sấy thăng hoa GoodGood',
        body: `Mộc Quả, ${address}. Zalo ${zalo}. Nhắn để được tư vấn vị, hoặc chọn combo quà.`,
      },
    };
  },
  'xoai-say-deo-muoi-ot'(facts) {
    const address = shopContact.address;
    const zalo = shopContact.phones[0]?.display || '';
    const weight = String(facts?.weight || '100g').trim() || '100g';
    return {
      title: `Xoài Sấy Dẻo Muối Ớt Fresh & Healthy ${weight} | Chua Ngọt Cay Nhẹ - Mộc Quả`,
      meta: 'Xoài sấy dẻo muối ớt Fresh & Healthy (Viza Food) túi {weight} tại Mộc Quả. Dẻo mềm, mặn ngọt cay dịu, nguyên túi chính hãng. Freeship đơn từ {freeShipK}.',
      hero: {
        eyebrow: 'MỘC QUẢ · ĐỒ ĂN VẶT TRÁI CÂY SẤY',
        title: `Xoài sấy dẻo muối ớt Fresh & Healthy – Túi ${weight}`,
        priceLine: '/ túi {weight} | Giao nhanh từ TP.HCM',
        note: '',
        bullets: [
          'Vị bắt miệng: Xoài chín dẻo mềm hòa cùng lớp áo muối ớt mặn – ngọt – cay nhẹ, ăn một lát dễ muốn gắp thêm.',
          'Cay vừa, không đánh úp: Lớp gia vị bám đều trên lát xoài, không phải kiểu ớt bột rắc dày gây sốc vị.',
          'Nguyên túi Viza Food: Dòng Fresh & Healthy hàn kín, giữ trọn độ dẻo và màu sắc đặc trưng.',
          'Dễ ghép đơn freeship: {freeshipComboLine}',
        ],
      },
      sections: [
        {
          h: 'Ưu đãi & Chính sách giao hàng',
          offers: true,
          body: 'Giá túi lấy theo danh mục đang bán. Phí giao, mức miễn phí và chiết khấu theo đơn tính từ cài đặt của shop.',
        },
        {
          h: 'Gợi ý ghép combo',
          combos: true,
          body: 'Combo dưới đây lấy tên, đường dẫn và mức tiết kiệm từ danh mục đang bán. Combo 4 túi dùng túi xoài muối ớt Fresh & Healthy 100g.',
        },
        {
          h: 'Hương vị & Trải nghiệm',
          body: 'Khác với độ giòn xốp của trái sấy thăng hoa, xoài muối ớt chinh phục bằng độ dẻo dai vừa vặn. Vị chua ngọt của xoài chín mở màn, sau đó lớp muối ớt dậy lên mặn mà và cay dịu — đủ đã cho buổi tán gẫu mà vẫn dễ ăn cả với người không quá chịu cay.',
        },
        {
          h: 'Từ trái chín đến túi sấy',
          body: 'Dòng xoài muối ớt của Viza Food có các cỡ 100g, 200g và 500g; trang này là túi lẻ {weight}. Mẫu bao bì có thể là trắng đáy đỏ cam hoặc trắng đáy cam tùy lô nhưng cùng một hương vị. Mộc Quả giao nguyên túi hàn kín từ nhà sản xuất, không mở túi phối trộn hay sang chiết sang hũ.',
        },
        {
          h: 'Thành phần & Thông tin nhãn',
          body: 'Sản phẩm là xoài sấy dẻo áo muối ớt. Chi tiết thành phần và tỷ lệ được công bố trực tiếp trên bao bì từng túi — khi nhận hàng bạn chỉ cần xem mặt sau túi để đối chiếu đầy đủ.',
        },
        {
          h: 'Hạn dùng & Bảo quản',
          body: [
            'Hạn sử dụng in rõ trên bao bì từng lô. Shop luôn ưu tiên giao lô mới.',
            'Để túi chưa mở ở nơi khô mát, tránh nắng. Sau khi xé túi, nên dùng ngay hoặc hết trong vòng 3 ngày để lớp muối còn ráo và lát xoài giữ độ dẻo ngon.',
          ].join('\n\n'),
        },
        {
          h: 'Hợp với ai & Cách thưởng thức',
          body: [
            'Hợp nhất với hội mê món chua – mặn – cay nhẹ, nhóm bạn tụ tập xem phim, hoặc làm điểm nhấn vui mắt trong set quà hỗn hợp.',
            'Nếu chưa rõ khẩu vị cay của mình, hãy bắt đầu với túi 100g trước khi lên size lớn hoặc ghép combo.',
          ].join('\n\n'),
        },
      ],
      faqs: [
        {
          q: 'Độ cay có gắt không?',
          a: 'Mức cay ở dạng lớp áo mặn ngọt cay dịu, không phủ ớt bột dày. Nếu ăn cay kém, bạn có thể thử 1 túi 100g trước.',
        },
        {
          q: 'Khác gì xoài sấy dẻo thường?',
          a: 'Giữ cùng nền xoài sấy dẻo nhưng bổ sung lớp muối ớt đậm đà hơn bản nguyên vị.',
        },
        {
          q: 'Phí giao hàng tính thế nào?',
          a: '{shipPolicy}',
        },
      ],
      close: {
        h: 'Đặt xoài sấy dẻo muối ớt Fresh & Healthy',
        body: `Mộc Quả, ${address}. Zalo ${zalo}. Nhắn để được tư vấn vị, hoặc chọn combo.`,
      },
    };
  },
  'coc-say-deo-muoi-ot-goodgood'(facts) {
    const address = shopContact.address;
    const zalo = shopContact.phones[0]?.display || '';
    const raw = String(facts?.weight || '100g').trim() || '100g';
    const grams = (raw.match(/(\d+)\s*g/i) || [])[1] || '100';
    const pack = /đỏ/i.test(raw) ? 'túi đỏ' : /xanh/i.test(raw) ? 'túi xanh' : 'túi';
    const size = `${grams}g`;
    return {
      title: `Cóc Sấy Dẻo Muối Ớt GoodGood ${size} | Chua Thanh, Giòn Sần - Mộc Quả`,
      meta: `Cóc sấy dẻo muối ớt GoodGood (Viza Food) túi ${size}, chua thanh, sần sật, cay nhẹ dễ ăn. Freeship đơn từ {freeShipK}, giao nhanh từ TP.HCM.`,
      hero: {
        eyebrow: 'MỘC QUẢ · ĐỒ ĂN VẶT TRÁI CÂY SẤY',
        title: `Cóc sấy dẻo muối ớt GoodGood – Túi ${size}`,
        priceLine: `/ ${pack} ${size} | Giao từ TP.HCM`,
        note: '',
        bullets: [
          'Chua tỉnh vị, sần sật đã miệng: Vị chua thanh là chủ đạo, ít ngọt, dẻo vừa mà vẫn giữ độ sần của thịt cóc.',
          'Cay dịu dễ chiều: Áo muối ớt mặn cay vừa phải, hợp cả người thích ăn vặt chua cay nhẹ.',
          'Nguyên túi chính hãng: Dòng GoodGood của Viza Food (Dried Ambarella), hàn kín, không sang chiết.',
          'Dễ ghép đơn freeship: Mua thêm {remaining} để đạt đơn {freeShip} miễn phí giao hàng.',
        ],
      },
      sections: [
        {
          h: 'Ưu đãi & phí giao',
          offers: true,
          combos: true,
          body: 'Giá túi lấy theo danh mục đang bán. Phí giao, mức miễn phí và chiết khấu theo đơn tính từ cài đặt của shop. Combo gợi ý lấy tên, đường dẫn và mức tiết kiệm từ danh mục đang bán.',
        },
        {
          h: 'Hương vị & trải nghiệm',
          body: 'Mở túi là dậy vị chua thanh đúng chất cóc, cắn vào dẻo ráo và sần sật chứ không mềm nhũn. Hợp để đổi gió giữa những món sấy ngọt, nhâm nhi lúc làm việc, học bài hay đi đường xa.',
        },
        {
          h: 'Quy cách & thành phần',
          body: [
            `Quy cách: ${pack} ${size} nguyên bản từ nhà sản xuất. Dòng cóc muối ớt GoodGood còn có bản túi xanh 80g và túi đỏ 100g tùy quy cách.`,
            'Thông tin nhãn: Bao bì ghi nhận Natural Guaranteed 100%, No Cholesterol, Fresh Fruit. Chi tiết thành phần và hạn dùng in trực tiếp trên từng túi; shop không tẩm ướp thêm.',
          ].join('\n\n'),
        },
        {
          h: 'Bảo quản',
          body: 'Để nơi khô mát, tránh nắng. Sau khi mở túi, nên dùng ngay hoặc hết trong 3 ngày để giữ độ giòn sần và lớp áo muối ớt.',
        },
        {
          h: 'Hợp với ai',
          body: 'Người mê vị chua mặn cay kiểu ăn vặt tuổi thơ, muốn thử 1 túi nhỏ trước khi lên size lớn hoặc ghép thêm combo vị chua cay.',
        },
      ],
      faqs: [
        {
          q: 'Túi xanh 80g và túi đỏ 100g có khác vị không?',
          a: 'Cùng dòng cóc muối ớt GoodGood, khác quy cách đóng gói; thông tin chi tiết xem trên bao bì từng túi.',
        },
        {
          q: 'Bao bì có ghi Halal không?',
          a: 'Không, nhãn cóc ghi Natural Guaranteed 100%, No Cholesterol, Fresh Fruit.',
        },
        {
          q: 'Phí giao thế nào?',
          a: '{shipFaq}',
        },
      ],
      close: {
        h: 'Đặt cóc sấy dẻo muối ớt GoodGood',
        body: `Mộc Quả trái cây sấy · ${address} · Zalo ${zalo}`,
      },
    };
  },
  'sau-rieng-say-thang-hoa-yummy'(facts) {
    const address = shopContact.address;
    const zalo = shopContact.phones[0]?.display || '';
    const weight = String(facts?.weight || '105g').trim() || '105g';
    return {
      title: `Sầu Riêng Sấy Thăng Hoa Yummy ${weight} | Giòn Xốp Tan Nhẹ - Mộc Quả`,
      meta: 'Sầu riêng sấy thăng hoa Yummy (Viza Food) túi {weight}, múi vàng giòn xốp tan nhanh, béo ngọt dịu mùi. Freeship đơn từ {freeShipK}, giao nhanh TP.HCM.',
      hero: {
        eyebrow: 'MỘC QUẢ · ĐỒ ĂN VẶT TRÁI CÂY SẤY',
        title: `Sầu riêng sấy thăng hoa Yummy – Túi ${weight}`,
        priceLine: '/ túi {weight} | Giao từ TP.HCM',
        note: '',
        bullets: [
          'Giòn xốp tan nhẹ: Sấy thăng hoa giữ phom múi vàng, cắn vào xốp ráo, không dính tay.',
          'Béo ngọt, mùi dịu: Hương sầu riêng chín rõ nét nhưng bớt nồng hơn trái tươi, dễ ăn trong phòng máy lạnh.',
          'Nguyên túi chính hãng: Dòng Yummy của Viza Food, hàn kín, không sang chiết.',
          'Sát mốc freeship: Thêm {remaining} (hoặc ghép combo) là đạt đơn {freeShip} miễn phí giao.',
        ],
      },
      sections: [
        {
          h: 'Ưu đãi & phí giao',
          offers: true,
          combos: true,
          body: 'Giá túi lấy theo danh mục đang bán. Phí giao, mức miễn phí và chiết khấu theo đơn tính từ cài đặt của shop. Combo gợi ý lấy tên, đường dẫn và mức tiết kiệm từ danh mục đang bán.',
        },
        {
          h: 'Hương vị & trải nghiệm',
          body: 'Mở túi là thấy múi vàng khô ráo, vị béo ngọt lan chậm và tan gọn trên đầu lưỡi. Khác với sầu riêng sấy giòn thường, dòng sấy thăng hoa nhẹ nhàng hơn cho buổi trà chiều hay những lúc thèm sầu riêng mà ngại bổ trái.',
        },
        {
          h: 'Quy cách & thành phần',
          body: [
            'Quy cách: Túi {weight} nguyên bản từ nhà sản xuất, không trộn thêm múi khác.',
            'Thông tin nhãn: Chi tiết thành phần và hạn dùng in trực tiếp trên mặt sau túi. Mộc Quả bán nguyên túi, không tẩm ướp thêm tại shop.',
          ].join('\n\n'),
        },
        {
          h: 'Bảo quản',
          body: 'Để túi chưa mở ở nơi khô mát, tránh nắng. Sau khi mở, nên dùng ngay hoặc hết trong 3 ngày. Sấy thăng hoa hút ẩm nhanh nên đừng để hở lâu.',
        },
        {
          h: 'Hợp với ai',
          body: 'Người mê sầu riêng muốn đổi sang kết cấu xốp tan, cần món gọn nhẹ mang đi chơi hoặc làm quà biếu kèm combo.',
        },
      ],
      faqs: [
        {
          q: 'Mùi có nồng như sầu riêng tươi không?',
          a: 'Vẫn là mùi sầu riêng chín nhưng dịu hơn, dễ ăn trong không gian kín.',
        },
        {
          q: 'Xem thành phần và hạn dùng ở đâu?',
          a: 'Có sẵn trên bao bì từng túi khi nhận hàng. Shop luôn ưu tiên lô mới.',
        },
        {
          q: 'Phí giao thế nào?',
          a: '{shipFaq}',
        },
      ],
      close: {
        h: 'Đặt sầu riêng sấy thăng hoa Yummy',
        body: `Mộc Quả trái cây sấy · ${address} · Zalo ${zalo}`,
      },
    };
  },
  'sau-rieng-say-thang-hoa-cheers'(facts) {
    const address = shopContact.address;
    const zalo = shopContact.phones[0]?.display || '';
    const weight = String(facts?.weight || '105g').trim() || '105g';
    return {
      title: `Sầu Riêng Sấy Thăng Hoa Cheers+ ${weight} | Giòn Xốp, 3 Gói Nhỏ - Mộc Quả`,
      meta: 'Sầu riêng sấy thăng hoa Cheers+ (Viza Food) túi {weight}, 100% sầu riêng tươi, bên trong 3 gói nhỏ. Freeship đơn từ {freeShipK}, giao nhanh TP.HCM.',
      hero: {
        eyebrow: 'MỘC QUẢ · ĐỒ ĂN VẶT TRÁI CÂY SẤY',
        title: `Sầu riêng sấy thăng hoa Cheers+ – Túi ${weight}`,
        priceLine: '/ túi {weight} | Giao từ TP.HCM',
        note: '',
        bullets: [
          'Giòn xốp, béo ngọt: Múi sầu riêng chín sấy thăng hoa, cắn vào xốp và tan, vị béo rõ.',
          'Chia sẵn 3 gói nhỏ: Nhãn ghi 3 pack inside, mở gói nào ăn gói đó, phần còn lại vẫn kín.',
          'Nguyên túi chính hãng: Nhãn ghi 100% sầu riêng tươi, Natural Guaranteed 100% và Halal. Mộc Quả không sang chiết.',
          'Ghép đơn cho gần mốc freeship: {freeshipComboLine}',
        ],
      },
      sections: [
        offerSection(),
        {
          h: 'Hương vị & trải nghiệm',
          body: 'Mở một gói nhỏ là thấy múi vàng khô, giòn xốp và béo ngọt của sầu riêng chín. Mùi thơm vừa phải, không phải trái tươi bổ giữa phòng. Ăn trực tiếp được; nhãn còn gợi ý dùng làm nguyên liệu cho kem và bánh trái cây.',
        },
        {
          h: 'Quy cách & thành phần',
          body: [
            'Quy cách: Túi {weight}, bên trong 3 gói nhỏ. Mặt trước ghi Vacuum Freeze Dried Durian, Sầu riêng sấy thăng hoa.',
            'Thành phần trên nhãn: 100% sầu riêng tươi. Bao bì còn ghi Natural Guaranteed 100%, Production technology Japan và Halal. Nhà sản xuất: Công ty Cổ phần Vi Za Food, TP. Thủ Đức, TP. Hồ Chí Minh. Hạn dùng in trên bao bì.',
          ].join('\n\n'),
        },
        keepSection(true),
        {
          h: 'Hợp với ai',
          body: 'Hợp người muốn sầu riêng thăng hoa đọc được thành phần một dòng, và thích chia gói nhỏ để khỏi mở cả túi một lần.',
        },
      ],
      faqs: [
        { q: 'Trong túi có mấy gói?', a: 'Nhãn ghi 3 pack inside: một túi lớn, bên trong 3 gói nhỏ.' },
        { q: 'Thành phần có gì ngoài sầu riêng?', a: 'Nhãn ghi 100% sầu riêng tươi. Mộc Quả bán nguyên túi, không tẩm thêm tại shop.' },
        shipFaq(),
      ],
      close: closeBlock('Đặt sầu riêng sấy thăng hoa Cheers+', address, zalo),
    };
  },
  'xoai-say-deo'(facts) {
    const address = shopContact.address;
    const zalo = shopContact.phones[0]?.display || '';
    const weight = String(facts?.weight || '200g').trim() || '200g';
    return {
      title: `Xoài Sấy Dẻo Fresh & Healthy ${weight} | Chua Ngọt, Dẻo Mềm - Mộc Quả`,
      meta: 'Xoài sấy dẻo Fresh & Healthy (Viza Food) túi {weight}, lát vàng dẻo, chua ngọt hài hòa. Freeship đơn từ {freeShipK}, giao nhanh TP.HCM.',
      hero: {
        eyebrow: 'MỘC QUẢ · ĐỒ ĂN VẶT TRÁI CÂY SẤY',
        title: `Xoài sấy dẻo Fresh & Healthy – Túi ${weight}`,
        priceLine: '/ túi {weight} | Giao từ TP.HCM',
        note: '',
        bullets: [
          'Dẻo mềm, không phải thăng hoa: Lát xoài chín sấy dẻo, cầm thấy dai nhẹ, không giòn xốp.',
          'Chua ngọt hài hòa: Ngọt trước, chua nhẹ sau, ăn từng lát thì rõ vị xoài chín.',
          'Nguyên túi chính hãng: Dòng Fresh & Healthy của Viza Food. Nhiều mẫu bao bì, cùng một loại xoài, cùng khối lượng thì cùng giá.',
          'Ghép đơn cho gần mốc freeship: {freeshipComboLine}',
        ],
      },
      sections: [
        offerSection(),
        {
          h: 'Hương vị & trải nghiệm',
          body: 'Lát xoài vàng, dẻo mềm, chua ngọt nằm cân. Đây là sấy dẻo nên không giòn tan như trái thăng hoa. Ăn từng lát với trà, hoặc để dành nhâm nhi giữa giờ.',
        },
        {
          h: 'Quy cách & thành phần',
          body: [
            'Quy cách: Túi {weight}. Dòng này có các cỡ 100g, 200g, 300g và 500g. Bao bì có thể là xanh lá, đáy xanh, kem đáy vàng, trắng trong hoặc hồng cam tùy mẫu; bên trong cùng một loại xoài sấy dẻo.',
            'Thành phần chi tiết in trên bao bì từng túi. Mộc Quả bán nguyên túi, không sang chiết và không trộn lát từ túi khác.',
          ].join('\n\n'),
        },
        keepSection(false),
        {
          h: 'Hợp với ai',
          body: 'Hợp người thích xoài dẻo chua ngọt, chưa cần vị muối ớt. Túi nhỏ vừa ăn vặt; túi lớn hơn để cả nhà cùng ăn.',
        },
      ],
      faqs: [
        { q: 'Đổi màu túi có đổi vị không?', a: 'Không. Cùng khối lượng thì cùng giá, bên trong cùng một loại xoài sấy dẻo. Khác nhau ở mẫu bao bì.' },
        { q: 'Đây có phải xoài thăng hoa không?', a: 'Không. Đây là xoài sấy dẻo, lát mềm. Xoài thăng hoa là món khác, giòn xốp.' },
        shipFaq(),
      ],
      close: closeBlock('Đặt xoài sấy dẻo Fresh & Healthy', address, zalo),
    };
  },
  'thom-say-deo'(facts) {
    const address = shopContact.address;
    const zalo = shopContact.phones[0]?.display || '';
    const weight = String(facts?.weight || '80g').trim() || '80g';
    return {
      title: `Thơm Sấy Dẻo ${weight} | Chua Ngọt Thanh, Gói Nhỏ - Mộc Quả`,
      meta: 'Thơm (dứa) sấy dẻo túi {weight}, khoanh chua ngọt thanh, gói nhỏ dễ bỏ túi. Freeship đơn từ {freeShipK}, giao nhanh TP.HCM.',
      hero: {
        eyebrow: 'MỘC QUẢ · ĐỒ ĂN VẶT TRÁI CÂY SẤY',
        title: `Thơm (dứa) sấy dẻo – Gói ${weight}`,
        priceLine: '/ gói {weight} | Giao từ TP.HCM',
        note: '',
        bullets: [
          'Khoanh dẻo, chua ngọt thanh: Thơm chín cắt khoanh rồi sấy dẻo, vị thanh hơn xoài dẻo thường.',
          'Không muối ớt: Vị chua ngọt của thơm, không mặn cay.',
          'Nguyên gói: Gói nhỏ, Mộc Quả giao nguyên bao bì, không xắt lại.',
          'Ghép đơn cho gần mốc freeship: {freeshipComboLine}',
        ],
      },
      sections: [
        offerSection(),
        {
          h: 'Hương vị & trải nghiệm',
          body: 'Khoanh thơm dẻo, chua ngọt thanh, thơm mùi dứa chín. Không giòn rụm và không xốp tan như sấy thăng hoa. Một khoanh là đủ để biết miệng mình có hợp không.',
        },
        {
          h: 'Quy cách & thành phần',
          body: [
            'Quy cách: Gói {weight}. Trang gọi thơm, tức dứa. Nhãn danh mục gắn dòng GoodGood của Viza Food.',
            'Thành phần và hạn dùng in trên bao bì. Khi nhận hàng, bạn đọc mặt sau gói để đối chiếu.',
          ].join('\n\n'),
        },
        keepSection(false),
        {
          h: 'Hợp với ai',
          body: 'Hợp người muốn thử thơm sấy dẻo bằng một gói nhỏ, bỏ túi đi học đi làm, hoặc làm quà vặt chua ngọt thanh.',
        },
      ],
      faqs: [
        { q: 'Thơm hay dứa?', a: 'Cùng một trái. Trang gọi thơm (dứa) sấy dẻo.' },
        { q: 'Gói này có muối ớt không?', a: 'Không. Đây là thơm sấy dẻo nguyên vị, chua ngọt thanh.' },
        shipFaq(),
      ],
      close: closeBlock('Đặt thơm sấy dẻo', address, zalo),
    };
  },
  'vz-mix-cb-xmi'(facts) {
    const address = shopContact.address;
    const zalo = shopContact.phones[0]?.display || '';
    const weight = String(facts?.weight || '300g + 200g').trim() || '300g + 200g';
    return {
      title: 'Combo Mít Thái Sấy Giòn + Xoài Dẻo Fresh & Healthy | Giòn Gặp Dẻo - Mộc Quả',
      meta: 'Combo mít Thái sấy giòn Fresh & Healthy 300g và xoài sấy dẻo Fresh & Healthy 200g, hai túi riêng. Freeship đơn từ {freeShipK}, giao nhanh TP.HCM.',
      hero: {
        eyebrow: 'MỘC QUẢ · ĐỒ ĂN VẶT TRÁI CÂY SẤY',
        title: 'Combo mít Thái sấy giòn + xoài sấy dẻo Fresh & Healthy',
        priceLine: `/ ${weight} | Giao từ TP.HCM`,
        note: 'Hai túi riêng, không trộn chung',
        bullets: [
          'Giòn một túi, dẻo một túi: Mít Thái sấy giòn Fresh & Healthy và xoài sấy dẻo nguyên vị.',
          'Hai cách sấy khác nhau: Mít giòn rụm, xoài dẻo chua ngọt, không muối ớt.',
          'Nguyên túi Fresh & Healthy: Mỗi túi đóng riêng từ nhà sản xuất. Mít giao mẫu bao bì mới.',
          'Mốc freeship: {freeshipComboLine}',
        ],
      },
      sections: [
        offerSection('Combo đóng thành từng túi riêng. Mức tiết kiệm tính từ giá lẻ đang bán. Muốn ăn thử trước, mở túi lẻ bên dưới.'),
        {
          h: 'Hương vị & trải nghiệm',
          body: 'Mít Thái sấy giòn vàng, thơm mít chín, cắn có tiếng nhẹ. Xoài dẻo mềm, chua ngọt, không muối ớt. Đổi thứ tự cũng nhận ra từng món, vì hai túi để riêng.',
        },
        {
          h: 'Quy cách & thành phần',
          body: [
            'Quy cách: {weight}. Một túi Mít Thái sấy giòn Fresh & Healthy 300g và một túi xoài sấy dẻo Fresh & Healthy 200g, túi vàng.',
            'Hai túi nguyên bản, không sang chiết chung. Thành phần và hạn dùng xem trên từng túi.',
          ].join('\n\n'),
        },
        keepSection(false),
        {
          h: 'Hợp với ai',
          body: 'Hợp người muốn cả miếng giòn và lát dẻo trong một lần mua, chưa cần muối ớt hay sầu riêng.',
        },
      ],
      faqs: [
        { q: 'Xoài trong combo có muối ớt không?', a: 'Không. Đây là xoài sấy dẻo Fresh & Healthy nguyên vị, đi với mít Thái sấy giòn.' },
        { q: 'Hai món có trộn một túi không?', a: 'Không. Combo là hai túi nguyên, mỗi túi một vị.' },
        shipFaq(),
      ],
      close: closeBlock('Đặt combo mít và xoài Fresh & Healthy', address, zalo),
    };
  },
  'vz-mix-cb-ymmc'(facts) {
    const address = shopContact.address;
    const zalo = shopContact.phones[0]?.display || '';
    const weight = String(facts?.weight || '105g + 100g').trim() || '105g + 100g';
    return {
      title: 'Combo Sầu Riêng Yummy + Măng Cụt GoodGood | Hai Túi Thăng Hoa - Mộc Quả',
      meta: 'Combo sầu riêng thăng hoa Yummy 105g và măng cụt thăng hoa GoodGood 100g, hai túi riêng. Freeship đơn từ {freeShipK}, giao nhanh TP.HCM.',
      hero: {
        eyebrow: 'MỘC QUẢ · ĐỒ ĂN VẶT TRÁI CÂY SẤY',
        title: 'Combo sầu riêng thăng hoa Yummy + măng cụt thăng hoa GoodGood',
        priceLine: `/ ${weight} | Giao từ TP.HCM`,
        note: 'Hai túi riêng, không trộn múi',
        bullets: [
          'Béo một túi, thanh một túi: Yummy là sầu riêng béo ngọt. GoodGood là măng cụt chua ngọt thanh.',
          'Cùng sấy thăng hoa, khác vị: Múi vàng và múi trắng để riêng, không trộn.',
          'Nguyên túi chính hãng: Hai túi hàn kín từ nhà sản xuất, không sang chiết.',
          'Mốc freeship: {freeshipComboLine}',
        ],
      },
      sections: [
        offerSection('Combo đã gồm hai túi. Mức tiết kiệm tính từ giá lẻ đang bán.'),
        {
          h: 'Hương vị & trải nghiệm',
          body: 'Sầu riêng Yummy giòn xốp, béo ngọt, vàng, mùi dịu hơn trái tươi. Măng cụt GoodGood trắng, xốp, chua ngọt thanh, không béo. Ăn xen thì đỡ ngấy, nhưng không phải một mùi chung.',
        },
        {
          h: 'Quy cách & thành phần',
          body: [
            'Quy cách {weight} gồm hai túi nguyên bản đóng gói riêng: một túi sầu riêng sấy thăng hoa Yummy 105g và một túi măng cụt sấy thăng hoa GoodGood 100g. Cả hai đều sấy thăng hoa từ nhà sản xuất, không trộn múi vàng với múi trắng.',
            'Mỗi túi trong combo có bao bì và thông tin riêng của từng dòng. Măng cụt sấy thăng hoa GoodGood theo thông tin nhãn sản phẩm được ghi nhận có 100% Natural, No Additives, Cholesterol Free, 100% Fresh Fruit và Halal. Sầu riêng sấy thăng hoa Yummy công bố chi tiết thành phần và thông số dinh dưỡng trực tiếp trên bao bì túi. Combo không gộp chung thành bảng dinh dưỡng tổng hợp. Khi nhận hàng, bạn chỉ cần đối chiếu trực tiếp trên từng túi để yên tâm sử dụng hoặc làm quà biếu.',
            'Nếu còn phân vân, anh/chị có thể [[Thử túi lẻ Sầu riêng sấy thăng hoa Yummy|/san-pham/sau-rieng-say-thang-hoa-yummy]] hoặc nhắn Zalo [[zalo]].',
          ].join('\n\n'),
        },
        keepSection(true),
        {
          h: 'Hợp với ai',
          body: 'Hợp người muốn thử sầu riêng thăng hoa lẫn măng cụt mà chưa muốn lấy nhiều túi lẻ.',
        },
      ],
      faqs: [
        { q: 'Hai túi có trộn chung hay đóng gói riêng?', a: 'Đóng gói riêng 2 túi nguyên bản (Yummy 105g và GoodGood 100g), không trộn múi vàng với múi trắng.' },
        { q: 'Hạn dùng của hai túi có giống nhau không?', a: 'Mỗi túi in hạn sử dụng riêng trên bao bì tùy theo từng lô. Mộc Quả luôn ưu tiên giao lô mới.' },
        shipFaq(),
      ],
      close: closeBlock('Đặt combo Yummy và măng cụt', address, zalo),
    };
  },
  'vz-mix-cb3-thang-hoa'(facts) {
    const address = shopContact.address;
    const zalo = shopContact.phones[0]?.display || '';
    const weight = String(facts?.weight || '100g + 105g + 100g').trim() || '100g + 105g + 100g';
    return {
      title: 'Combo Quà 3 Vị Sấy Thăng Hoa | Măng Cụt + Sầu Riêng + Xoài - Mộc Quả',
      meta: 'Combo quà 3 vị sấy thăng hoa: măng cụt GoodGood 100g, sầu riêng Yummy 105g và xoài Cheers+ 100g, ba túi riêng. Freeship đơn từ {freeShipK}, giao nhanh TP.HCM.',
      hero: {
        eyebrow: 'MỘC QUẢ · ĐỒ ĂN VẶT TRÁI CÂY SẤY',
        title: 'Combo quà 3 vị sấy thăng hoa: măng cụt + sầu riêng + xoài',
        priceLine: `/ ${weight} | Giao từ TP.HCM`,
        note: 'Ba túi riêng, mỗi túi một vị',
        bullets: [
          'Ba vị, ba sắc: Măng cụt trắng chua ngọt thanh, sầu riêng vàng béo ngọt, xoài vàng thơm ngọt dịu.',
          'Cùng sấy thăng hoa: Cả ba túi giòn xốp, tan nhẹ, giữ màu quả chín.',
          'Nguyên túi chính hãng: Ba túi hàn kín từ nhà sản xuất, không sang chiết, không trộn chung.',
          'Mốc freeship: {freeshipComboLine}',
        ],
      },
      sections: [
        offerSection('Combo đã gồm ba túi. Mức tiết kiệm tính từ giá lẻ đang bán.'),
        {
          h: 'Hương vị & trải nghiệm',
          body: 'Măng cụt GoodGood xốp, chua ngọt thanh. Sầu riêng Yummy giòn xốp, béo ngọt, mùi dịu hơn trái tươi. Xoài Cheers+ giòn tan, thơm xoài. Đổi vị giữa ba túi thì mỗi miếng lại một cảm giác khác, mà túi nào vẫn giữ đúng vị của túi đó.',
        },
        {
          h: 'Quy cách & thành phần',
          body: [
            'Quy cách {weight} gồm ba túi nguyên bản đóng gói riêng: một túi măng cụt sấy thăng hoa GoodGood 100g, một túi sầu riêng sấy thăng hoa Yummy 105g và một túi xoài sấy thăng hoa Cheers+ 100g. Cả ba đều sấy thăng hoa từ nhà sản xuất, không trộn chung một túi.',
            'Mỗi túi có bao bì và thông tin riêng của từng dòng. Thành phần và hạn dùng in trên từng túi. Combo không gộp chung thành bảng dinh dưỡng tổng hợp. Khi nhận hàng, bạn chỉ cần đối chiếu trực tiếp trên từng túi để yên tâm dùng hoặc làm quà biếu.',
            'Nếu còn phân vân, anh/chị có thể mở túi lẻ bên dưới hoặc nhắn Zalo [[zalo]].',
          ].join('\n\n'),
        },
        keepSection(true),
        {
          h: 'Hợp với ai',
          body: 'Hợp người muốn tặng một phần quà đủ ba vị thăng hoa, hoặc muốn thử cả măng cụt, sầu riêng và xoài mà chưa cần mua nhiều túi lẻ.',
        },
      ],
      faqs: [
        { q: 'Ba vị có trộn chung một túi không?', a: 'Không. Combo là ba túi nguyên bản đóng gói riêng: măng cụt GoodGood 100g, sầu riêng Yummy 105g và xoài Cheers+ 100g.' },
        { q: 'Hạn dùng của ba túi có giống nhau không?', a: 'Mỗi túi in hạn sử dụng riêng trên bao bì tùy theo từng lô. Mộc Quả luôn ưu tiên giao lô mới.' },
        shipFaq(),
      ],
      close: closeBlock('Đặt combo quà 3 vị sấy thăng hoa', address, zalo),
    };
  },
  'vz-mix-cb-ch-mit'(facts) {
    const address = shopContact.address;
    const zalo = shopContact.phones[0]?.display || '';
    const weight = String(facts?.weight || '105g + 300g').trim() || '105g + 300g';
    return {
      title: 'Combo Sầu Riêng Cheers+ + Mít Thái Sấy Giòn | Béo Gặp Giòn - Mộc Quả',
      meta: 'Combo sầu riêng thăng hoa Cheers+ 105g và mít Thái sấy giòn Fresh & Healthy 300g, hai túi riêng. Freeship đơn từ {freeShipK}, giao nhanh TP.HCM.',
      hero: {
        eyebrow: 'MỘC QUẢ · ĐỒ ĂN VẶT TRÁI CÂY SẤY',
        title: 'Combo sầu riêng thăng hoa Cheers+ + mít Thái sấy giòn',
        priceLine: `/ ${weight} | Giao từ TP.HCM`,
        note: 'Hai túi riêng, không trộn chung',
        bullets: [
          'Béo tan gặp giòn thơm: Cheers+ sấy thăng hoa, mít Thái sấy giòn Fresh & Healthy.',
          'Hai cách làm khác nhau: Sầu riêng xốp tan. Mít giòn rụm, không phải sấy thăng hoa.',
          'Nguyên túi: Cheers+ 105g có 3 gói nhỏ. Mít giao mẫu bao bì mới 300g.',
          'Mốc freeship: {freeshipComboLine}',
        ],
      },
      sections: [
        offerSection('Combo đóng thành từng túi riêng. Mức tiết kiệm tính từ giá lẻ đang bán. Muốn ăn thử trước, mở túi lẻ bên dưới.'),
        {
          h: 'Hương vị & trải nghiệm',
          body: 'Sầu riêng Cheers+ giòn xốp, béo ngọt, nhãn ghi 100% sầu riêng tươi. Mít Thái sấy giòn vàng, thơm mít chín. Ăn sầu riêng trước thì mít sau như một nhịp nghỉ. Túi mít vẫn đứng riêng.',
        },
        {
          h: 'Quy cách & thành phần',
          body: [
            'Quy cách: {weight}. Một túi sầu riêng sấy thăng hoa Cheers+ 105g và một túi Mít Thái sấy giòn Fresh & Healthy 300g.',
            'Thành phần sầu riêng Cheers+ trên nhãn là 100% sầu riêng tươi. Túi mít xem thành phần trên bao bì của túi đó. Hai túi nguyên bản, không sang chiết chung. Hạn dùng in trên từng túi.',
          ].join('\n\n'),
        },
        keepSection(true),
        {
          h: 'Hợp với ai',
          body: 'Hợp người muốn thử cả sầu riêng thăng hoa và mít Thái sấy giòn mà chưa chắc túi nào hợp hơn.',
        },
      ],
      faqs: [
        { q: 'Hai món có trộn một túi không?', a: 'Không. Combo là hai túi nguyên: Cheers+ 105g và mít Thái sấy giòn 300g.' },
        { q: 'Mít có phải sấy thăng hoa không?', a: 'Không. Mít là sấy giòn. Sầu riêng Cheers+ mới là sấy thăng hoa.' },
        shipFaq(),
      ],
      close: closeBlock('Đặt combo Cheers+ và mít', address, zalo),
    };
  },
};

function offerSection(body = 'Giá lấy theo danh mục đang bán. Phí giao, mức miễn phí và chiết khấu theo đơn tính từ cài đặt của shop. Combo gợi ý lấy tên, đường dẫn và mức tiết kiệm từ danh mục đang bán.') {
  return { h: 'Ưu đãi & phí giao', offers: true, combos: true, body };
}

function keepSection(freezeDry) {
  return {
    h: 'Bảo quản',
    body: freezeDry
      ? 'Để túi chưa mở ở nơi khô mát, tránh nắng. Túi hàn kín. Sau khi mở, nên dùng ngay hoặc hết trong 3 ngày. Sấy thăng hoa hút ẩm nhanh nên đừng để hở lâu.'
      : 'Để túi chưa mở ở nơi khô mát, tránh nắng. Túi hàn kín. Sau khi mở, nên dùng ngay hoặc hết trong 3 ngày.',
  };
}

function shipFaq() {
  return { q: 'Phí giao thế nào?', a: '{shipFaq}' };
}

function closeBlock(h, address, zalo) {
  return { h, body: `Mộc Quả trái cây sấy · ${address} · Zalo ${zalo}` };
}

function gramOf(weight) {
  const match = String(weight || '').match(/(\d+)\s*g/i);
  return match ? Number(match[1]) : 0;
}

export function ban4Document(facts) {
  const build = BAN4[facts?.id];
  return build ? build(facts) : null;
}

export function ban4Ids() {
  return Object.keys(BAN4);
}

export function hasBan4(productId) {
  return Object.prototype.hasOwnProperty.call(BAN4, productId);
}

// Chỉ chỉnh khoảng trắng và dấu câu khi hiển thị; chữ anh đã lưu giữ nguyên.
export function tidyFill(raw) {
  return String(raw || '').trim().split(/(https?:\/\/\S+|\[\[[^\]]*\]\])/g).map((part, index) => {
    if (index % 2 === 1) return part;
    return part
      .replace(/[^\S\n]+/g, ' ')
      .replace(/(?<![\p{L}\p{N}])tp(?![\p{L}\p{N}])/giu, 'TP')
      .replace(/ +([,;!?])/g, '$1')
      .replace(/(\p{L})([,;!?])(?=\p{L})/gu, '$1$2 ')
      .replace(/(?<![\p{L}\p{N}\-/])(\d+)(?: +-+ *| *- +)(\d+)(?![\p{L}\p{N}\-/])/gu, '$1–$2');
  }).join('');
}

const FILL_LABELS = {
  [PROMPTS.ship]: 'Thời gian giao hàng',
  [PROMPTS.pack]: 'Đóng gói',
};

export function applyBan4Fills(doc, fills, { showMarks = false } = {}) {
  if (!doc) return doc;
  const map = fills && typeof fills === 'object' ? fills : {};
  const rendered = {};
  for (const [key, value] of Object.entries(map)) {
    const text = tidyFill(value);
    if (text) rendered[key] = /[\p{L}\p{N}]$/u.test(text) ? text + '.' : text;
  }
  const prepare = (text) => {
    if (typeof text !== 'string') return text;
    return text.split('\n').map((line) => {
      const whole = line.trim().match(/^\(Anh điền:\s*([^)]+?)\)$/);
      const key = whole?.[1].trim();
      if (key && FILL_LABELS[key] && (rendered[key] || showMarks)) {
        return FILL_LABELS[key] + ': ' + line.trim();
      }
      return line;
    }).join('\n');
  };
  return applyPlaceholders({
    ...doc,
    sections: (doc.sections || []).map((section) => ({
      ...section,
      body: prepare(section.body),
      items: Array.isArray(section.items) ? section.items.map(prepare) : section.items,
    })),
    faqs: (doc.faqs || []).map((item) => ({ ...item, a: prepare(item.a) })),
  }, rendered, { showMarks });
}

export function applyBan4Tokens(doc, ctx) {
  if (!doc) return doc;
  const swap = (text) => fill(text, ctx);
  return {
    ...doc,
    meta: swap(doc.meta),
    hero: doc.hero ? {
      ...doc.hero,
      priceLine: swap(doc.hero.priceLine),
      bullets: (doc.hero.bullets || []).map((line) => swap(line)),
    } : doc.hero,
    sections: (doc.sections || []).map((section) => ({
      ...section,
      body: swap(section.body),
      items: Array.isArray(section.items) ? section.items.map((line) => swap(line)) : section.items,
    })),
    faqs: (doc.faqs || []).map((item) => ({ ...item, q: item.q, a: swap(item.a) })),
    close: doc.close ? { ...doc.close, h: swap(doc.close.h), body: swap(doc.close.body) } : doc.close,
  };
}

export function filledFaqs(faqs) {
  return (faqs || []).filter((item) => {
    const answer = String(item?.a || '').trim();
    return item?.q && answer && !/Anh điền/.test(answer);
  });
}

function paras(text) {
  return String(text || '').split(/\n+/).map((line) => line.trim()).filter(Boolean);
}

function actions(ctx, { repeat = false } = {}) {
  const esc = ctx.esc;
  const label = ctx.oos ? 'Hết hàng' : 'Thêm vào giỏ';
  const id = repeat ? '' : ' id="land-add"';
  return `<div class="land__actions land4__actions">
    <a class="btn land__zalo" href="${esc(ctx.zalo)}" target="_blank" rel="noopener">Mua ngay qua Zalo</a>
    <button class="btn btn--ghost" type="button"${id} data-add data-sku="${esc(ctx.sku)}"${ctx.oos ? ' disabled' : ''}>${label}</button>
  </div>`;
}

function fill(text, ctx) {
  return String(text || '')
    .replaceAll('{price}', ctx.priceLabel || '')
    .replaceAll('{freeShip}', ctx.freeShipLabel || '')
    .replaceAll('{freeShipK}', ctx.freeShipK || '')
    .replaceAll('{shipFee}', ctx.shipFeeLabel || '')
    .replaceAll('{shipPolicy}', ctx.shipPolicy || '')
    .replaceAll('{weight}', ctx.weight || '')
    .replaceAll('{freeshipHint}', ctx.freeshipHint || '')
    .replaceAll('{freeshipLine}', ctx.freeshipLine || '')
    .replaceAll('{shipFaq}', ctx.shipFaq || '')
    .replaceAll('{freeshipComboLine}', ctx.freeshipComboLine || '')
    .replaceAll('{remaining}', ctx.remainingLabel || '');
}

export function renderBan4(doc, ctx) {
  const esc = ctx.esc;
  const hero = doc.hero || {};
  const priceNote = hero.priceLine ? `<small>${esc(fill(hero.priceLine, ctx))}</small>` : '';
  const price = `<p class="land__price"><b>${esc(ctx.priceLabel)}</b>${ctx.strikeLabel ? `<s>${esc(ctx.strikeLabel)}</s>` : ''}${ctx.promoLabel ? `<span class="kmbadge land__promo">${esc(ctx.promoLabel)}</span>` : ''}${priceNote}</p>`;
  const bullets = (hero.bullets || []).map((line) => `<li>${esc(fill(line, ctx))}</li>`).join('');
  const blocks = (doc.sections || []).map((section) => {
    const items = (section.items || []).map((line) => `<li>${esc(fill(line, ctx))}</li>`).join('');
    const prose = (line) => (ctx.link ? ctx.link(esc(line)) : esc(line));
    const body = paras(fill(section.body, ctx)).map((line) => `<p>${prose(line)}</p>`).join('');
    const ship = section.ship && ctx.shipText ? `<p>${esc(ctx.shipText)}</p>` : '';
    const offers = section.offers && ctx.offerHtml ? ctx.offerHtml : '';
    const combos = section.combos && ctx.comboHtml ? ctx.comboHtml : '';
    return `<section><h2>${esc(section.h)}</h2>${items ? `<ul>${items}</ul>` : ''}${body}${ship}${offers}${combos}</section>`;
  }).join('');
  const questions = (doc.faqs || []).map((item) => `<details class="land__faq"><summary>${esc(item.q)}</summary><p>${esc(fill(item.a, ctx))}</p></details>`).join('');
  const close = fill(doc.close?.h || '', ctx);
  const closeBody = doc.close?.body ? `<p>${esc(fill(doc.close.body, ctx))}</p>` : '';
  const photo = ctx.image
    ? `<img id="land-photo" src="${esc(ctx.image)}" alt="${esc(hero.title || '')}">${ctx.thumbs || ''}`
    : '';
  return `<div class="land4__hero wrap">
    <div class="land4__photo">${photo}</div>
    <div class="land4__buy">
      <p class="land4__eyebrow">${esc(hero.eyebrow || '')}</p>
      <h1>${esc(hero.title || '')}</h1>
      ${price}
      ${ctx.priceNote || ''}
      <p class="land4__note">${esc(hero.note || '')}</p>
      <ul class="land4__bullets">${bullets}</ul>
      ${actions(ctx)}
    </div>
  </div>
  <div class="land4__story wrap">
    ${blocks}
    <section><h2>Câu hỏi thường gặp</h2>${questions}</section>
    <section class="land4__cta"><h2>${esc(close)}</h2>${closeBody}${actions(ctx, { repeat: true })}</section>
  </div>`;
}
