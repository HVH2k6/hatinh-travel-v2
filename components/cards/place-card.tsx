import Image from 'next/image';
import { ImageIcon, MapPin, Star } from 'lucide-react';
import { Link } from '@/i18n/navigation';
import { cn } from '@/lib/utils';
import type { FavoriteType } from '@/lib/favorites';
import { SaveButton } from '@/components/favorites/save-button';

export interface PlaceCardProps {
  href: string;
  title: string;
  image?: string | null;
  badge?: string | null;
  location?: string | null;
  // Trạng thái mở cửa: null = không hiển thị
  status?: { label: string; open: boolean } | null;
  meta?: string | null;
  priceCaption?: string | null;
  priceLabel?: string | null;
  // Có thì hiện nút lưu ở góc ảnh
  save?: { type: FavoriteType; id: string };
  // Điểm đánh giá thật; count = 0 thì không hiện
  rating?: { avg: number; count: number } | null;
  // Nhãn đọc cho trình đọc màn hình, vd. "4,5 trên 5 sao, 12 đánh giá"
  ratingLabel?: string;
  className?: string;
}

// Card thống nhất cho địa điểm / đặc sản / văn hoá / bài viết (không dùng hook → chạy được cả server lẫn client).
// Link nằm ở tiêu đề và phủ cả card (after:inset-0) để nút lưu không phải nằm trong thẻ <a>.
export function PlaceCard({
  href,
  title,
  image,
  badge,
  location,
  status,
  meta,
  priceCaption,
  priceLabel,
  save,
  rating,
  ratingLabel,
  className,
}: PlaceCardProps) {
  const showRating = !!rating && rating.count > 0;
  return (
    <article
      className={cn(
        'group relative flex h-full flex-col overflow-hidden rounded-xl border border-slate-200 bg-white transition-colors hover:border-slate-300 has-[a:focus-visible]:ring-2 has-[a:focus-visible]:ring-orange-700/40',
        className
      )}
    >
      <div className="relative aspect-4/3 w-full overflow-hidden bg-slate-100">
        {image ? (
          <Image
            src={image}
            alt=""
            fill
            sizes="(min-width: 1280px) 25vw, (min-width: 768px) 33vw, (min-width: 640px) 50vw, 100vw"
            className="object-cover transition-transform duration-500 group-hover:scale-[1.03]"
          />
        ) : (
          <div className="flex h-full items-center justify-center text-slate-400">
            <ImageIcon className="size-8" aria-hidden="true" />
          </div>
        )}
        {badge && (
          <span className="absolute left-3 top-3 rounded-md bg-slate-900/80 px-2 py-0.5 text-xs font-semibold text-white">
            {badge}
          </span>
        )}
      </div>
      {save && (
        <div className="absolute right-2 top-2 z-10">
          <SaveButton type={save.type} id={save.id} variant="icon" />
        </div>
      )}

      <div className="flex flex-1 flex-col gap-2 p-4">
        {location && (
          <span className="flex items-center gap-1.5 text-sm text-slate-500">
            <MapPin className="size-3.5 shrink-0" aria-hidden="true" />
            <span className="line-clamp-1">{location}</span>
          </span>
        )}
        <h3 className="line-clamp-2 text-base font-semibold leading-snug text-slate-900 group-hover:text-orange-700">
          <Link href={href} className="after:absolute after:inset-0 focus-visible:outline-none">
            {title}
          </Link>
        </h3>
        {(status || meta || showRating) && (
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-slate-600">
            {showRating && (
              <span className="flex items-center gap-1 font-medium text-slate-800">
                <Star className="size-3.5 fill-amber-500 text-amber-500" aria-hidden="true" />
                <span aria-hidden={ratingLabel ? true : undefined}>
                  {rating!.avg.toFixed(1)} <span className="font-normal text-slate-500">({rating!.count})</span>
                </span>
                {ratingLabel && <span className="sr-only">{ratingLabel}</span>}
              </span>
            )}
            {status && (
              <span className={cn('flex items-center gap-1.5 font-medium', status.open ? 'text-teal-700' : 'text-slate-500')}>
                <span className={cn('size-1.5 rounded-full', status.open ? 'bg-teal-700' : 'bg-slate-400')} aria-hidden="true" />
                {status.label}
              </span>
            )}
            {meta && <span>{meta}</span>}
          </div>
        )}
        {priceLabel && (
          <div className="mt-auto flex items-center justify-between border-t border-slate-100 pt-3 text-sm">
            <span className="text-slate-500">{priceCaption}</span>
            <span className="font-semibold text-slate-900">{priceLabel}</span>
          </div>
        )}
      </div>
    </article>
  );
}
