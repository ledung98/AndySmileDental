// Sinh khóa idempotency mới cho một thao tác command do người dùng khởi tạo.
export const createIdempotencyKey = (): string => crypto.randomUUID();
