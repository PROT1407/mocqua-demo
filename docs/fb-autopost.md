# Tự đăng bài lên Fanpage Mộc Quả

Mỗi ngày có **3 bài**, khoảng **08:30, 11:30 và 20:00 giờ Việt Nam**. Vào mỗi khung giờ, GitHub Actions tự soạn một bài ảnh và đăng lên Fanpage Mộc Quả. Việc này chạy trên GitHub (miễn phí), gọi thẳng Facebook, **không tốn giờ Render** và không tốn hạn mức bot. Công tắc và giá được đọc từ các nhánh git, nên không đánh thức máy chủ web.

## Cách hoạt động

1. Đọc công tắc **"Tự đăng bài lên Facebook (Fanpage)"** trong `store.json` trên nhánh `catalog-live`. Mặc định **Tắt** → ghi log rồi dừng, không đăng.
2. Nếu thiếu secret `FB_PAGE_ID` hoặc `FB_PAGE_ACCESS_TOKEN` → ghi log rồi dừng bình thường (không báo đỏ).
3. Mỗi khung giờ chỉ đăng một bài trong ngày; khung giờ đó đã đăng rồi → không đăng thêm. Lịch tự động xác định khung giờ theo cron đã kích hoạt, nên dù GitHub chạy trễ vẫn đăng đúng loại bài. Chạy tay có thể chọn **slot**; nếu không chọn thì dùng giờ Việt Nam lúc bắt đầu chạy: trước 10:00 là sáng, từ 10:00 đến trước 16:00 là trưa, từ 16:00 là tối. Bài cũ không ghi khung giờ (bài trang bán ngày 30/12/2026) được tính là bài trưa.
4. Chọn chủ đề theo khung giờ; hai bài trong cùng một ngày không trùng chủ đề:
   - **08:30 (sáng):** luân phiên kiến thức vui và bài kéo bình luận.
   - **11:30 (trưa):** đăng trang bán mỗi ngày cho đến khi tất cả trang bán công khai của Viza Food đều đã được đăng ít nhất một lần (Viza Food trước, nếu không có thì dùng trang bán khác). Sau đó chỉ đăng trang bán vào ngày đăng trang bán; các ngày khác giới thiệu một sản phẩm lẻ.
   - **20:00 (tối):** luân phiên quà Tết / combo và gợi ý tặng ai / dịp nào, kèm giá thật (giá khuyến mãi nếu có).
   - **Câu chuyện Mộc Quả** (cau-chuyen): đăng lúc **08:30**, xen kẽ cách 2 và 3 ngày theo lịch sử trên fb-autopost-state. Giữ nguyên bài 11:30 và bài quà Tết / combo 20:00. Ưu tiên một trái trong nhóm Viza Food; kể chuyện không nêu giá, không kêu gọi mua. Xoay vòng ký ức tuổi thơ, thư gửi người xa nhà, chuyện người làm vườn / người chế biến, đối thoại ngày Tết, góc nhìn của trái cây và thơ ngắn; lưu lối viết và kiểu mở đầu để tránh lặp. Học giọng văn từ scripts/fb-story-samples.md, không sao chép; có mẫu dự phòng cho từng lối viết.
   - Quà Tết / combo (giá bán, giá gốc và nhãn khuyến mãi đúng như trên web)
   - Giới thiệu một sản phẩm lẻ (hương vị + giá thật)
   - Kiến thức vui (sấy dẻo / sấy giòn / sấy thăng hoa, ăn vặt ngày Tết)
   - Bài kéo bình luận (chọn vị, đoán giá…)
   - Gợi ý tặng ai / dịp nào
   - Cứ 3 ngày một lần (số ngày kể từ 01/01/1970 chia hết cho 3), bài giới thiệu một trang bán công khai /m/... kèm ảnh chia sẻ của trang đó. Các trang này được lấy từ danh sách đã đăng trên catalog-live; chỉ đăng khi trang trả về HTTP 200 và chỉ dùng nội dung khách đang thấy. Không lặp lại cùng một trang bán trong 14 ngày. Nếu không có trang phù hợp thì giới thiệu một sản phẩm lẻ.
   - Nhận diện Viza Food qua nhà phân phối / thương hiệu trong danh mục (GoodGood, Cheers+, Yummy, Fresh & Healthy, KITA, Premium, Viza Food); nếu thiếu thì xem tên sản phẩm hoặc mã SKU. Bài sản phẩm lẻ buổi trưa và bài quà Tết / combo buổi tối cũng ưu tiên Viza Food, vẫn không lặp sản phẩm trong 10 ngày.
