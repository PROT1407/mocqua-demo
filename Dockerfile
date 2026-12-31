# Ảnh Docker cho web Mộc Quả (Google Cloud Run hoặc bất kỳ máy chủ container nào).
# Render hiện chạy bằng runtime Node (npm ci / npm start), không dùng file này.
FROM node:22-bookworm-slim

ENV NODE_ENV=production
WORKDIR /app

COPY package.json package-lock.json ./
RUN npm ci --omit=dev --no-audit --no-fund && npm cache clean --force

COPY . .

# Đĩa của container là tạm thời: dữ liệu giá/ảnh do chủ shop sửa được kéo lại từ nhánh
# catalog-live khi khởi động, đơn hàng đã có bản sao ở Google Sheets + Telegram.
# Ghi vào /tmp để chạy được với user không phải root.
RUN mkdir -p /tmp/mocqua/media && chown -R node:node /tmp/mocqua
ENV DB_PATH=/tmp/mocqua/mocqua.sqlite
ENV MEDIA_DIR=/tmp/mocqua/media

USER node

# Cloud Run tự đặt PORT (mặc định 8080); máy chủ đọc process.env.PORT và lắng nghe 0.0.0.0.
EXPOSE 8080
CMD ["node", "--disable-warning=ExperimentalWarning", "server/index.js"]
