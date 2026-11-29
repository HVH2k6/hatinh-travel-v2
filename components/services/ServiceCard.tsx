'use client';

import Image from 'next/image';
import { CalendarCheck, ChevronRight, MapPin, Navigation, ShieldCheck, Star } from 'lucide-react';
import { useFormatter, useTranslations } from 'next-intl';
import { Link } from '@/i18n/navigation';
import type { ServiceItem } from '@/lib/data/services';

export const SERVICE_FALLBACK_IMAGE = 'https://images.unsplash.com/photo-1566073771259-6a8506099945?q=80&w=800';

export function useVnd() {
  const format = useFormatter();
  return (amount: number) => format.number(amount, { style: 'currency', currency: 'VND', maximumFractionDigits: 0 });
}

interface ServiceCardProps {
  service: ServiceItem;
  onBook?: (service: ServiceItem) => void;
  compact?: boolean;
}

export function ServiceCard({ service, onBook, compact = false }: ServiceCardProps) {
  const t = useTranslations('services');
  const vnd = useVnd();
  const href = `/services/${service.slug || service.id}`;

  return (
    <article className="group flex flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm transition-all duration-300 hover:-translate-y-0.5 hover:border-orange-500/60 hover:shadow-lg dark:border-stone-800 dark:bg-stone-900">
      <Link href={href} className="relative block aspect-[16/10] w-full overflow-hidden bg-slate-100 dark:bg-stone-950">
        <Image
          src={service.cover_image || SERVICE_FALLBACK_IMAGE}
          alt={service.name}
          fill
          className="object-cover transition-transform duration-500 group-hover:scale-105"
          sizes="(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 33vw"
        />
        <div className="absolute inset-0 bg-gradient-to-t from-slate-900/50 via-transparent to-transparent" />
        <div className="absolute left-3 top-3 flex items-center gap-1.5">
          <span className="rounded-lg bg-slate-900/80 px-2.5 py-1 text-[11px] font-semibold text-white backdrop-blur-md">
            {t(`kind_${service.kind}`)}
          </span>
          {service.is_verified && (
            <span className="flex items-center gap-1 rounded-lg bg-blue-600/90 px-2 py-1 text-[10px] font-bold text-white">
              <ShieldCheck className="size-3" aria-hidden="true" /> {t('verified')}
            </span>
          )}
        </div>
        {typeof service.distance_km === 'number' && (
          <span className="absolute right-3 top-3 flex items-center gap-1 rounded-lg bg-orange-600 px-2.5 py-1 text-[11px] font-bold text-white shadow-md">
            <Navigation className="size-3" aria-hidden="true" /> {t('distance_km', { km: service.distance_km })}
          </span>
        )}
      </Link>

      <div className={compact ? 'flex flex-1 flex-col gap-1.5 p-4' : 'flex flex-1 flex-col gap-2 p-5'}>
        <div className="flex items-center justify-between gap-2 text-xs text-slate-500 dark:text-stone-400">
          <span className="flex min-w-0 items-center gap-1 font-semibold text-orange-600 dark:text-amber-400">
            <MapPin className="size-3.5 shrink-0" aria-hidden="true" />
            <span className="truncate">{service.district || 'Hà Tĩnh'}</span>
          </span>
          {service.reviews_count > 0 ? (
            <span className="flex shrink-0 items-center gap-1 font-bold text-amber-500">
              <Star className="size-3.5 fill-current" aria-hidden="true" />
              {service.rating_avg.toFixed(1)}
              <span className="text-[10px] font-normal text-slate-400">({service.reviews_count})</span>
            </span>
          ) : (
            <span className="shrink-0 text-[11px] text-slate-400">{t('no_reviews_short')}</span>
          )}
        </div>

        <h3 className="line-clamp-2 text-base font-bold text-slate-900 transition-colors group-hover:text-orange-600 dark:text-white">
          <Link href={href}>{service.name}</Link>
        </h3>

        {!compact && (
          <p className="line-clamp-2 text-xs leading-relaxed text-slate-600 dark:text-stone-300">
            {service.description || service.address}
          </p>
        )}

        <div className="mt-auto pt-1 text-xs">
          <span className="text-slate-400">{t('price_from')} </span>
          <span className="text-sm font-bold text-orange-600">
            {service.price_min ? vnd(service.price_min) : t('contact')}
          </span>
          {service.price_max > service.price_min ? <span className="text-slate-500"> – {vnd(service.price_max)}</span> : null}
        </div>
      </div>

      {onBook && (
        <div className="grid grid-cols-2 gap-2 border-t border-slate-100 p-3 dark:border-stone-800">
          <Link
            href={href}
            className="flex items-center justify-center gap-1 rounded-xl border border-slate-200 bg-slate-50 py-2 text-xs font-semibold text-slate-700 transition-colors hover:bg-slate-100 dark:border-stone-700 dark:bg-stone-800 dark:text-stone-300"
          >
            {t('view_detail')}
            <ChevronRight className="size-3.5" aria-hidden="true" />
          </Link>
          <button
            type="button"
            onClick={() => onBook(service)}
            className="flex items-center justify-center gap-1.5 rounded-xl bg-orange-600 py-2 text-xs font-bold text-white transition-colors hover:bg-orange-700"
          >
            <CalendarCheck className="size-3.5" aria-hidden="true" />
            {t('book_now')}
          </button>
        </div>
      )}
    </article>
  );
}