5. Lấy sản phẩm, giá, ảnh từ danh mục đang bán (mã nguồn `main` + giá/ảnh chủ shop sửa trên `catalog-live`). Bỏ món hết hàng, món ẩn, và món đã đăng trong 10 ngày gần nhất.
6. Gemini viết caption ngắn, giọng người bán, đúng buổi sáng, trưa hoặc tối của khung giờ; caption nhắc sai buổi sẽ bị loại. Bài sáng chỉ trò chuyện nhẹ nhàng và để một link xem thêm, không nêu giá hay kêu gọi mua. Mỗi bài được chọn ngẫu nhiên một kiểu mở đầu (câu hỏi, cảm giác khi ăn, khoảnh khắc trong ngày, lời khuyên nhỏ…). Nếu 4 từ đầu trùng với một trong 5 bài gần nhất, hoặc Gemini lỗi, caption sai giá / thiếu link thì thử lại một lần rồi dùng mẫu có sẵn.
7. Đăng bài ảnh qua `/{page-id}/photos`. Ảnh bìa WebP được đổi sang JPEG trước khi đăng vì Facebook không nhận WebP.
8. Ghi ngày, khung giờ, chủ đề, câu mở đầu, lối kể chuyện (nếu có), mã sản phẩm, mã bài Facebook vào `fb-autopost-state.json` trên nhánh riêng `fb-autopost-state` (không ghi vào `main` nên không làm Render deploy lại).

## Lịch

- Soạn nháp và gửi Telegram khoảng 45 phút trước mỗi khung: 07:45, 10:45 và 19:15 giờ VN (cron `45 0 * * *`, `45 3 * * *`, `15 12 * * *` UTC).
- Đăng lúc 08:30, 11:30 và 20:00 giờ VN (cron `30 1 * * *`, `30 4 * * *`, `0 13 * * *` UTC). GitHub có thể chạy trễ.
- Mỗi bản nháp Telegram có khung giờ, chủ đề, sản phẩm, caption đầy đủ, link và ảnh nếu gửi được, kèm ba nút: **✅ Duyệt**, **❌ Bỏ**, **🔄 Viết lại**. Tin nháp ghi: "Không phản hồi sau 45 phút bài sẽ tự đăng."
- Tới giờ đăng: đăng bản mới nhất nếu đã duyệt hoặc chưa có phản hồi. Chỉ **❌ Bỏ** mới chặn đăng. **🔄 Viết lại** tạo bản mới với lối viết hoặc câu mở đầu khác; bản cũ được đánh dấu đã thay.
- Nếu duyệt hoặc không phản hồi sau khi giờ đăng đã qua, lần chạy khung kế tiếp đăng bù tối đa một bản. Bản nháp quá khoảng 24 giờ mà chưa đăng thì hết hạn.
- Chủ nhật, lúc gửi nháp 19:15, bot gửi thêm kế hoạch tuần sau: chủ đề và sản phẩm dự kiến của 21 khung.
- Chỉ nhận nút từ chat của chủ shop. Nếu bot đang có webhook thì không đọc được nút và không xoá webhook; khi đó không tự đăng, để khỏi bỏ qua một lần bấm Bỏ.
- Công tắc **Tự đăng bài lên Facebook (Fanpage)** trong /admin vẫn là công tắc chính. Tắt thì không soạn nháp và không đăng.
- Cần secret GitHub `TELEGRAM_BOT_TOKEN` và `TELEGRAM_CHAT_ID` của bot báo đơn Mộc Quả.
- Chạy tay: tab **Actions** → **Tự đăng bài Fanpage Mộc Quả** → **Run workflow**. Tick **dry_run** để chỉ xem caption và ảnh, không đăng. Chọn **slot** = morning, noon hoặc evening để chỉ định khung giờ. Chọn **force_theme** = landing (hoặc chủ đề khác) để chạy thử riêng chủ đề đó.

