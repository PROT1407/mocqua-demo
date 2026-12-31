# Chuyển bot Messenger Mộc Quả sang Cloudflare Workers

Trạng thái: **chỉ chuẩn bị, chưa chuyển**. Webhook Messenger vẫn trỏ về Render: `https://ai-server-u9ob.onrender.com/webhook/facebook`.

Mã nguồn: `workers/messenger/`. Worker dùng lại các module của `ai-server/src/`, nên câu trả lời, cách gom tin (chờ 4 giây, tối đa 12 giây), báo đơn và chuyển nhân viên giống bản cũ. Mỗi khách Messenger có một Durable Object SQLite lưu lịch sử trò chuyện, trạng thái tạm dừng, giới hạn lượt nhắn và đơn đã báo. Dùng gói miễn phí của Cloudflare.

## Các phần phụ thuộc

- H79 Gold không gọi `ai-server` của Mộc Quả. H79 có service riêng (`h79-ai-server-oregon`). `/api/h79gold` trên `ai-server` chỉ là cổng giữ chỗ, trả 503.
- Web Mộc Quả gọi `ai-server` ở hai chỗ: trình duyệt gọi `GET /health` để đánh thức máy, và máy chủ cửa hàng gọi `POST /api/landing-copy` để viết bài landing.
- Worker có `/webhook/facebook`, `/health` (và `/`), cùng `POST /api/landing-copy`. Phần landing chỉ cho trình duyệt từ `https://mocqua.com` và `https://www.mocqua.com`; máy chủ cửa hàng gọi trực tiếp không kèm Origin vẫn được nhận.
- Worker **không** có `/api/mocqua` (trợ lý web) và `/api/h79gold`. Trong mã nguồn hiện tại chưa thấy trang nào gọi hai cổng này.

## Anh cần làm gì

### 1. Tạo tài khoản Cloudflare

