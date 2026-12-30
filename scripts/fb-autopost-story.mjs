// Câu chuyện Mộc Quả: bài kể chuyện không bán hàng, xoay vòng nhiều lối viết.
import fs from 'node:fs';

const day = (d) => Math.floor(Date.parse(d + 'T00:00:00Z') / 86400000);
const norm = (s) => String(s || '').normalize('NFC').toLowerCase();
function esc(s) { const special = new Set(Array.from('.*+?^${}()|[]' + String.fromCharCode(92))); return Array.from(String(s)).map(c => special.has(c) ? String.fromCharCode(92) + c : c).join(''); }
const cap = (s) => s ? s[0].toLocaleUpperCase('vi') + s.slice(1) : '';

export const STORY_STYLES = [
  { id: 'tuoi-tho', label: 'Ký ức tuổi thơ', mood: '#TuoiTho', brief: 'Kể một ký ức tuổi thơ có nhân vật và chi tiết cụ thể, rồi đưa món ăn vào như một lần ký ức trở về.' },
  { id: 'thu-xa-nha', label: 'Lời nhắn cho người xa nhà', mood: '#NhoNha', brief: 'Viết như một lá thư hoặc lời nhắn gửi người xa nhà, có người gửi và người nhận trong câu chuyện; không biến thành lời mời mua.' },
  { id: 'nguoi-lam-vuon', label: 'Chuyện người làm vườn / người chế biến', mood: '#TinhQue', brief: 'Kể về một người làm vườn hoặc người chế biến trong một câu chuyện hư cấu mang tính gợi cảm. Không trình bày như sự thật về quy trình sản xuất của cửa hàng, không nói phơi nắng hay làm thủ công khi tả sản phẩm.' },
  { id: 'doi-thoai-tet', label: 'Đối thoại vui trong nhà ngày Tết', mood: '#TetVui', brief: 'Viết bằng vài đoạn đối thoại vui, ấm áp giữa các thành viên trong gia đình ngày Tết; đặt lời thoại trong ngoặc kép.' },
  { id: 'goc-nhin-trai-cay', label: 'Góc nhìn của chính trái cây', mood: '#GocNhinMoi', brief: 'Để chính trái cây kể ở ngôi thứ nhất về hành trình cảm xúc của mình đến với mọi người; không bịa quy trình chế biến.' },
  { id: 'tho-ngan', label: 'Thơ ngắn', mood: '#ThoQue', brief: 'Viết một bài thơ ngắn 4 đến 8 câu, mỗi câu thơ một dòng, rồi thêm vài dòng văn xuôi. Có thể đặt món ăn vào thơ hoặc vào phần văn xuôi.' },
];

export const STORY_OPENERS = [
  { id: 'am-thanh', hint: 'Mở đầu bằng một âm thanh cụ thể trong cảnh.' },
  { id: 'hinh-anh', hint: 'Mở đầu bằng một hình ảnh hoặc đồ vật nhỏ trong cảnh.' },
  { id: 'loi-thoai', hint: 'Mở đầu bằng một câu nói ngắn của nhân vật, đặt trong ngoặc kép.' },
  { id: 'hanh-dong', hint: 'Mở đầu bằng một hành động xảy ra ngay trong cảnh.' },
  { id: 'chi-tiet', hint: 'Mở đầu bằng một chi tiết bất ngờ, hơi hóm hỉnh hoặc trái ngược.' },
  { id: 'dieu-nho', hint: 'Mở đầu bằng một nhận xét ngắn, mới lạ về cảm xúc của con người.' },
  { id: 'loi-goi', hint: 'Mở đầu bằng lời gọi hoặc lời giới thiệu một nhân vật trong chuyện.' },
];

function stories(state, dateStr = '') {
  return (state?.posts || []).filter((p) => p?.theme === 'cau-chuyen' && p.date && (!dateStr || p.date <= dateStr));
}

// Chỉ dùng khung sáng để giữ nguyên toàn bộ bài trưa và bài quà Tết / combo buổi tối.
export function storyDue(state, dateStr, slot) {
  if (slot !== 'morning') return false;
  const list = stories(state).slice().sort((a, b) => a.date.localeCompare(b.date));
  if (!list.length) return true;
  const last = list.at(-1);
  const gap = last.storyNextGap === 2 || last.storyNextGap === 3 ? last.storyNextGap : 2;
  return day(dateStr) - day(last.date) >= gap;
}

