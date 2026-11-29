'use client';

import { useCallback, useEffect, useState } from 'react';
import Image from 'next/image';
import { useTranslations } from 'next-intl';
import { ChevronLeft, ChevronRight, X } from 'lucide-react';
import { cn } from '@/lib/utils';

export interface GalleryItem {
  id: string;
  type?: string;
  url: string;
  width?: number | null;
  height?: number | null;
}

/** Xem ảnh toàn màn hình: phím ← → để chuyển, Esc để đóng. Nơi gọi gắn key={index} để mỗi lần mở tạo lại state. */
export function Lightbox({ items, index, onClose }: { items: GalleryItem[]; index: number | null; onClose: () => void }) {
  const t = useTranslations('community');
  const [current, setCurrent] = useState(index ?? 0);
  const open = index !== null;

  const go = useCallback((d: number) => setCurrent((c) => (c + d + items.length) % items.length), [items.length]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
      if (e.key === 'ArrowRight') go(1);
      if (e.key === 'ArrowLeft') go(-1);
    };
    document.addEventListener('keydown', onKey);
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.removeEventListener('keydown', onKey);
      document.body.style.overflow = prev;
    };
  }, [open, go, onClose]);

  if (!open || !items[current]) return null;

  return (
    <div role="dialog" aria-modal="true" aria-label={t('media_viewer')} className="fixed inset-0 z-[100] flex items-center justify-center bg-black/95" onClick={onClose}>
      <button type="button" onClick={onClose} aria-label={t('close')} className="absolute right-3 top-3 z-10 rounded-full bg-white/10 p-2 text-white hover:bg-white/20">
        <X className="size-6" aria-hidden="true" />
      </button>
      {items.length > 1 && (
        <span className="absolute left-4 top-4 rounded-full bg-white/10 px-3 py-1 text-xs font-semibold text-white">
          {current + 1} / {items.length}
        </span>
      )}
      <div className="relative h-[85vh] w-[94vw] max-w-5xl" onClick={(e) => e.stopPropagation()}>
        <Image src={items[current].url} alt="" fill sizes="94vw" className="object-contain" unoptimized />
      </div>
      {items.length > 1 && (
        <>
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              go(-1);
            }}
            aria-label={t('previous')}
            className="absolute left-2 top-1/2 -translate-y-1/2 rounded-full bg-white/10 p-2 text-white hover:bg-white/20 sm:left-6"
          >
            <ChevronLeft className="size-7" aria-hidden="true" />
          </button>
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              go(1);
            }}
            aria-label={t('next')}
            className="absolute right-2 top-1/2 -translate-y-1/2 rounded-full bg-white/10 p-2 text-white hover:bg-white/20 sm:right-6"
          >
            <ChevronRight className="size-7" aria-hidden="true" />
          </button>
        </>
      )}
    </div>
  );
}

/**
 * Lưới ảnh kiểu Facebook:
 * 1 ảnh theo tỉ lệ thật · 2 ảnh chia đôi · 3 ảnh: 1 lớn trên + 2 dưới · 4 ảnh 2×2 · 5+: 2 trên + 3 dưới, ô cuối "+N".
 */
export function MediaGrid({ media }: { media: GalleryItem[] }) {
  const t = useTranslations('community');
  const [open, setOpen] = useState<number | null>(null);
  if (media.length === 0) return null;

  const n = media.length;
  const shown = media.slice(0, n >= 5 ? 5 : n);
  const extra = n - shown.length;

  const cell = (m: GalleryItem, i: number, className: string) => (
    <button
      key={m.id}
      type="button"
      onClick={() => setOpen(i)}
      aria-label={t('open_media', { n: i + 1 })}
      className={cn('group relative overflow-hidden bg-slate-100 dark:bg-stone-800', className)}
    >
      <Image src={m.url} alt="" fill sizes="(max-width: 768px) 100vw, 680px" className="object-cover transition-opacity group-hover:opacity-95" unoptimized />
      {i === shown.length - 1 && extra > 0 && (
        <span className="absolute inset-0 flex items-center justify-center bg-black/45 text-3xl font-bold text-white">+{extra}</span>
      )}
    </button>
  );

  // Ảnh đơn: giữ tỉ lệ thật (giới hạn từ ngang 16:9 tới dọc 4:5)
  const single = shown[0];
  const ratio = single.width && single.height ? Math.min(16 / 9, Math.max(4 / 5, single.width / single.height)) : 4 / 3;

  return (
    <>
      {n === 1 && <div className="relative w-full overflow-hidden" style={{ aspectRatio: String(ratio) }}>{cell(single, 0, 'absolute inset-0')}</div>}
      {n === 2 && <div className="grid aspect-2/1 grid-cols-2 gap-0.5">{shown.map((m, i) => cell(m, i, 'h-full'))}</div>}
      {n === 3 && (
        <div className="grid aspect-square grid-cols-2 grid-rows-[2fr_1fr] gap-0.5">
          {cell(shown[0], 0, 'col-span-2')}
          {cell(shown[1], 1, '')}
          {cell(shown[2], 2, '')}
        </div>
      )}
      {n === 4 && <div className="grid aspect-square grid-cols-2 grid-rows-2 gap-0.5">{shown.map((m, i) => cell(m, i, ''))}</div>}
      {n >= 5 && (
        <div className="grid aspect-square grid-cols-6 grid-rows-[3fr_2fr] gap-0.5">
          {shown.map((m, i) => cell(m, i, i < 2 ? 'col-span-3' : 'col-span-2'))}
        </div>
      )}
      <Lightbox key={open ?? 'closed'} items={media} index={open} onClose={() => setOpen(null)} />
    </>
  );
}
