'use client';

import React, { useState } from 'react';
import Image from 'next/image';
import { CalendarCheck, Check, CheckCircle2, Clock, Globe, Mail, MapPin, Phone, Share2, ShieldCheck, Star } from 'lucide-react';
import { useFormatter, useTranslations } from 'next-intl';
import { Link } from '@/i18n/navigation';
import { MapView } from '@/components/map/map-view';
import { cn } from '@/lib/utils';
import type { ServiceDetail } from '@/lib/data/services';
import { BookingRequestModal } from './BookingRequestModal';
import { SERVICE_FALLBACK_IMAGE, useVnd } from './ServiceCard';

const cardClass = 'rounded-2xl border border-slate-200 bg-white p-6 shadow-sm dark:border-stone-800 dark:bg-stone-900';

export function ServiceDetailClient({ provider }: { provider: ServiceDetail }) {
  const t = useTranslations('services');
  const format = useFormatter();
  const vnd = useVnd();

  const images = [provider.cover_image, ...provider.gallery].filter((x): x is string => !!x);
  const [activeImage, setActiveImage] = useState(images[0] || SERVICE_FALLBACK_IMAGE);
  const [bookingRoom, setBookingRoom] = useState<number | null>(null);
  const [copied, setCopied] = useState(false);

  // Tiện ích lưu dạng mã (wifi, pool…) → dịch; chuỗi tự do do chủ cơ sở nhập thì giữ nguyên
  const amenityLabel = (a: string) => (t.has(`amenity_${a}`) ? t(`amenity_${a}`) : a);

  const handleShare = async () => {
    const url = window.location.href;
    if (navigator.share) {
      try {
        await navigator.share({ title: provider.name, url });
        return;
      } catch {
        // Người dùng huỷ chia sẻ → rơi xuống sao chép link
      }
    }
    await navigator.clipboard.writeText(url);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <div className="space-y-6">
      {/* Ảnh & thông tin tổng quan */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <div className="space-y-3 lg:col-span-7">
          <div className="relative aspect-16/10 w-full overflow-hidden rounded-2xl border border-slate-200 bg-slate-100 dark:border-stone-800 dark:bg-stone-900">
            <Image src={activeImage} alt={provider.name} fill className="object-cover" priority sizes="(max-width: 1024px) 100vw, 60vw" />
          </div>
          {images.length > 1 && (
            <div className="flex gap-2.5 overflow-x-auto pb-1">
              {images.map((img, idx) => (
                <button
                  key={img + idx}
                  type="button"
                  aria-label={t('photo_n', { n: idx + 1 })}
                  aria-pressed={activeImage === img}
                  onClick={() => setActiveImage(img)}
                  className={cn(
                    'relative size-20 shrink-0 overflow-hidden rounded-xl border-2 transition-all',
                    activeImage === img ? 'border-orange-500' : 'border-slate-200 opacity-60 hover:opacity-100 dark:border-stone-800',
                  )}
                >
                  <Image src={img} alt="" fill sizes="80px" className="object-cover" />
                </button>
              ))}
            </div>
          )}
        </div>

        <div className={cn(cardClass, 'flex flex-col justify-between lg:col-span-5')}>
          <div className="space-y-4">
            <div className="flex flex-wrap items-center gap-2">
              <span className="rounded-lg border border-orange-200 bg-orange-50 px-3 py-1 text-xs font-bold text-orange-700 dark:border-stone-700 dark:bg-stone-800 dark:text-amber-400">
                {t(`kind_${provider.kind}`)}
              </span>
              {provider.is_verified && (
                <span className="flex items-center gap-1 rounded-lg border border-emerald-200 bg-emerald-50 px-2.5 py-1 text-xs font-semibold text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-300">
                  <ShieldCheck className="size-3.5" aria-hidden="true" /> {t('verified_facility')}
                </span>
              )}
            </div>

            <h1 className="text-2xl font-bold leading-snug text-slate-900 sm:text-3xl dark:text-white">{provider.name}</h1>

            <div className="flex flex-wrap items-center gap-2 text-sm text-slate-600 dark:text-stone-300">
              {provider.reviews_count > 0 && (
                <>
                  <span className="flex items-center gap-1 font-bold text-amber-500">
                    <Star className="size-4 fill-current" aria-hidden="true" />
                    {provider.rating_avg.toFixed(1)}
                  </span>
                  <span>{t('reviews_count', { count: provider.reviews_count })}</span>
                  <span aria-hidden="true">•</span>
                </>
              )}
              <span className="font-semibold text-orange-600">{provider.district || 'Hà Tĩnh'}</span>
            </div>

            {provider.description && (
              <p className="whitespace-pre-line text-sm leading-relaxed text-slate-600 dark:text-stone-300">{provider.description}</p>
            )}

            <ul className="space-y-2.5 border-t border-slate-100 pt-4 text-sm text-slate-700 dark:border-stone-800 dark:text-stone-300">
              <li className="flex items-start gap-2.5">
                <MapPin className="mt-0.5 size-4 shrink-0 text-orange-600" aria-hidden="true" />
                <span>{provider.address}</span>
              </li>
              <li className="flex items-center gap-2.5">
                <Phone className="size-4 shrink-0 text-orange-600" aria-hidden="true" />
                <a href={`tel:${provider.phone}`} className="font-semibold hover:text-orange-600">
                  {provider.phone}
                </a>
              </li>
              {provider.email && (
                <li className="flex items-center gap-2.5">
                  <Mail className="size-4 shrink-0 text-orange-600" aria-hidden="true" />
                  <a href={`mailto:${provider.email}`} className="break-all hover:text-orange-600">
                    {provider.email}
                  </a>
                </li>
              )}
              {provider.website && (
                <li className="flex items-center gap-2.5">
                  <Globe className="size-4 shrink-0 text-orange-600" aria-hidden="true" />
                  <a href={provider.website} target="_blank" rel="noopener noreferrer" className="break-all hover:text-orange-600">
                    {provider.website.replace(/^https?:\/\//, '')}
                  </a>
                </li>
              )}
              {provider.opening_hours && (
                <li className="flex items-center gap-2.5">
                  <Clock className="size-4 shrink-0 text-orange-600" aria-hidden="true" />
                  <span>{t('opening_hours', { hours: provider.opening_hours })}</span>
                </li>
              )}
              {provider.related_attraction && (
                <li className="flex items-center gap-2.5">
                  <MapPin className="size-4 shrink-0 text-orange-600" aria-hidden="true" />
                  <span>
                    {t('near_attraction')}{' '}
                    <Link href={`/tourist-attractions/${provider.related_attraction.slug}`} className="font-semibold text-orange-600 hover:underline">
                      {provider.related_attraction.name}
                    </Link>
                  </span>
                </li>
              )}
            </ul>

            <div className="rounded-xl border border-slate-100 bg-slate-50 p-4 dark:border-stone-800 dark:bg-stone-950">
              <span className="block text-xs text-slate-500">{t('price_ref')}</span>
              <div className="mt-1 flex flex-wrap items-baseline gap-1.5">
                <span className="text-2xl font-bold text-orange-600">{provider.price_min ? vnd(provider.price_min) : t('contact')}</span>
                {provider.price_max > provider.price_min && <span className="text-sm text-slate-500">– {vnd(provider.price_max)}</span>}
              </div>
            </div>
          </div>

          <div className="mt-6 space-y-2">
            <button
              type="button"
              onClick={() => setBookingRoom(0)}
              className="flex w-full items-center justify-center gap-2 rounded-xl bg-orange-600 py-3.5 text-sm font-bold text-white shadow-md transition-all hover:bg-orange-700 active:scale-[0.98]"
            >
              <CalendarCheck className="size-4" aria-hidden="true" />
              {t('send_request')}
            </button>
            <button
              type="button"
              onClick={handleShare}
              className="flex w-full items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white py-2.5 text-xs font-semibold text-slate-700 transition-colors hover:bg-slate-50 dark:border-stone-700 dark:bg-stone-800 dark:text-stone-300"
            >
              {copied ? <CheckCircle2 className="size-3.5 text-emerald-600" aria-hidden="true" /> : <Share2 className="size-3.5" aria-hidden="true" />}
              {copied ? t('link_copied') : t('share')}
            </button>
          </div>
        </div>
      </div>

      {/* Loại phòng & bảng giá */}
      {provider.room_types.length > 0 && (
        <section className={cn(cardClass, 'space-y-4 sm:p-8')}>
          <h2 className="text-xl font-bold text-slate-900 dark:text-white">{t('room_types_title')}</h2>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {provider.room_types.map((room, idx) => (
              <div key={idx} className="flex flex-col justify-between rounded-xl border border-slate-200 bg-slate-50/50 p-4 dark:border-stone-800 dark:bg-stone-950">
                <div>
                  <h3 className="text-sm font-bold text-slate-900 dark:text-white">{room.name}</h3>
                  {room.capacity ? <span className="mt-1 block text-xs text-slate-500">{t('capacity', { count: room.capacity })}</span> : null}
                  {room.description && <p className="mt-2 line-clamp-2 text-xs text-slate-600 dark:text-stone-300">{room.description}</p>}
                </div>
                <div className="mt-4 flex items-center justify-between border-t border-slate-200/80 pt-3 dark:border-stone-800">
                  <span className="text-base font-bold text-orange-600">{room.price ? vnd(room.price) : t('contact')}</span>
                  <button
                    type="button"
                    onClick={() => setBookingRoom(idx)}
                    className="rounded-lg bg-orange-600 px-3 py-1.5 text-xs font-semibold text-white transition-colors hover:bg-orange-700"
                  >
                    {t('book_room')}
                  </button>
                </div>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Tiện ích & chính sách */}
      {(provider.amenities.length > 0 || provider.policies) && (
        <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
          {provider.amenities.length > 0 && (
            <section className={cn(cardClass, 'space-y-3')}>
              <h2 className="text-base font-bold text-slate-900 dark:text-white">{t('amenities_title')}</h2>
              <ul className="grid grid-cols-2 gap-2 text-xs">
                {provider.amenities.map((a) => (
                  <li key={a} className="flex items-center gap-2 rounded-lg bg-slate-50 p-2.5 dark:bg-stone-950">
                    <Check className="size-4 shrink-0 text-emerald-600" aria-hidden="true" />
                    <span className="font-medium text-slate-700 dark:text-stone-300">{amenityLabel(a)}</span>
                  </li>
                ))}
              </ul>
            </section>
          )}
          {provider.policies && (
            <section className={cn(cardClass, 'space-y-3')}>
              <h2 className="text-base font-bold text-slate-900 dark:text-white">{t('policies_title')}</h2>
              <div className="whitespace-pre-line text-sm leading-relaxed text-slate-600 dark:text-stone-300">{provider.policies}</div>
            </section>
          )}
        </div>
      )}

      {/* Vị trí */}
      {provider.lat !== null && provider.lng !== null && (
        <section className={cn(cardClass, 'space-y-3')}>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="flex items-center gap-2 font-bold text-slate-900 dark:text-white">
              <MapPin className="size-4 text-orange-600" aria-hidden="true" />
              {t('location_title')}
            </h2>
            <a
              href={`https://www.google.com/maps/dir/?api=1&destination=${provider.lat},${provider.lng}`}
              target="_blank"
              rel="noopener noreferrer"
              className="text-xs font-semibold text-orange-600 hover:underline"
            >
              {t('directions')}
            </a>
          </div>
          <div className="relative h-72 w-full overflow-hidden rounded-xl border border-slate-200 dark:border-stone-800">
            <MapView
              markers={[{ id: provider.id, lat: provider.lat, lng: provider.lng, title: provider.name, subtitle: provider.address }]}
              center={[provider.lat, provider.lng]}
              zoom={15}
              className="h-full w-full"
            />
          </div>
        </section>
      )}

      {/* Đánh giá */}
      <section className={cn(cardClass, 'space-y-4 sm:p-8')}>
        <h2 className="text-xl font-bold text-slate-900 dark:text-white">{t('reviews_title', { count: provider.reviews.length })}</h2>
        {provider.reviews.length === 0 ? (
          <p className="text-sm italic text-slate-500">{t('no_reviews')}</p>
        ) : (
          <ul className="space-y-3">
            {provider.reviews.map((rev) => (
              <li key={rev.id} className="rounded-xl border border-slate-100 bg-slate-50 p-4 dark:border-stone-800 dark:bg-stone-950">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2.5">
                    <div className="flex size-8 items-center justify-center rounded-full bg-orange-100 text-xs font-bold text-orange-700">
                      {rev.username?.charAt(0).toUpperCase() || 'U'}
                    </div>
                    <div>
                      <span className="text-xs font-semibold text-slate-900 dark:text-white">{rev.username || t('anonymous')}</span>
                      <div className="flex text-amber-500" aria-label={t('stars', { count: rev.rating })}>
                        {Array.from({ length: rev.rating }).map((_, i) => (
                          <Star key={i} className="size-3 fill-current" aria-hidden="true" />
                        ))}
                      </div>
                    </div>
                  </div>
                  <time dateTime={rev.created_at} className="text-[11px] text-slate-400">
                    {format.dateTime(new Date(rev.created_at), { dateStyle: 'medium' })}
                  </time>
                </div>
                {rev.comment && <p className="mt-2 text-sm leading-relaxed text-slate-600 dark:text-stone-300">{rev.comment}</p>}
              </li>
            ))}
          </ul>
        )}
      </section>

      {bookingRoom !== null && (
        <BookingRequestModal
          isOpen
          initialRoomIndex={bookingRoom}
          onClose={() => setBookingRoom(null)}
          provider={{
            id: provider.id,
            name: provider.name,
            kind: provider.kind,
            phone: provider.phone,
            address: provider.address,
            room_types: provider.room_types,
            price_min: provider.price_min,
            price_max: provider.price_max,
          }}
        />
      )}
    </div>
  );
}