function leastRecent(options, history, field) {
  let best = options[0];
  let bestIndex = Infinity;
  for (const option of options) {
    let index = -1;
    history.forEach((p, i) => { if (p[field] === option.id) index = i; });
    if (index === -1) return option;
    if (index < bestIndex) { best = option; bestIndex = index; }
  }
  return best;
}

export function chooseStory(state, dateStr) {
  const history = stories(state, dateStr);
  const style = leastRecent(STORY_STYLES, history, 'storyStyle');
  const opener = leastRecent(STORY_OPENERS, history, 'storyOpener');
  return { style: style.id, opener: opener.id, nextGap: history.at(-1)?.storyNextGap === 2 ? 3 : 2 };
}

// Các khoảng chờ 3 ngày và 2 ngày xen kẽ nhau.
export function storyStateFields(f) {
  return f?.story ? {
    storyStyle: f.story.style,
    storyOpener: f.story.opener,
    storyFruit: storyFood(f).fruit,
    storyNextGap: f.story.nextGap === 2 ? 2 : 3,
  } : {};
}

const FRUITS = [
  'sầu riêng', 'măng cụt', 'mãng cầu', 'thanh long', 'dâu tằm', 'dâu tây', 'chùm ruột', 'xí muội',
  'chanh dây', 'khoai lang', 'khoai môn', 'cà chua bi', 'hạt sen', 'hạt điều', 'hạt dẻ cười',
  'hạt mắc ca', 'hạt macca', 'long nhãn', 'xoài', 'mít', 'cóc', 'thơm', 'dứa', 'đu đủ', 'me',
  'mơ', 'mận', 'dừa', 'cam', 'hồng', 'ổi', 'nhãn', 'sung', 'vải', 'bưởi', 'táo', 'chuối', 'gừng',
];

function hasWord(text, word) {
  return new RegExp('(?<![\\p{L}\\p{M}\\p{N}])' + esc(word) + '(?![\\p{L}\\p{M}\\p{N}])', 'u').test(text);
}

export function storyFood(f) {
  const name = norm(f?.name).replace(/\([^)]*\)/g, ' ');
  const found = FRUITS
    .map((fruit) => ({ fruit, at: (() => {
      const m = new RegExp('(?<![\\p{L}\\p{M}\\p{N}])' + esc(fruit) + '(?![\\p{L}\\p{M}\\p{N}])', 'u').exec(name);
      return m ? m.index : -1;
    })() }))
    .filter((x) => x.at >= 0)
    .sort((a, b) => a.at - b.at || b.fruit.length - a.fruit.length);
  const fruit = found[0]?.fruit || '';
  const category = { deo: 'sấy dẻo', thanghoa: 'sấy thăng hoa', gion: 'sấy giòn', kho: 'sấy khô' };
  const explicit = ['sấy thăng hoa', 'sấy dẻo', 'sấy giòn', 'sấy khô', 'sấy gió', 'ngào đường', 'rang muối'];
  let form = explicit.find((x) => hasWord(name, x)) || '';
  if (!form && f?.cat === 'omai') {
    if (name.startsWith('ô mai')) return { fruit: fruit || 'mơ', form: 'ô mai', subject: fruit || 'mơ', phrase: fruit === 'xí muội' ? 'xí muội' : 'ô mai ' + (fruit || ''), supported: !!fruit };
  }
  if (!form && category[f?.cat]) form = category[f.cat];
  if (!form && hasWord(name, 'sấy')) form = 'sấy';
  let flavor = '';
  if (hasWord(name, 'muối ớt')) flavor = 'muối ớt';
  else if (hasWord(name, 'đường ớt')) flavor = 'đường ớt';
  else if (hasWord(name, 'vị cay')) flavor = 'vị cay';
  if (fruit === 'xí muội' && !form) return { fruit, form: 'xí muội', subject: fruit, phrase: 'xí muội', supported: false };
  const phrase = fruit ? [fruit, form, flavor].filter(Boolean).join(' ') : '';
  return { fruit, form, flavor, subject: fruit, phrase, supported: !!fruit && !!phrase && phrase !== fruit };
}

const BRANDS = ['goodgood', 'good good', 'yummy', 'viza food', 'viza', 'fresh & healthy', 'fresh and healthy', 'f&h', 'cheers', 'kita', 'mộc quả', 'mocqua', 'ri6'];

