'use client';

import { useCallback, useEffect, useState } from 'react';
import Image from 'next/image';
import { useTranslations } from 'next-intl';
import { Camera, Loader2 } from 'lucide-react';
import { Link } from '@/i18n/navigation';
import { Lightbox } from './MediaGallery';
import { api } from './shared';

interface Photo {
  id: string;
  source: 'post' | 'check_in';
  url: string;
  created_at: string;
  author: { id: string; username: string | null };
  post_id: string | null;
}

/** "Ảnh từ du khách" trên trang địa điểm: ảnh bài viết gắn địa điểm + ảnh check-in. Không có ảnh → ẩn hẳn khối. */
export function VisitorPhotos({ attractionId }: { attractionId: string }) {
  const t = useTranslations('community');
  const [photos, setPhotos] = useState<Photo[] | null>(null);
  const [total, setTotal] = useState(0);
  const [before, setBefore] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [open, setOpen] = useState<number | null>(null);

  const fetchPage = useCallback(
    (cursor: string | null) =>
      api<{ data: Photo[]; total: number; next_before: string | null }>(
        `/api/community/attractions/${attractionId}/photos?limit=12${cursor ? `&before=${encodeURIComponent(cursor)}` : ''}`,
      ).then((res) => {
        setLoading(false);
        if (!res.ok) return setPhotos((p) => p ?? []);
        setPhotos((p) => (cursor && p ? [...p, ...res.data.data.filter((x) => !p.some((y) => y.id === x.id))] : res.data.data));
        setTotal(res.data.total);
        setBefore(res.data.next_before);
      }),
    [attractionId],
  );

  useEffect(() => {
    fetchPage(null);
  }, [fetchPage]);

  if (!photos || photos.length === 0) return null;

  return (
    <section className="mx-auto max-w-[1200px] px-4 pt-10 sm:px-6" aria-labelledby={`photos-${attractionId}`}>
      <div className="mb-4 flex flex-wrap items-end justify-between gap-2">
        <div>
          <h2 id={`photos-${attractionId}`} className="flex items-center gap-2 text-xl font-bold text-slate-900 dark:text-white">
            <Camera className="size-6 text-orange-600" aria-hidden="true" />
            {t('visitor_photos_title')}
          </h2>
          <p className="text-sm text-slate-500">{t('visitor_photos_count', { count: total })}</p>
        </div>
        <Link href="/community" className="text-sm font-semibold text-orange-700 hover:underline">
          {t('share_your_photos')}
        </Link>
      </div>

      <div className="grid grid-cols-3 gap-1.5 sm:grid-cols-4 lg:grid-cols-6">
        {photos.map((p, i) => (
          <button
            key={p.id}
            type="button"
            onClick={() => setOpen(i)}
            aria-label={t('photo_by', { name: p.author.username || t('anonymous') })}
            className="group relative aspect-square overflow-hidden rounded-lg bg-slate-100"
          >
            <Image src={p.url} alt="" fill sizes="(max-width: 640px) 33vw, 200px" className="object-cover transition-transform duration-300 group-hover:scale-105" unoptimized />
            <span className="absolute inset-x-0 bottom-0 truncate bg-linear-to-t from-black/60 to-transparent px-2 pb-1 pt-4 text-left text-[11px] font-medium text-white opacity-0 transition-opacity group-hover:opacity-100">
              {p.author.username || t('anonymous')}
            </span>
          </button>
        ))}
      </div>

      {before && (
        <button
          type="button"
          disabled={loading}
          onClick={() => {
            setLoading(true);
            fetchPage(before);
          }}
          className="mt-3 flex w-full items-center justify-center gap-1.5 rounded-lg py-2 text-sm font-semibold text-slate-600 hover:bg-slate-100 disabled:opacity-60"
        >
          {loading && <Loader2 className="size-4 animate-spin" aria-hidden="true" />}
          {t('load_more_photos')}
        </button>
      )}

      <Lightbox key={open ?? 'closed'} items={photos.map((p) => ({ id: p.id, type: 'image', url: p.url }))} index={open} onClose={() => setOpen(null)} />
    </section>
  );
}
