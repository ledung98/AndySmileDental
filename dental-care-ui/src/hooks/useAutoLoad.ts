import { useEffect } from 'react';

// Chạy tác vụ ở microtask ngay sau effect; trả về hàm huỷ để bỏ tác vụ nếu effect đã cleanup trước đó.
// Nhờ vậy setState nằm trong callback bất đồng bộ, và StrictMode mount hai lần chỉ gửi một request.
export function runAfterEffect(task: () => void): () => void {
  let active = true;
  queueMicrotask(() => {
    if (active) task();
  });
  return () => {
    active = false;
  };
}

// Gọi hàm tải dữ liệu mỗi khi hàm đó đổi (tức các dependency của useCallback đổi), sau khi effect chạy xong
export default function useAutoLoad(load: () => unknown): void {
  useEffect(() => runAfterEffect(() => { void load(); }), [load]);
}