## Thêm 2 secret Facebook

1. Mở GitHub repo `PROT1407/mocqua-demo` → **Settings** → **Secrets and variables** → **Actions** → **New repository secret**.
2. Thêm `FB_PAGE_ID`: mã số của Fanpage Mộc Quả.
3. Thêm `FB_PAGE_ACCESS_TOKEN`: token trang của Fanpage Mộc Quả, cần quyền đăng bài (`pages_manage_posts`).
4. `GEMINI_API_KEY` đã có sẵn trong repo.

Không dán token vào code hay vào chat công khai.

## Bật / tắt

Vào **mocqua.com/admin**, mục **"Tự đăng bài lên Facebook (Fanpage)"** ngay dưới "Câu chữ xem trước". Tick để bật, bỏ tick để tắt. Bấm là lưu ngay (lưu lên nhánh `catalog-live`).

## Chạy thử trên máy

```
FB_STORE_FILE=store.json FB_NO_GIT=1 node scripts/fb-autopost.mjs --dry-run
```

## Lời chúc theo dịp và thông điệp riêng

- Từ **01/01/2027 đến hết 07/01/2027** (giờ Việt Nam), bài tự động thêm một câu chúc năm 2027 ở đầu hoặc cuối bài. Sửa khoảng ngày tại **SEASONAL_WINDOWS** trong scripts/fb-autopost-season.mjs. Cấu hình Tết Nguyên Đán đang tắt.
- Chạy tay workflow với **mode=message** để đăng ngay một bài chỉ có chữ, không chờ duyệt Telegram. **message_text** để trống dùng lời chúc năm mới 2027; điền nội dung thì đăng đúng nội dung đó. Bật **dry_run** để chỉ xem trước.
- Thông điệp riêng được ghi vào mảng **messages** trên nhánh fb-autopost-state, không chiếm khung giờ đăng tự động. Cùng một thông điệp sẽ không được đăng lần hai.

## Bộ hẹn giờ để đăng đúng giờ

- Lịch cron của GitHub có thể trễ nhiều giờ. Chạy tay workflow với **mode=timer** để khởi động một chuỗi bộ hẹn giờ. Mỗi lượt ghi nhớ ngày và khung giờ dự kiến, gọi gửi nháp trước 45 phút, chờ đến giờ đăng rồi gọi đăng bài. Sau đó tự chuyển sang khung tiếp theo; lượt chờ dài được chuyển tiếp trước giới hạn 6 giờ của GitHub.
- Các lượt cron hiện có là dự phòng, tính ngày theo thời điểm cron được dự kiến chạy và khởi động lại bộ hẹn giờ nếu chuỗi bị dừng. Bài tối chạy trễ sau nửa đêm nhưng trước 06:00 vẫn thuộc ngày hôm trước.
- Chỉ một bộ hẹn giờ hoạt động. Mỗi khung chỉ gửi một bản nháp và đăng tối đa một bài. **Bỏ** vẫn hủy bài; **Duyệt** hoặc không phản hồi thì đăng đúng giờ. Nếu nháp gửi trễ, chờ đủ 45 phút kể từ lúc gửi nháp, trừ khi chủ shop đã duyệt.
- Repo công khai dùng máy chạy tiêu chuẩn miễn phí. Nếu repo chuyển thành riêng tư, bộ hẹn giờ chạy dài sẽ không chạy.
- Tắt công tắc tự đăng trong admin sẽ dừng bộ hẹn giờ ở lần kiểm tra tiếp theo. Muốn khởi động lại ngay sau khi bật hoặc hủy bộ hẹn giờ, chạy tay **mode=timer**.
