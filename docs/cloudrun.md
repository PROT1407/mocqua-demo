# Chuyển web Mộc Quả sang Google Cloud Run

Trạng thái: **đã chuẩn bị, chưa deploy, chưa đổi tên miền.** Web vẫn chạy trên Render như cũ.

## Vì sao chuyển

Render miễn phí cho 750 giờ/tháng cho cả tài khoản. ai-server (trả lời Messenger) chạy 24/24 đã gần hết số giờ đó, nên web Mộc Quả bị tạm ngừng khi hết giờ.
Cloud Run chỉ chạy khi có khách vào, tính theo lượt truy cập. Mỗi tháng được miễn phí 2 triệu lượt, 180.000 vCPU-giây và 360.000 GiB-giây, nên shop mình dự kiến 0đ.
Cloud Run không cần ping giữ thức.

## Những gì đã chuẩn bị (nhánh `feat/cloudrun-prep`)

| File | Việc |
|---|---|
| `Dockerfile` | Node 22 LTS slim, `npm ci --omit=dev`, chạy bằng user `node` (không phải root), lắng nghe `$PORT`. SQLite và ảnh tải lên ghi vào `/tmp/mocqua` vì đĩa container là tạm thời. |
| `.dockerignore` | Bỏ node_modules, .git, dữ liệu cục bộ, file zip, ai-server, research, docs. |
| `.github/workflows/deploy-cloudrun.yml` | Chỉ chạy tay (`workflow_dispatch`). Phần tự chạy khi push `main` đang để dạng ghi chú, chỉ bật sau khi chuyển tên miền. Đăng nhập bằng Workload Identity Federation, không dùng khoá. |
| `scripts/gcp-setup.sh` | Cài đặt một lần: bật API, tạo kho Artifact Registry (giữ 2 ảnh mới nhất), tạo service account deploy, WIF chỉ cho repo `PROT1407/mocqua-demo`, cảnh báo ngân sách 1 USD ở 50/90/100%. |

Render dùng runtime Node (`npm ci` / `npm start`), không dùng Dockerfile, nên các file này không ảnh hưởng bản deploy trên Render.

### Dữ liệu trên đĩa tạm thời

- Giá, tình trạng hết hàng, ảnh, nội dung và trang bán do chủ shop sửa nằm trên nhánh GitHub `catalog-live`, được kéo về khi khởi động. Không mất.
- Đơn hàng có bản sao ở Google Sheets và Telegram. Giống Render gói miễn phí hiện nay, danh sách đơn trong `/admin` và trang tra cứu đơn nằm trong SQLite tạm, nên sẽ trống lại khi máy chủ khởi động lại. Bản ghi đầy đủ vẫn ở Google Sheets.
- Bảng tham chiếu giá trong `/admin` cũng nằm trong SQLite, giống như trên Render hiện nay.

### Biến môi trường trên Render (chỉ tên)

`ADMIN_PASSWORD`, `BANK_BIN`, `BANK_NAME`, `CATALOG_GITHUB_TOKEN`, `GEMINI_API_KEY`, `GOOGLE_SHEETS_WEBHOOK_URL`, `GOOGLE_SHEETS_SECRET`, `NODE_VERSION`, `SITE_URL`, `TELEGRAM_BOT_TOKEN`, `TELEGRAM_CHAT_ID`.

Cần chuyển sang Cloud Run: `ADMIN_PASSWORD`, `CATALOG_GITHUB_TOKEN`, `TELEGRAM_BOT_TOKEN`, `TELEGRAM_CHAT_ID`, `GOOGLE_SHEETS_WEBHOOK_URL`, `GOOGLE_SHEETS_SECRET`, `SITE_URL`, và `BANK_BIN`/`BANK_NAME` nếu khác mặc định trong code.
Không cần: `NODE_VERSION` (ảnh Docker đã cố định Node 22), `GEMINI_API_KEY` (chỉ GitHub Actions đăng Fanpage và ai-server dùng).
Nên thêm: `SHOP_PUBLIC_URL=https://mocqua.com` để link đơn trong Telegram không trỏ về `mocqua.onrender.com` (biến này hiện chưa đặt trên Render).

## Tên miền mocqua.com: chọn cách nào

Hiện tại DNS của mocqua.com nằm ở PA Việt Nam. `mocqua.com` trỏ A `216.24.57.1` (Render), còn `www.mocqua.com` là CNAME về `mocqua.onrender.com`.