1. Vào [dash.cloudflare.com/sign-up](https://dash.cloudflare.com/sign-up), tạo tài khoản bằng email chính của anh. Chọn gói **Free**.
2. Bật xác thực 2 bước: **My Profile → Security → Two-factor authentication**.
3. Lần đầu mở **Workers & Pages**, nếu Cloudflare hỏi tên miền phụ `workers.dev` thì đặt một tên. Không cần chuyển DNS của mocqua.com sang Cloudflare và không cần gắn thẻ.

### 2. Tạo API token

1. Mở [dash.cloudflare.com/profile/api-tokens](https://dash.cloudflare.com/profile/api-tokens) (**My Profile → API Tokens**) → **Create Token** → **Create Custom Token**.
2. Đặt tên `mocqua-messenger-deploy`. Ở **Permissions**, thêm đúng 2 quyền:
   - **Account** → **Workers Scripts** → **Edit**
   - **Account** → **Account Settings** → **Read** (quyền đọc tài khoản)
3. Ở **Account Resources**, chọn **Include** → tài khoản của anh.
4. Bấm **Continue to summary** → **Create Token**. Cloudflare chỉ hiện token một lần.

### 3. Lấy Account ID

Trong Cloudflare, mở **Workers & Pages** (hoặc trang chính của tài khoản), tìm **Account ID** ở mục **Account details** và bấm copy. Cũng có thể lấy chuỗi 32 ký tự nằm ngay sau `dash.cloudflare.com/` trên địa chỉ trình duyệt.

### 4. Lưu secret vào GitHub

Vào repo `PROT1407/mocqua-demo` → **Settings → Secrets and variables → Actions → New repository secret**. Không gửi giá trị qua chat.

| Secret trên GitHub | Lấy từ đâu |
|---|---|
| `CLOUDFLARE_API_TOKEN` | API token ở bước 2 |
| `CLOUDFLARE_ACCOUNT_ID` | Account ID ở bước 3 |
| `MESSENGER_FB_VERIFY_TOKEN` | `FB_VERIFY_TOKEN` |
| `MESSENGER_FB_APP_SECRET` | `FB_APP_SECRET` |
| `MESSENGER_FB_PAGE_ACCESS_TOKEN` | `FB_PAGE_ACCESS_TOKEN` |
| `MESSENGER_GEMINI_API_KEY` | `GEMINI_API_KEY` |
| `MESSENGER_TELEGRAM_BOT_TOKEN` | `TELEGRAM_BOT_TOKEN` |
| `MESSENGER_TELEGRAM_CHAT_ID` | `TELEGRAM_CHAT_ID` |

Sáu dòng cuối copy từ [Environment của service ai-server trên Render](https://dashboard.render.com/web/srv-dbo0pik9v7es73e01fqg/env). Workflow sẽ đặt lên Worker bằng đúng tên cũ (bỏ tiền tố `MESSENGER_`). Dùng tên riêng trên GitHub để không ghi đè các secret có sẵn mà phần tự đăng bài Fanpage đang dùng.

Nếu `MESSENGER_FB_PAGE_ACCESS_TOKEN` trống, workflow dùng secret có sẵn `FB_PAGE_ACCESS_TOKEN` của phần tự đăng bài Fanpage. Nếu `MESSENGER_GEMINI_API_KEY` trống, workflow dùng secret có sẵn `GEMINI_API_KEY`.

Hai biến Telegram không bắt buộc, nhưng nếu thiếu thì anh không nhận được báo đơn và yêu cầu gặp nhân viên. Hiện danh sách biến của Render `ai-server` chưa có hai biến này; có thể dùng cùng bot Telegram với cửa hàng Mộc Quả nếu muốn bật thông báo.

Các biến còn lại trên Render:
- `GEMINI_MODEL`, `MOCQUA_CATALOG_URL`: đã đặt sẵn trong `workers/messenger/wrangler.toml`. `MOCQUA_CATALOG_URL=https://mocqua.com/api/danh-muc`, `SHOP_PUBLIC_URL=https://mocqua.com`. Tên miền mocqua.com giữ nguyên khi web chuyển sang Google Cloud Run.
- `CATALOG_GITHUB_TOKEN`: mã bot Messenger không đọc biến này, không cần chuyển.
- `NODE_ENV`: không cần trên Workers.

### 5. Deploy Worker (chưa đổi webhook)

Workflow [Deploy bot Messenger lên Cloudflare Workers](../.github/workflows/deploy-messenger-worker.yml) đang tắt. Chỉ bật sau khi đã thêm token.

1. GitHub chỉ hiện nút chạy tay khi file workflow đã nằm trên nhánh `main`, nên trước tiên cần duyệt và merge PR này. Merge chưa đổi webhook Messenger.
2. Vào **Settings → Secrets and variables → Actions → Variables → New repository variable**, đặt tên `CLOUDFLARE_DEPLOY_ENABLED`, giá trị `true`.
3. Vào **Actions → Deploy bot Messenger lên Cloudflare Workers → Run workflow**, chọn nhánh `main`, để bật mục nạp khóa bí mật.
4. Trong log bước **Deploy Worker mocqua-messenger**, lấy địa chỉ dạng `https://mocqua-messenger.<tên-miền-phụ>.workers.dev`. Mở `<địa chỉ đó>/health`, phải thấy `{"ok":true}`.

Deploy Worker chưa làm tin nhắn chuyển sang. Muốn tắt lại workflow thì xóa biến `CLOUDFLARE_DEPLOY_ENABLED` hoặc đặt thành `false`.

## Chuyển webhook sang Worker

Chỉ làm khi Worker đã deploy và có đủ khóa. Nên chuyển lúc ít khách.

1. Mở [Meta for Developers](https://developers.facebook.com/apps/2751740915291598) → app **H79 Fanpage** (ID `2751740915291598`) → **Messenger → Messenger API Settings** (hoặc **Webhooks → Page**) → phần cấu hình webhook.
2. Ghi lại Callback URL hiện tại để phòng khi cần quay về.
3. Đổi **Callback URL** thành:
   `https://mocqua-messenger.<tên-miền-phụ>.workers.dev/webhook/facebook`
4. **Verify token**: nhập đúng giá trị `FB_VERIFY_TOKEN` đã nạp cho Worker (`MESSENGER_FB_VERIFY_TOKEN`). Bấm **Verify and save**. Giữ nguyên các trường đăng ký (messages, message_echoes, messaging_postbacks) như trước.
5. Nhắn thử cho Page Mộc Quả một câu hỏi sản phẩm và kiểm tra bot trả lời.
6. Trước khi đổi bước này, hãy xem app Meta đó có đang nhận webhook cho Page nào khác không. Nếu có Page khác dùng chung Callback URL, toàn bộ tin của các Page đó cũng sẽ chuyển sang Worker.

Sau vài ngày chạy ổn, có thể chuyển phần viết bài landing: trên service web Mộc Quả (Google Cloud Run), đặt `AI_SERVER_URL` bằng địa chỉ Worker (không thêm đường dẫn). Đặt `AI_SERVER_HEALTH_URL=off` để trình duyệt không gọi đánh thức Render nữa. Kiểm tra tạo thử một bài landing, rồi mới tạm ngừng Render `ai-server`. Nếu chưa đổi hai biến này, chưa nên tắt Render.

## Quay về Render (rollback)

1. Nếu Render `ai-server` đã bị tạm ngừng hoặc đang ngủ: vào Render bật lại service và mở `https://ai-server-u9ob.onrender.com/health` cho tới khi thấy `{"ok":true}`.
2. Trong app Meta **H79 Fanpage**, đổi lại **Callback URL**:
   `https://ai-server-u9ob.onrender.com/webhook/facebook`
   dùng **Verify token** cũ đang lưu trên Render `ai-server`, rồi bấm **Verify and save**.
3. Nếu đã đổi phần web: đặt lại `AI_SERVER_URL` về `https://ai-server-u9ob.onrender.com` (hoặc xóa biến để dùng mặc định) và khôi phục `AI_SERVER_HEALTH_URL`.
4. Nhắn thử cho Page để kiểm tra.

Lịch sử trò chuyện không đồng bộ giữa Render và Cloudflare. Sau khi chuyển qua lại, bot bắt đầu trò chuyện mới; lịch sử vốn chỉ giữ 1 giờ. Giữ Render `ai-server` làm dự phòng cho tới khi chắc chắn không cần quay về.

## Hạn mức gói miễn phí

- Workers: 100.000 request/ngày, 10 ms CPU mỗi request. Thời gian chờ Gemini, Facebook và danh mục không tính vào CPU. Nếu vượt hạn mức ngày, Cloudflare từ chối request cho tới ngày sau, không tự trừ tiền trên gói Free.
- Durable Objects SQLite có trong gói Free. Danh mục được lấy trực tiếp và giữ tạm trong bộ nhớ của Durable Object 2 phút; nếu cửa hàng lỗi thì dùng bản danh mục đóng gói sẵn.
- Cảnh báo lỗi Gemini và lỗi danh mục trước đây giới hạn chung toàn máy chủ; trên Worker giới hạn này tính theo từng khách (10 phút/khách), đồng thời vẫn cách nhau ít nhất 1 phút trong cùng một khách.

## Chạy và kiểm thử trên máy

```sh
cd workers/messenger
npm ci
npm test
npx wrangler dev --local
npx wrangler deploy --dry-run
```

Kiểm thử Worker dùng dữ liệu giả, không gọi Gemini hay Facebook thật. Bản Render vẫn chạy `cd ai-server && npm run check`.