function ascii(s) {
  return String(s || '').normalize('NFD').replace(/\p{M}/gu, '').replace(/[đĐ]/g, 'd');
}
function camel(s) {
  return ascii(s).split(/[^a-zA-Z0-9]+/).filter(Boolean).map((w) => w[0].toUpperCase() + w.slice(1).toLowerCase()).join('');
}

function styleOf(f, dateStr = '') {
  const id = f?.story?.style;
  const found = STORY_STYLES.find((s) => s.id === id);
  if (found) return found;
  const n = dateStr ? day(dateStr) : 0;
  return STORY_STYLES[((n % STORY_STYLES.length) + STORY_STYLES.length) % STORY_STYLES.length];
}

export function storyHashtags(f, dateStr = '') {
  const food = storyFood(f);
  const style = styleOf(f, dateStr);
  const fruitTag = '#' + camel(food.fruit + (food.form.startsWith('sấy') ? ' sấy' : ''));
  return ['#MocQua', '#CauChuyenMocQua', fruitTag, style.mood].join(' ');
}

let samples;
function loadSamples() {
  if (samples === undefined) samples = fs.readFileSync(new URL('./fb-story-samples.md', import.meta.url), 'utf8').trim();
  return samples;
}

export function storyPrompt(f, dateStr, { recent = [], slot = '', retry = false } = {}) {
  const style = styleOf(f, dateStr);
  const food = storyFood(f);
  const baseOpener = STORY_OPENERS.findIndex((o) => o.id === f?.story?.opener);
  const opener = STORY_OPENERS[((Math.max(0, baseOpener) + (retry ? 1 : 0)) % STORY_OPENERS.length)];
  return [
    'Viết một caption Facebook tiếng Việt cho chuyên mục "Câu chuyện Mộc Quả". Đây là bài kể chuyện giàu cảm xúc, hoài niệm, để người đọc muốn chia sẻ kỷ niệm của mình.',
    'Phong cách bắt buộc của bài này: ' + style.label + '. ' + style.brief,
    'Cách mở đầu: ' + opener.hint + ' Điều chỉnh cách mở đầu cho hợp phong cách, nhưng vẫn phải khác các câu mở đầu gần đây.',
    'Người đọc cần sự sáng tạo và thay đổi: tự nghĩ cảnh, nhân vật, lời thoại, ẩn dụ và câu hỏi mới. Không mặc định đi theo trình tự cũ.',
    'Hai bài mẫu dưới đây chỉ để học giọng văn ấm áp, mộc mạc và cách lồng sản phẩm tự nhiên. KHÔNG sao chép câu chữ, hình ảnh, nhân vật, câu kết hay câu hỏi của bài mẫu.',
    '--- BÀI MẪU ---',
    loadSamples(),
    '--- HẾT BÀI MẪU ---',
    'Dữ liệu từ danh mục: ' + JSON.stringify({ trai: food.fruit, mon: food.phrase, dang: food.form, ...(food.flavor ? { vi: food.flavor } : {}) }),
    'Quy tắc bắt buộc:',
    '- Viết về trái ' + food.fruit + '. Phần lớn bài là câu chuyện; sản phẩm chỉ xuất hiện đúng MỘT lần ở gần cuối, lồng tự nhiên vào mạch cảm xúc.',
    '- Lần xuất hiện đó phải dùng nguyên văn cụm "' + food.phrase + '". Ngoài cụm này, không nhắc lần nữa đến món sấy hoặc sản phẩm đã chế biến. Có thể nhắc trái tươi trong câu chuyện.',
    '- Tả cảm giác ăn phải hợp với dạng món trong dữ liệu. Không bịa quy trình chế biến, nguồn gốc, vùng trồng, chứng nhận, hạn sử dụng, thành phần hay lợi ích sức khỏe. Không nêu tên tỉnh, thành, địa danh hay "miền Tây"; chỉ dùng bối cảnh chung như quê nhà, khu vườn, mái nhà.',
    '- Không nêu thương hiệu, nhãn hàng, tên cửa hàng, giá, khuyến mãi, đường link, thông tin liên hệ. Không mời mua, đặt hàng, xem thêm hay nhắn tin.',
    '- Không bịa lời đánh giá của khách hàng. Không dùng các cụm: nhà làm, tự làm, thủ công, hữu cơ, không đường, xuất xứ, nguồn gốc, vùng trồng, chứng nhận, hạn sử dụng.',
    '- Bài có thể nhắc bất kỳ thời điểm nào trong ký ức hoặc câu chuyện, nhưng không chào người đọc theo buổi và không nói "sáng nay", "trưa nay", "chiều nay", "tối nay" về thời điểm đăng bài.' + (slot === 'evening' ? ' Nếu cần nói với người đọc hiện tại, dùng lời trung tính.' : ''),
    '- Độ dài khoảng 120 đến 220 từ, tối đa 5 đoạn văn cho văn xuôi; với thơ, tổng cộng tối đa 12 dòng. Tối đa 2 emoji.',
    '- Dòng áp chót là một câu ngắn đọng lại dễ nhớ. Dòng cuối cùng là một câu hỏi mới, mở, mời người đọc kể chuyện của mình.',
    recent.length ? '- Không mở đầu bằng 4 từ trùng với các bài gần đây: ' + recent.map((x) => '"' + x + '"').join(', ') + '.' : '',
    '- Không viết hashtag, tiêu đề, Markdown hoặc ghi chú. Chỉ trả về caption.',
  ].join('\n');
}

