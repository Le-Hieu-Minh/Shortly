import 'dotenv/config';
import { defineConfig } from 'prisma/config';

// DATABASE_URL không bắt buộc ở đây để `prisma generate` (postinstall, CI) chạy được khi không có DB.
// Lệnh migrate sẽ báo lỗi rõ ràng của Prisma nếu thiếu biến này.
export default defineConfig({
  schema: 'prisma/schema.prisma',
  migrations: { path: 'prisma/migrations' },
  ...(process.env.DATABASE_URL ? { datasource: { url: process.env.DATABASE_URL } } : {}),
});
