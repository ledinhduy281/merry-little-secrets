# Triển khai Merry Little Secrets (24/7 trên Cloud — Miễn phí)

Ứng dụng sử dụng **Next.js (App Router)** + **Turso (LibSQL/SQLite Cloud)** + **Vercel**, hoạt động 24/7 cho tất cả thành viên ngay cả khi bạn tắt laptop.

## Bước 1: Tạo Database Turso Cloud (Miễn phí)
1. Cài Turso CLI hoặc tạo trực tiếp trên [turso.tech](https://turso.tech):
   ```bash
   turso auth signup
   turso db create merry-little-secrets
   turso db show merry-little-secrets --url
   turso db tokens create merry-little-secrets
   ```
2. Lưu lại `DATABASE_URL` (`libsql://...`) và `DATABASE_AUTH_TOKEN`.

## Bước 2: Deploy lên Vercel (Miễn phí)
1. Đẩy thư mục `merry-little-secrets` lên GitHub repository (hoặc chạy `npx vercel` trực tiếp từ thư mục dự án).
2. Trong **Vercel Project → Settings → Environment Variables**, thêm các biến sau:
   - `DATABASE_URL` = URL `libsql://...` của Turso
   - `DATABASE_AUTH_TOKEN` = token Turso vừa tạo
   - `APP_ENCRYPTION_KEY` = chuỗi 64 ký tự hex ngẫu nhiên (tạo bằng `node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"`)
   - `COOKIE_SIGNING_SECRET` = chuỗi 64 ký tự hex ngẫu nhiên khác
   - `ADMIN_USERNAME` = `admin` (hoặc tên bạn muốn)
   - `ADMIN_PASSWORD` = mật khẩu quản trị mạnh của riêng bạn
3. Deploy! Khi mở trang lần đầu, database sẽ tự động tạo bảng và seed 23 thành viên ở trạng thái **Nháp (Draft)**.
4. Đăng nhập `/admin` → kiểm tra thử trong **Sandbox (`/preview`)** → khi sẵn sàng, bấm **Mở sự kiện & Tạo ghép cặp bí mật** để mọi người bắt đầu bốc thăm!