const TEMPLATES = {
  'tuoi-tho': (a, p) => [
    'Chiếc bàn con kê sát cửa sổ từng là nơi cả đám trẻ chia nhau những món ăn lén.',
    'Hễ ai mang được một trái ' + a + ' về là tiếng cười lại rộ lên, đứa lớn chia phần, đứa nhỏ đứng cạnh đếm đi đếm lại.',
    'Lớn lên, mỗi đứa mang theo một góc sân cũ trong lòng; có lúc ' + p + ' làm tôi dừng lại, như vừa nghe cả bọn gọi tên mình.',
    'Tuổi thơ không trở lại, nhưng vị quen vẫn tìm được đường về.',
    'Tuổi thơ của bạn gắn với món ăn vặt nào nhất?',
  ],
  'thu-xa-nha': (a, p) => [
    'Gửi người đang sống xa nơi mình lớn lên,',
    'Căn gác nhỏ của bạn chắc cũng có một chiếc hộp đựng những thứ chẳng đáng bao nhiêu tiền mà không nỡ bỏ.',
    'Nếu hôm nào lòng chợt hụt một nhịp, hãy nhấm một miếng ' + p + ', để ký ức về ' + a + ' ở quê ngồi cùng bạn một lúc.',
    'Xa đến đâu, ta vẫn mang quê nhà theo mình.',
    'Khi ở xa, bạn thường giữ vật gì để thấy gần người thân?',
  ],
  'nguoi-lam-vuon': (a, p) => [
    'Ông Năm có thói quen nói chuyện với mấy cái cây mỗi khi ra thăm vườn.',
    'Cháu nội cười, hỏi cây có nghe được không, ông chỉ cười rồi chỉ cho cháu những trái ' + a + ' đang lớn dần.',
    'Năm nay cháu dựng nhà riêng, trên bàn có một đĩa ' + p + '; cháu chợt hiểu ông đã gửi vào khu vườn bao nhiêu lòng kiên nhẫn.',
    'Người gieo cây để lại nhiều hơn những mùa quả.',
    'Trong gia đình bạn, ai là người giúp bạn học được cách chờ đợi những điều tốt đẹp?',
  ],
  'doi-thoai-tet': (a, p) => [
    '“Ai ăn hết phần của tôi rồi?” Chú Tám vừa bước vào cửa đã làm ra vẻ nghiêm nghị.',
    'Cả nhà nhìn nhau, rồi đứa cháu út đứng dậy, trịnh trọng đẩy chiếc ghế dành cho chú ra giữa nhà.',
    'Thì ra mọi người đang nhắc chuyện chú trèo hái ' + a + ' năm nào, và để dành một đĩa ' + p + ' chờ chú về; tiếng cười làm ngôi nhà ấm hẳn lên.',
    'Tết vui nhất là khi không thiếu một ai bên bàn nhà.',
    'Nhà bạn có ai mỗi dịp Tết xuất hiện là cả nhà lại rộn ràng không?',
  ],
  'goc-nhin-trai-cay': (a, p) => [
    'Tôi từng lớn lên trên cành, nghe người ta kể về những nơi xa tít ngoài hàng rào.',
    'Thuở ấy tôi chỉ là một trái ' + a + ', nghĩ rằng thế giới dừng lại ở con đường đất trước cổng.',
    'Rồi tôi trở thành một miếng ' + p + ', theo chân người ta qua nhiều bến xe, và hiểu rằng đi xa cũng là một cách đem chút thân quen đến với người khác.',
    'Có những cuộc gặp bắt đầu từ một hương vị nhỏ.',
    'Nếu được biến thành một loại trái cây trong một ngày, bạn chọn trái nào?',
  ],
  'tho-ngan': (a, p) => [
    'Con ngõ nhỏ, tiếng guốc reo,',
    cap(a) + ' qua mùa, lá vẫn đeo cành già.',
    'Bao năm bước tới phương xa,',
    'Nghe lòng còn một mái nhà đợi mong.',
    'Có những ngày, chỉ một miếng ' + p + ' cũng đủ kéo người ta về với con ngõ ấy.',
    'Ký ức đôi khi chỉ nằm gọn trong một miếng ăn.',
    'Con đường nào ở quê là nơi bạn nhớ nhất?',
  ],
};

