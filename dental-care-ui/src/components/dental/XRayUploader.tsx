import { useRef, useState } from 'react';
import { toast } from 'sonner';
import { uploadXRay, type XRayImageResponse } from '../../api/xrayApi';

interface Props {
  medicalRecordId: string;
  onUploaded: (image: XRayImageResponse) => void;
}

export default function XRayUploader({ medicalRecordId, onUploaded }: Props) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [preview, setPreview] = useState<string | null>(null);
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [caption, setCaption] = useState('');
  const [uploading, setUploading] = useState(false);

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const allowed = ['image/jpeg', 'image/png', 'image/webp'];
    if (!allowed.includes(file.type)) {
      toast.error('Chỉ chấp nhận file ảnh JPG, PNG hoặc WEBP');
      return;
    }

    setSelectedFile(file);
    setPreview(URL.createObjectURL(file));
  };

  const handleUpload = async () => {
    if (!selectedFile) return;
    setUploading(true);
    try {
      const result = await uploadXRay(medicalRecordId, selectedFile, caption || undefined);
      onUploaded(result);
      toast.success('Đã tải ảnh X-quang lên');
      setSelectedFile(null);
      setPreview(null);
      setCaption('');
      if (inputRef.current) inputRef.current.value = '';
    } catch {
      toast.error('Không thể tải ảnh lên, vui lòng thử lại');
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
          Nhấn để chọn ảnh (JPG / PNG / WEBP)
        </button>
      ) : (
        <div className="relative">
          <img
            src={preview}
            alt="preview"
            className="w-full max-h-56 object-contain rounded-lg border border-neutral-200"
          />
          <button
            type="button"
            onClick={handleClear}
            className="absolute top-2 right-2 bg-neutral-800/70 text-white text-xs px-2 py-1 rounded hover:bg-red-600 transition-colors"
          >
            Xóa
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

      {/* Ghi chú caption */}
      <input
        type="text"
        placeholder="Ghi chú (không bắt buộc)"
        value={caption}
        onChange={(e) => setCaption(e.target.value)}
        className="input-field w-full text-sm"
        maxLength={255}
      />

      {/* Nút upload */}
      <button
        type="button"
        onClick={handleUpload}
        disabled={!selectedFile || uploading}
        className="btn-primary w-full text-sm disabled:opacity-50"
      >
        {uploading ? 'Đang tải ảnh lên...' : 'Tải ảnh lên'}
      </button>
    </div>
  );
}
