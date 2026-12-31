# Web Mộc Quả trên Google Cloud Run

Trạng thái (31/12/2026): **mocqua.com và www.mocqua.com đã chạy HTTPS trên Cloud Run.** DNS được chuyển lúc 13:47 (giờ VN) và kiểm tra lại lúc 16:00 cùng ngày.
Mỗi lần push lên `main` sẽ tự deploy lên Cloud Run, trừ khi thay đổi chỉ nằm ở những phần không thuộc web (xem bên dưới).

| Mục | Giá trị |
|---|---|
| Project Google Cloud | `mocqua-web` (số 225311087941), tài khoản chủ shop |
| Service | `mocqua`, vùng `asia-southeast1` |
| Địa chỉ Cloud Run | https://mocqua-tzoi32vdpa-as.a.run.app |
| Cấu hình | min 0, max 2 máy, 512Mi, 1 CPU, tính tiền theo lượt truy cập (cpu throttling), concurrency 80, ai cũng mở được |
| Ảnh Docker | Artifact Registry `asia-southeast1-docker.pkg.dev/mocqua-web/mocqua/mocqua`, chỉ giữ 2 ảnh mới nhất |
| Đăng nhập từ GitHub | Workload Identity Federation, không dùng khoá JSON, chỉ repo `PROT1407/mocqua-demo` |
| Tên miền | Cloud Run domain mapping ở `asia-southeast1` cho `mocqua.com` và `www.mocqua.com` |
| Ngân sách | Chủ shop tự đặt cảnh báo 50.000đ/tháng. Script không tạo ngân sách. |

## Vì sao chuyển

Render miễn phí cho 750 giờ/tháng cho cả tài khoản. ai-server (trả lời Messenger) chạy 24/24 đã gần hết số giờ đó, nên web Mộc Quả từng bị tạm ngừng khi hết giờ.
Cloud Run chỉ chạy khi có khách vào và tính theo lượt truy cập. Mỗi tháng được miễn phí 2 triệu lượt, 180.000 vCPU-giây và 360.000 GiB-giây, nên shop mình dự kiến 0đ.
Cloud Run không cần ping giữ thức.

## Các file liên quan

| File | Việc |
|---|---|
| `Dockerfile` | Node 22 LTS slim, `npm ci --omit=dev`, chạy bằng user `node`, lắng nghe `$PORT`. SQLite và ảnh tải lên ghi vào `/tmp/mocqua` vì đĩa container là tạm thời. |
| `.dockerignore` | Bỏ node_modules, .git, .github, dữ liệu cục bộ, file zip, research, docs. **Giữ `ai-server`** vì `server/catalog.js` và `server/danhmuc.js` dùng chung mã trong `ai-server/src`. |
| `.github/workflows/deploy-cloudrun.yml` | Tự chạy khi push `main`, hoặc chạy tay (`workflow_dispatch`). Sau khi deploy thì kiểm tra `/api/health`, vì Cloud Run giữ riêng `/healthz` nên đường dẫn đó trả 404. |
| `scripts/gcp-setup.sh` | Cài đặt một lần (đã chạy xong). |

### Khi nào tự deploy

Push lên `main` sẽ deploy, **trừ khi** mọi file thay đổi đều nằm trong:
`workers/**` (bot Messenger trên Cloudflare), `scripts/**` (đăng Fanpage, cài đặt GCP), `docs/**`, `research/**`, `.github/workflows/fb-autopost.yml`.
Thay đổi ở `ai-server/**` vẫn deploy, vì web dùng chung mã ở đó.

### Dữ liệu trên đĩa tạm thời

- Giá, tình trạng hết hàng, ảnh, nội dung và trang bán do chủ shop sửa nằm trên nhánh GitHub `catalog-live`, được kéo về khi khởi động. Không mất.
- Đơn hàng có bản sao ở Telegram. Danh sách đơn trong `/admin` và trang tra cứu đơn nằm trong SQLite tạm, nên sẽ trống lại khi máy chủ khởi động lại.
- **Còn thiếu:** `GOOGLE_SHEETS_WEBHOOK_URL` và `GOOGLE_SHEETS_SECRET` chưa được đặt trên Cloud Run, nên đơn chưa được sao chép sang Google Sheets. Khi có giá trị, lưu vào GitHub secrets `MOCQUA_GOOGLE_SHEETS_WEBHOOK_URL` và `MOCQUA_GOOGLE_SHEETS_SECRET`, rồi chạy lại workflow.
- Bảng tham chiếu giá trong `/admin` cũng nằm trong SQLite tạm.

### Biến môi trường trên Cloud Run

Đang đặt: `ADMIN_PASSWORD`, `CATALOG_GITHUB_TOKEN`, `TELEGRAM_BOT_TOKEN`, `TELEGRAM_CHAT_ID`, `SITE_URL`, `SHOP_PUBLIC_URL` (đều là `https://mocqua.com`), `NODE_ENV`.
`BANK_BIN`, `BANK_NAME`, `ACCOUNT_NO`, `ACCOUNT_NAME` không đặt: web dùng mặc định trong `server/contact.js` (Techcombank, đúng tài khoản của shop).
Không cần: `NODE_VERSION`, `GEMINI_API_KEY` (chỉ GitHub Actions đăng Fanpage và bot Messenger dùng).

## Quay về Render (dự phòng)

1. Ở PA Việt Nam, trả DNS về như cũ: `mocqua.com` A `216.24.57.1`, `www` CNAME `mocqua.onrender.com`.
2. Trên Render, bỏ tạm ngừng (resume) service `mocqua` và deploy lại `main` nếu cần.
3. Bật lại cron giữ thức của mocqua trên cron-job.org nếu vẫn dùng Render.
4. Tắt workflow deploy Cloud Run để không deploy nhầm.

DNS có thể mất từ vài phút tới vài giờ để cập nhật. Service `mocqua` trên Render vẫn được giữ làm bản dự phòng.
