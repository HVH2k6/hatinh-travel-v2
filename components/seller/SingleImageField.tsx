'use client';

import { useRef, useState } from 'react';
import Image from 'next/image';
import { ImagePlus, Loader2, Trash2 } from 'lucide-react';
import { IMAGE_ACCEPT, UploadError, uploadImage } from '@/lib/community/upload-image';
import { cn } from '@/lib/utils';

/** Ô chọn 1 ảnh (logo, ảnh bìa…): tải lên ngay khi chọn, trả URL qua onChange */
export function SingleImageField({
  label,
  value,
  onChange,
  aspect = 'square',
  hint,
}: {
  label: string;
  value: string;
  onChange: (url: string) => void;
  aspect?: 'square' | 'wide';
  hint?: string;
}) {
  const ref = useRef<HTMLInputElement>(null);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState('');

  const pick = async (file?: File) => {
    if (!file) return;
    setError('');
    setUploading(true);
    try {
      onChange((await uploadImage(file)).url);
    } catch (e) {
      const code = e instanceof UploadError ? e.code : 'failed';
      setError(code === 'bad_type' ? 'Chỉ hỗ trợ ảnh JPG, PNG, WEBP hoặc GIF.' : code === 'too_large' ? 'Ảnh vượt quá 10MB.' : 'Không tải lên được ảnh, vui lòng thử lại.');
    } finally {
      setUploading(false);
      if (ref.current) ref.current.value = '';
    }
  };

  const box = aspect === 'wide' ? 'aspect-[3/1] w-full' : 'aspect-square w-32';

  return (
    <div className="space-y-2">
      <p className="text-sm font-medium text-slate-900">{label}</p>
      <div className={cn('group relative overflow-hidden rounded-lg border-2 border-dashed border-slate-300 bg-slate-50', box, value && 'border-solid border-slate-200')}>
        {value ? (
          <>
            <Image src={value} alt="" fill sizes="(max-width: 768px) 100vw, 600px" className="object-cover" unoptimized />
            <div className="absolute inset-x-2 bottom-2 flex justify-end gap-1.5">
              <button type="button" onClick={() => ref.current?.click()} className="rounded-md bg-white/95 px-2 py-1 text-xs font-semibold text-slate-700 shadow hover:bg-white">
                Đổi ảnh
              </button>
              <button type="button" onClick={() => onChange('')} aria-label={`Xoá ${label.toLowerCase()}`} className="rounded-md bg-white/95 p-1.5 text-red-600 shadow hover:bg-white">
                <Trash2 className="size-3.5" aria-hidden="true" />
              </button>
            </div>
          </>
        ) : (
          <button
            type="button"
            onClick={() => ref.current?.click()}
            disabled={uploading}
            className="flex size-full flex-col items-center justify-center gap-1.5 text-sm font-medium text-slate-500 hover:text-orange-600 disabled:cursor-wait"
          >
            {uploading ? <Loader2 className="size-6 animate-spin" aria-hidden="true" /> : <ImagePlus className="size-6" aria-hidden="true" />}
            {uploading ? 'Đang tải…' : 'Chọn ảnh'}
          </button>
        )}
        {uploading && value && (
          <div className="absolute inset-0 flex items-center justify-center bg-white/70">
            <Loader2 className="size-6 animate-spin text-orange-600" aria-hidden="true" />
          </div>
        )}
      </div>
      {error ? <p className="text-sm text-red-600">{error}</p> : hint && <p className="text-xs text-slate-500">{hint}</p>}
      <input ref={ref} type="file" accept={IMAGE_ACCEPT} hidden onChange={(e) => pick(e.target.files?.[0])} />
    </div>
  );
}
