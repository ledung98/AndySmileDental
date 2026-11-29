import { useId, useRef, useState } from 'react';
import { toast } from 'sonner';
import { uploadXRay, type XRayImageResponse } from '../../api/xrayApi';
import { getCommandErrorMessage } from '../../utils/errorUtils';

interface Props {
  medicalRecordId: string;
  onUploaded: (image: XRayImageResponse) => void;
  /** Bổ sung sau hoàn thành: tải ảnh phải kèm lý do */
  requireReason?: boolean;
  amendReason?: string;
  onReasonMissing?: () => void;
}

export default function XRayUploader({ medicalRecordId, onUploaded, requireReason = false, amendReason = '', onReasonMissing }: Props) {
  const inputRef = useRef<HTMLInputElement>(null);
  const captionId = useId();
  const [preview, setPreview] = useState<string | null>(null);
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [caption, setCaption] = useState('');
  const [uploading, setUploading] = useState(false);

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const allowed = ['image/jpeg', 'image/png', 'image/webp'];
    if (!allowed.includes(file.type)) {
      toast.error('Ảnh cần ở dạng JPG, PNG hoặc WEBP');
      return;
    }

    setSelectedFile(file);
    setPreview(URL.createObjectURL(file));
  };

  const handleUpload = async () => {
    if (!selectedFile) return;
    if (requireReason && !amendReason.trim()) {
      onReasonMissing?.();
      return;
    }
    setUploading(true);
    try {
      const result = await uploadXRay(medicalRecordId, selectedFile, caption || undefined,
        requireReason ? amendReason.trim() : undefined);
      onUploaded(result);
      toast.success('Đã tải ảnh X-quang lên');
      handleClear();
    } catch (error) {
      toast.error(getCommandErrorMessage(error, 'Chưa tải được ảnh lên, vui lòng thử lại'));
    } finally {
      setUploading(false);
    }
  };

  const handleClear = () => {
    setSelectedFile(null);
    setPreview(null);
    setCaption('');
    if (inputRef.current) inputRef.current.value = '';
  };

  return (
    <div className="rounded-xl border border-neutral-200 bg-surface-raised p-4 space-y-3">
      <p className="text-sm font-medium text-neutral-700">Thêm ảnh X-quang</p>

      {/* Vùng chọn file */}
      {!preview ? (
        <button
          type="button"
          onClick={() => inputRef.current?.click()}
          className="w-full border-2 border-dashed border-neutral-300 rounded-lg py-8 text-sm text-neutral-500 hover:border-dental-400 hover:text-dental-600 transition-colors"
        >
          Chọn ảnh (JPG, PNG hoặc WEBP)
        </button>
      ) : (
        <div className="relative">
          <img
            src={preview}
            alt="Ảnh vừa chọn"
            className="w-full max-h-56 object-contain rounded-lg border border-neutral-200"
          />
          <button
            type="button"
            onClick={handleClear}
            className="btn btn-secondary absolute top-2 right-2 text-xs py-1 px-2"
          >
            Bỏ chọn
          </button>
        </div>
      )}

      <input
        ref={inputRef}
        type="file"
        accept="image/jpeg,image/png,image/webp"
        className="hidden"
        onChange={handleFileChange}
      />

      <div>
        <label className="form-label" htmlFor={captionId}>Ghi chú ảnh (tuỳ chọn)</label>
        <input
          id={captionId}
          type="text"
          placeholder="Ví dụ: Phim cận chóp răng 16"
          value={caption}
          onChange={(e) => setCaption(e.target.value)}
          className="form-input"
          maxLength={255}
        />
      </div>

      <button
        type="button"
        onClick={handleUpload}
        disabled={!selectedFile || uploading}
        className="btn btn-primary w-full disabled:opacity-50"
      >
        {uploading ? 'Đang tải ảnh lên...' : 'Tải ảnh lên'}
      </button>
    </div>
  );
}