| Cách | Miễn phí? | Nhận xét |
|---|---|---|
| **Cloud Run domain mapping** | Có, SSL tự cấp | Tài liệu Google (cập nhật 18/12/2026) đã liệt kê `asia-southeast1` trong các vùng hỗ trợ. Nhưng tính năng này vẫn ở bản Preview, Google ghi là chưa sẵn sàng cho production vì có thể chậm hơn, và không tắt được TLS 1.0/1.1. |
| **Firebase Hosting rewrite sang Cloud Run** | Có (CDN + SSL) | **Không dùng được nguyên trạng**: Firebase Hosting bỏ hết cookie gửi tới Cloud Run, chỉ chuyển cookie tên `__session`. Web dùng cookie `mq_admin` (đăng nhập quản trị) và `mq_land` (trang bán), nên đăng nhập `/admin` sẽ hỏng nếu không sửa code. Ngoài ra hạn mức truyền tải miễn phí khoảng 10 GB/tháng. |
| Global external Application Load Balancer | Không, khoảng 18 USD/tháng | Google khuyến nghị cho production, nhưng tốn tiền. |

**Đề xuất:** dùng **Cloud Run domain mapping ở asia-southeast1**. Cách này miễn phí, không phải sửa code, cookie chạy bình thường, và chỉ cần đổi bản ghi DNS ở PA Việt Nam.
Nếu sau này thấy chậm hoặc không ổn định thì quay về Render bằng cách trả DNS như cũ. Nếu muốn bản GA thì chỉ còn Load Balancer, nhưng phải trả phí.

## Các bước chuyển (chỉ làm khi anh duyệt)

1. Anh đăng nhập Google Cloud, tạo project và gắn billing (xem cuối trang).
2. Chạy `scripts/gcp-setup.sh`, rồi thêm các GitHub secrets mà script in ra.
3. Merge nhánh `feat/cloudrun-prep` vào `main` (an toàn với Render).
4. Chạy tay workflow **Deploy web Mộc Quả lên Cloud Run**. Kiểm tra địa chỉ `https://mocqua-….a.run.app`: trang chủ, sản phẩm, `/admin` đăng nhập được, giá khớp với `catalog-live`.
5. Gắn tên miền:
   ```
   gcloud beta run domain-mappings create --service mocqua --domain mocqua.com --region asia-southeast1
   gcloud beta run domain-mappings create --service mocqua --domain www.mocqua.com --region asia-southeast1
   ```
   Mỗi lệnh sẽ in ra bản ghi DNS cần thêm. Ở PA Việt Nam: đổi A của `mocqua.com` sang IP Google được cấp (thường là các bản ghi A/AAAA), đổi `www` sang CNAME `ghs.googlehosted.com`. Trước khi đổi, ghi lại giá trị cũ để còn quay về.
6. Chờ chứng chỉ SSL được cấp (thường khoảng 15 phút, có thể tới 24 giờ). Kiểm tra đặt thử một đơn: Telegram và Google Sheets phải nhận được đơn.
7. Bật tự deploy khi push `main`: bỏ ghi chú 2 dòng `push:` trong `deploy-cloudrun.yml`.
8. Tắt cron giữ thức của mocqua trên cron-job.org: đăng nhập cron-job.org, tìm job gọi `mocqua.com` hoặc `mocqua.onrender.com`, rồi **Disable** (hoặc xoá) job đó. **Không** đụng job của ai-server hay h79 nếu có.
9. Giữ service `mocqua` trên Render thêm vài tuần để dự phòng, nhưng tạm ngừng (suspend) để không tốn giờ. Nếu vẫn cần mở lại web trong lúc chờ thì mở Render như đã hẹn.

## Quay về Render

1. Ở PA Việt Nam, trả DNS về như cũ: `mocqua.com` A `216.24.57.1`, `www` CNAME `mocqua.onrender.com`.
2. Trên Render, bỏ tạm ngừng (resume) service `mocqua` và deploy lại `main` nếu cần.
3. Bật lại cron giữ thức của mocqua trên cron-job.org nếu vẫn dùng Render.
4. Tắt workflow deploy Cloud Run để không deploy nhầm.

DNS có thể mất từ vài phút tới vài giờ để cập nhật.

## Anh cần làm gì trên Google Cloud (một lần)

1. Đăng nhập [console.cloud.google.com](https://console.cloud.google.com) bằng **một tài khoản Google thật của anh**, bật xác minh 2 bước. Không tạo thêm tài khoản phụ.
2. Tạo project mới, tên đề xuất **`mocqua-web`** (nếu tên này đã có người dùng thì thêm số, ví dụ `mocqua-web-2026`).
3. Vào **Billing**, tạo hoặc chọn tài khoản thanh toán và gắn thẻ đứng tên anh, rồi liên kết với project. Cloud Run bắt buộc có billing, nhưng trong hạn mức miễn phí thì không bị trừ tiền.
4. Báo lại để mình chạy `gcloud auth login` trên máy (anh chỉ cần xác nhận đăng nhập), rồi mình chạy script cài đặt.
