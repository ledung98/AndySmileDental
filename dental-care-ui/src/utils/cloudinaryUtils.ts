/**
 * Chèn Cloudinary transformation vào URL ảnh để crop thông minh theo khuôn mặt.
 * Dùng gravity=face để Cloudinary tự detect vị trí mặt và căn giữa crop vào đó.
 * Nếu URL không phải Cloudinary (hoặc rỗng), trả về URL gốc không sửa.
 *
 * @param url      URL ảnh gốc từ Cloudinary
 * @param width    Chiều rộng output (px)
 * @param height   Chiều cao output (px)
 */
export function cloudinaryFaceCrop(
  url: string | undefined | null,
  width = 400,
  height = 400,
): string {
  if (!url || !url.includes('res.cloudinary.com')) return url ?? '';
  const marker = '/upload/';
  const idx = url.indexOf(marker);
  if (idx === -1) return url;
  const transform = `c_fill,g_face,w_${width},h_${height}`;
  return url.slice(0, idx + marker.length) + transform + '/' + url.slice(idx + marker.length);
}
