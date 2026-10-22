import { useEffect, useState } from 'react';
import { toast } from 'sonner';
import { getDoctorXRayList, getPatientXRayList, deleteXRay, type XRayImageResponse } from '../../api/xrayApi';

interface Props {
  medicalRecordId: string;
  /** Khi true: ẩn nút xóa và nút upload (chế độ readonly cho bệnh nhân hoặc sau ngày khám) */
  readonly?: boolean;
  /** Danh sách ảnh mới được thêm từ XRayUploader trong session này */
  newImages?: XRayImageResponse[];
  /** 'doctor' (mặc định) hoặc 'patient' — quyết định API nào được gọi */
  role?: 'doctor' | 'patient';
}

export default function XRayGallery({ medicalRecordId, readonly = false, newImages = [], role = 'doctor' }: Props) {
  const [images, setImages] = useState<XRayImageResponse[]>([]);
  const [lightbox, setLightbox] = useState<XRayImageResponse | null>(null);
  const [loading, setLoading] = useState(true);

  /* Load danh sách ảnh khi mount */
  useEffect(() => {
    const load = async () => {
      try {
        const list = role === 'patient'
          ? await getPatientXRayList(medicalRecordId)
          : await getDoctorXRayList(medicalRecordId);
        setImages(list);
      } catch {
        toast.error('Không thể tải danh sách ảnh X-quang');
      } finally {
        setLoading(false);
      }
    };
    load();
  }, [medicalRecordId]);

  /* Thêm ảnh mới vào đầu danh sách khi upload thành công */
  useEffect(() => {
    if (newImages.length > 0) {
      const latest = newImages[newImages.length - 1];
      setImages((prev) => {
        const exists = prev.some((img) => img.id === latest.id);
        return exists ? prev : [latest, ...prev];
      });
    }
  }, [newImages]);

  const handleDelete = async (image: XRayImageResponse) => {
    try {
      await deleteXRay(image.id);
      setImages((prev) => prev.filter((img) => img.id !== image.id));
      toast.success('Đã xóa ảnh');
      if (lightbox?.id === image.id) setLightbox(null);
    } catch {
      toast.error('Xóa ảnh thất bại');
    }
  };

  if (loading) {
    return <p className="text-sm text-neutral-400">Đang tải ảnh...</p>;
  }

  if (images.length === 0) {
    return <p className="text-sm text-neutral-400">Chưa có ảnh X-quang nào.</p>;
  }

  return (
    <>
      {/* Grid thumbnail */}
      <div className="grid grid-cols-3 gap-3">
        {images.map((img) => (
          <div key={img.id} className="relative group rounded-lg overflow-hidden border border-neutral-200 bg-neutral-100">
            <img
              src={img.imageUrl}
              alt={img.caption ?? 'X-quang'}
              className="w-full h-28 object-cover cursor-pointer"
              onClick={() => setLightbox(img)}
            />
            {img.caption && (
              <p className="absolute bottom-0 left-0 right-0 bg-neutral-900/60 text-white text-xs px-2 py-1 truncate">
                {img.caption}
              </p>
            )}
            {!readonly && (
              <button
                type="button"
                onClick={() => handleDelete(img)}
                className="absolute top-1 right-1 hidden group-hover:flex items-center justify-center w-6 h-6 rounded-full bg-red-500 text-white text-xs"
                title="Xóa ảnh"
              >
                ✕
              </button>
            )}
          </div>
        ))}
      </div>

      {/* Lightbox fullscreen */}
      {lightbox && (
        <div
          className="fixed inset-0 z-50 bg-neutral-950/85 flex items-center justify-center p-4"
          onClick={() => setLightbox(null)}
        >
          <div
            className="relative max-w-3xl w-full"
            onClick={(e) => e.stopPropagation()}
          >
            <img
              src={lightbox.imageUrl}
              alt={lightbox.caption ?? 'X-quang'}
              className="w-full max-h-[80vh] object-contain rounded-xl"
            />
            {lightbox.caption && (
              <p className="mt-2 text-center text-white text-sm">{lightbox.caption}</p>
            )}
            <button
              type="button"
              onClick={() => setLightbox(null)}
              className="absolute -top-3 -right-3 w-8 h-8 rounded-full bg-neutral-700 text-white flex items-center justify-center hover:bg-neutral-500"
            >
              ✕
            </button>
          </div>
        </div>
      )}
    </>
  );
}