export function storyTemplate(f, dateStr = '', recent = []) {
  const food = storyFood(f);
  const style = styleOf(f, dateStr);
  const lines = TEMPLATES[style.id](food.fruit, food.phrase);
  const tags = storyHashtags(f, dateStr);
  const opening = (text) => text.normalize('NFC').toLowerCase().split(String.fromCharCode(10))[0].split(/\s+/u).slice(0, 4).map(w => w.replace(/[^\p{L}\p{N}]/gu, '')).join(' ');
  const used = new Set(recent.map((r) => opening(r)));
  let out = [...lines, tags].join(String.fromCharCode(10));
  if (!used.has(opening(out))) return out;
  for (const prefix of ['Ngày trước, ', 'Lần ấy, ', 'Trong ký ức, ', 'Có những lúc, ']) {
    const first = prefix + (style.id === 'nguoi-lam-vuon' ? lines[0] : lines[0][0].toLocaleLowerCase('vi') + lines[0].slice(1));
    out = [first, ...lines.slice(1), tags].join(String.fromCharCode(10));
    if (!used.has(opening(out))) return out;
  }
  return out;
}

function count(text, phrase) {
  if (!phrase) return 0;
  return (text.match(new RegExp('(?<![\\p{L}\\p{M}\\p{N}])' + esc(norm(phrase)) + '(?![\\p{L}\\p{M}\\p{N}])', 'gu')) || []).length;
}

export function storyTimeProblem(caption, slot) {
  const t = norm(caption);
  const checks = [
    ['morning', /(?<![\p{L}\p{N}])(chào buổi sáng|sáng nay|buổi sáng hôm nay)(?![\p{L}\p{N}])/u],
    ['noon', /(?<![\p{L}\p{N}])(chào buổi trưa|trưa nay|buổi trưa hôm nay)(?![\p{L}\p{N}])/u],
    ['afternoon', /(?<![\p{L}\p{N}])(chào buổi chiều|chiều nay)(?![\p{L}\p{N}])/u],
    ['evening', /(?<![\p{L}\p{N}])(chào buổi tối|tối nay|đêm nay|buổi tối hôm nay)(?![\p{L}\p{N}])/u],
  ];
  for (const [period, re] of checks) {
    if (period === slot) continue;
    const m = t.match(re);
    if (m) return 'nhắc thời điểm hiện tại không khớp khung giờ: "' + m[0] + '"';
  }
  return '';
}

