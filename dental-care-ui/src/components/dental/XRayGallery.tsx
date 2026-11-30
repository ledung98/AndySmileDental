import { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { toast } from 'sonner';
import { X } from 'lucide-react';
import { getDoctorXRayList, getPatientXRayList, deleteXRay, type XRayImageResponse } from '../../api/xrayApi';
import { getCommandErrorMessage } from '../../utils/errorUtils';
import DialogA11y from "../shared/DialogA11y";
import ConfirmModal from "../shared/ConfirmModal";

interface Props {
  medicalRecordId: string;
  /** Khi true: ẩn nút xóa (bệnh nhân xem, hoặc hồ sơ đã khoá) */
  readonly?: boolean;
  /** Danh sách ảnh mới được thêm từ XRayUploader trong session này */
  newImages?: XRayImageResponse[];
  /** 'doctor' (mặc định) hoặc 'patient', quyết định API nào được gọi */
  role?: 'doctor' | 'patient';
  /** Bổ sung sau hoàn thành: xoá ảnh phải kèm lý do */
  requireReason?: boolean;
  amendReason?: string;
  onReasonMissing?: () => void;
}

export default function XRayGallery({
  medicalRecordId, readonly = false, newImages = [], role = 'doctor',
  requireReason = false, amendReason = '', onReasonMissing,
}: Props) {
  const [images, setImages] = useState<XRayImageResponse[]>([]);
  const [lightbox, setLightbox] = useState<XRayImageResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [pendingDelete, setPendingDelete] = useState<XRayImageResponse | null>(null);
  const [deleting, setDeleting] = useState(false);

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
  }, [medicalRecordId, role]);

  /* Thêm ảnh mới vào đầu danh sách khi upload thành công; xử lý ngay lúc render khi ảnh mới nhất đổi */
  const latestNew = newImages.length > 0 ? newImages[newImages.length - 1] : null;
  const [mergedLatestId, setMergedLatestId] = useState<XRayImageResponse['id'] | null>(null);
  if (latestNew && latestNew.id !== mergedLatestId) {
    setMergedLatestId(latestNew.id);
    setImages((prev) => (prev.some((img) => img.id === latestNew.id) ? prev : [latestNew, ...prev]));
  }

  // Mở hộp xác nhận; khi bổ sung sau hoàn thành thì cần lý do trước
  const askDelete = (image: XRayImageResponse) => {
    if (requireReason && !amendReason.trim()) {
      onReasonMissing?.();
      return;
    }
    setPendingDelete(image);
  };

  const handleDelete = async () => {
    if (!pendingDelete) return;
    setDeleting(true);
    try {
      await deleteXRay(pendingDelete.id, requireReason ? amendReason.trim() : undefined);
      setImages((prev) => prev.filter((img) => img.id !== pendingDelete.id));
      toast.success('Đã xóa ảnh');
      if (lightbox?.id === pendingDelete.id) setLightbox(null);
      setPendingDelete(null);
    } catch (error) {
      toast.error(getCommandErrorMessage(error, 'Chưa xóa được ảnh, vui lòng thử lại'));
    } finally {
      setDeleting(false);
    }
  };

  if (loading) {
    return (
      <div className="grid grid-cols-3 gap-3" aria-label="Đang tải ảnh X-quang">
        {[0, 1, 2].map((i) => <div key={i} className="h-28 animate-pulse rounded-lg bg-neutral-100" />)}
      </div>
    );
  }

  if (images.length === 0) {
    return <p className="text-sm text-neutral-400">Chưa có ảnh X-quang nào.</p>;
  }

  const imageName = (img: XRayImageResponse) => img.caption || `ảnh X-quang ngày ${new Date(img.uploadedAt).toLocaleDateString('vi-VN')}`;

  return (
    <>
      {/* Grid thumbnail: ảnh là nút để mở bằng bàn phím; nút xoá luôn hiện, không chỉ khi rê chuột */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
        {images.map((img) => (
          <div key={img.id} className="relative rounded-lg overflow-hidden border border-neutral-200 bg-neutral-100">
            <button
              type="button"
              className="block w-full focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-dental-600"
              onClick={() => setLightbox(img)}
              aria-label={`Xem ${imageName(img)}`}
            >
              <img src={img.imageUrl} alt="" className="w-full h-28 object-cover" />
            </button>
            {img.caption && (
              <p className="pointer-events-none absolute bottom-0 left-0 right-0 bg-neutral-900/60 text-white text-xs px-2 py-1 truncate">
                {img.caption}
              </p>
            )}
            {!readonly && (
              <button
                type="button"
                onClick={() => askDelete(img)}
                className="absolute top-1 right-1 flex items-center justify-center w-8 h-8 rounded-full bg-neutral-900/70 text-white hover:bg-red-600"
                aria-label={`Xóa ${imageName(img)}`}
                title="Xóa ảnh"
              >
                <X size={14} aria-hidden="true" />
              </button>
            )}
          </div>
        ))}
      </div>

      {/* Lightbox ra body để không bị transform của trang làm lệch */}
      {lightbox && createPortal(
        <div
          className="fixed inset-0 z-[100] bg-neutral-950/85 flex items-center justify-center p-4"
          onClick={() => setLightbox(null)}
        >
          <DialogA11y onClose={() => setLightbox(null)} />
          <div
            role="dialog"
            aria-modal="true"
            aria-label={imageName(lightbox)}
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
              aria-label="Đóng ảnh"
              className="absolute -top-3 -right-3 w-9 h-9 rounded-full bg-neutral-700 text-white flex items-center justify-center hover:bg-neutral-500"
            >
              <X size={16} aria-hidden="true" />
            </button>
          </div>
        </div>,
        document.body,
      )}

      {pendingDelete && createPortal(
        <ConfirmModal
          title="Xóa ảnh X-quang"
          message={`Xóa ${imageName(pendingDelete)}? Ảnh sẽ bị gỡ khỏi phiếu khám và không khôi phục được.`}
          confirmLabel="Xóa ảnh"
          confirmVariant="danger"
          submitting={deleting}
          onConfirm={handleDelete}
          onCancel={() => setPendingDelete(null)}
        />,
        document.body,
      )}
    </>
  );
}
