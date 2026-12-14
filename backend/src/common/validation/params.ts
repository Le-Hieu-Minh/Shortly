import { z } from 'zod';

/**
 * Tham số `:id` của mọi resource. Sai định dạng UUID → middleware `validate` trả `404 NOT_FOUND`
 * (docs/API.md §1), không để Prisma ném P2023 và không tiết lộ khác biệt giữa "sai id" và "không có".
 */
export const uuidParam = z.object({ id: z.uuid() }).strict();