export function storyProblem(text, f, dateStr = '') {
  const t = norm(text).trim();
  if (!t) return 'rỗng';
  const lines = t.split('\n').map((l) => l.trim()).filter(Boolean);
  const tags = lines.pop() || '';
  if (tags !== norm(storyHashtags(f, dateStr))) return 'hashtag câu chuyện không đúng';
  const style = styleOf(f, dateStr);
  if (lines.length < 3 || lines.length > (style.id === 'tho-ngan' ? 12 : 8)) return 'số dòng ' + lines.length;
  const body = lines.join('\n');
  if (body.length > 2200) return 'quá dài';
  if ((body.match(/\p{Extended_Pictographic}/gu) || []).length > 3) return 'quá nhiều emoji';

  const food = storyFood(f);
  const occurrences = count(body, food.phrase);
  if (occurrences !== 1) return 'cần nhắc đúng một lần cụm "' + food.phrase + '", hiện có ' + occurrences;

  // Không cho sản phẩm xuất hiện thêm lần nữa dưới cách gọi khác.
  const rest = body.replace(norm(food.phrase), ' ');
  const processed = rest.match(/(?<![\p{L}\p{N}])(sấy|thăng hoa|ngào đường|món sấy)(?![\p{L}\p{N}])/u);
  if (processed) return 'nhắc sản phẩm hoặc dạng chế biến thêm lần nữa';

  const brand = BRANDS.find((b) => body.includes(b));
  if (brand) return 'nhắc thương hiệu "' + brand + '"';

  const selling = [
    'mua', 'đặt hàng', 'đặt ngay', 'đặt mua', 'chốt đơn', 'nhắn tin', 'inbox', 'zalo', 'ship', 'freeship',
    'khuyến mãi', 'giảm giá', 'ưu đãi', 'miễn phí', 'giá bán', 'giá chỉ', 'giá gốc', 'giá rẻ', 'giá tốt',
    'sale', 'combo', 'xem thêm', 'ghé shop', 'cửa hàng', 'link', 'đặt liền', 'nhanh tay', 'đừng bỏ lỡ',
  ].find((w) => count(body, w) > 0);
  if (selling) return 'bài kể chuyện có lời bán hàng "' + selling + '"';
  if (/https?:\/\/|www\.|mocqua\.com|[₫$]|\d[\d.,]*\s*(?:đ|₫|vnđ|vnd|đồng|k)(?![\p{L}\p{N}])|\d{1,3}(?:[.,]\d{3})+/iu.test(body)) return 'bài kể chuyện có giá hoặc đường link';
  if (count(body.replace(/giá trị|giá sách|giá đỡ/gu, ' '), 'giá')) return 'bài kể chuyện nhắc giá';

  const claim = [
    'sức khỏe', 'sức khoẻ', 'chữa bệnh', 'giảm cân', 'tốt cho', 'bổ dưỡng', 'vitamin', 'giàu dinh dưỡng',
    'ngăn ngừa', 'tăng đề kháng', 'tiêu hóa', 'tiêu hoá', 'an toàn tuyệt đối', '100%', 'đặc sản',
  ].find((w) => count(body, w) > 0);
  if (claim) return 'khẳng định ngoài dữ liệu "' + claim + '"';

  const places = [
    'miền tây', 'đà lạt', 'cần thơ', 'bến tre', 'tiền giang', 'hà nội', 'sài gòn', 'đồng tháp', 'vĩnh long',
    'bình phước', 'đắk lắk', 'gia lai', 'lâm đồng', 'bình thuận', 'khánh hòa', 'khánh hoà', 'ninh thuận',
    'hưng yên', 'lục ngạn', 'bắc giang', 'cà mau', 'an giang', 'kiên giang', 'long an', 'đồng nai', 'huế', 'đà nẵng',
  ];
  const place = places.find((w) => count(body, w) > 0);
  if (place) return 'nhắc địa danh "' + place + '"';

  if (/ghi chú|lưu ý nội bộ|\[|^caption|^tiêu đề/iu.test(body)) return 'có ghi chú hoặc tiêu đề';

  // Không chép lại chuỗi từ dài trong bài mẫu.
  const words = (s) => norm(s).match(/[\p{L}\p{N}]+/gu) || [];
  const sampleWords = words(loadSamples().split('\n').filter((l) => !l.startsWith('#')).join('\n'));
  const sampleGrams = new Set();
  for (let i = 0; i + 7 <= sampleWords.length; i++) sampleGrams.add(sampleWords.slice(i, i + 7).join(' '));
  const bw = words(body);
  for (let i = 0; i + 7 <= bw.length; i++) {
    if (sampleGrams.has(bw.slice(i, i + 7).join(' '))) return 'chép câu chữ từ bài mẫu';
  }

  const last = lines.at(-1) || '';
  const closing = lines.at(-2) || '';
  if (!last.includes('?')) return 'thiếu câu hỏi cuối bài';
  if (closing.length > 160 || closing.includes('?')) return 'thiếu câu kết ngắn trước câu hỏi';
  return '';
}
