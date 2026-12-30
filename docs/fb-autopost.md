# Tự đăng bài lên Fanpage Mộc Quả

Mỗi ngày khoảng **11:30 giờ Việt Nam**, GitHub Actions tự soạn một bài ảnh và đăng lên Fanpage Mộc Quả. Việc này chạy trên GitHub (miễn phí), gọi thẳng Facebook, **không tốn giờ Render** và không tốn hạn mức bot. Công tắc và giá được đọc từ các nhánh git, nên không đánh thức máy chủ web.

## Cách hoạt động

1. Đọc công tắc **"Tự đăng bài lên Facebook (Fanpage)"** trong `store.json` trên nhánh `catalog-live`. Mặc định **Tắt** → ghi log rồi dừng, không đăng.
2. Nếu thiếu secret `FB_PAGE_ID` hoặc `FB_PAGE_ACCESS_TOKEN` → ghi log rồi dừng bình thường (không báo đỏ).
3. Nếu hôm nay đã đăng rồi → không đăng thêm.
4. Chọn chủ đề theo ngày, xoay vòng 5 chủ đề:
   - Quà Tết / combo (giá bán, giá gốc và nhãn khuyến mãi đúng như trên web)
   - Giới thiệu một sản phẩm lẻ (hương vị + giá thật)
   - Kiến thức vui (sấy dẻo / sấy giòn / sấy thăng hoa, ăn vặt ngày Tết)
   - Bài kéo bình luận (chọn vị, đoán giá…)
   - Gợi ý tặng ai / dịp nào
   - Cứ 3 ngày một lần (số ngày kể từ 01/01/1970 chia hết cho 3), bài giới thiệu một trang bán công khai /m/... kèm ảnh chia sẻ của trang đó. Các trang này được lấy từ danh sách đã đăng trên catalog-live; chỉ đăng khi trang trả về HTTP 200 và chỉ dùng nội dung khách đang thấy. Không lặp lại cùng một trang bán trong 14 ngày. Nếu không có trang phù hợp thì dùng chủ đề thường.
5. Lấy sản phẩm, giá, ảnh từ danh mục đang bán (mã nguồn `main` + giá/ảnh chủ shop sửa trên `catalog-live`). Bỏ món hết hàng, món ẩn, và món đã đăng trong 10 ngày gần nhất.
6. Gemini viết caption ngắn, giọng người bán. Nếu Gemini lỗi hoặc caption có giá lạ / thiếu link thì dùng mẫu có sẵn.
7. Đăng bài ảnh qua `/{page-id}/photos`. Ảnh bìa WebP được đổi sang JPEG trước khi đăng vì Facebook không nhận WebP.
8. Ghi ngày, chủ đề, mã sản phẩm, mã bài Facebook vào `fb-autopost-state.json` trên nhánh riêng `fb-autopost-state` (không ghi vào `main` nên không làm Render deploy lại).

## Lịch

- Tự động: 11:30 giờ VN mỗi ngày (cron `30 4 * * *` UTC). GitHub có thể chạy trễ vài phút.
- Chạy tay: tab **Actions** → **Tự đăng bài Fanpage Mộc Quả** → **Run workflow**. Tick **dry_run** để chỉ xem caption và ảnh, không đăng. Chọn **force_theme** = landing (hoặc chủ đề khác) để chạy thử riêng chủ đề đó.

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
