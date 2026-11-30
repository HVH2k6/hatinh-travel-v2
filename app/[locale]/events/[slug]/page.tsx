import React from 'react';
import { notFound } from 'next/navigation';
import Image from 'next/image';
import type { Metadata } from 'next';
import prisma from '@/lib/prisma';
import { getSolarDateFromLunar } from '@/lib/lunar';
import { Link } from '@/i18n/navigation';
import {
  MapPin,
  Calendar,
  Sparkles,
  ChevronRight,
  Moon,
  Sun,
  Landmark,
  Compass,
  BookOpen,
} from 'lucide-react';
import EventActionButtons from '@/components/events/EventActionButtons';
import { getTranslations } from 'next-intl/server';

interface Props {
  params: Promise<{
    locale: string;
    slug: string;
  }>;
}

export async function generateMetadata(props: Props): Promise<Metadata> {
  const { locale, slug } = await props.params;
  const decodedSlug = decodeURIComponent(slug);
  const encodedSlug = encodeURIComponent(decodedSlug);
  const t = await getTranslations({ locale, namespace: 'events' });

  const event = await prisma.event.findFirst({
    where: {
      OR: [
        { slug: decodedSlug },
        { slug: encodedSlug },
        { translations: { some: { OR: [{ slug: decodedSlug }, { slug: encodedSlug }] } } },
      ],
      is_active: true,
    },
    include: {
      translations: { where: { language_code: { in: [locale, 'vi'] } } },
    },
  });

  if (!event) return { title: `${t('title')} | Ha Tinh Travel` };

  const trans = event.translations.find((tr) => tr.language_code === locale) || event.translations[0] || {};
  const name = trans.name || t('title');
  const desc = trans.description || t('subtitle', { year: new Date().getFullYear() });

  return {
    title: `${name} | ${t('title')}`,
    description: desc,
    openGraph: {
      title: `${name} | ${t('title')}`,
      description: desc,
      images: event.image_url ? [event.image_url] : [],
    },
  };
}

export default async function EventDetailPage(props: Props) {
  const { locale, slug } = await props.params;
  const decodedSlug = decodeURIComponent(slug);
  const encodedSlug = encodeURIComponent(decodedSlug);
  const currentYear = new Date().getFullYear();
  const t = await getTranslations({ locale, namespace: 'events' });

  const event = await prisma.event.findFirst({
    where: {
      OR: [
        { slug: decodedSlug },
        { slug: encodedSlug },
        { translations: { some: { OR: [{ slug: decodedSlug }, { slug: encodedSlug }] } } },
      ],
      is_active: true,
    },
    include: {
      translations: { where: { language_code: { in: [locale, 'vi'] } } },
      attraction: {
        include: {
          translations: { where: { language_code: { in: [locale, 'vi'] } } },
        },
      },
    },
  });

  if (!event) {
    notFound();
  }

  const trans = event.translations.find((tr) => tr.language_code === locale) || event.translations[0] || {};
  const attractionTrans =
    event.attraction?.translations.find((tr) => tr.language_code === locale) ||
    event.attraction?.translations[0];

  let computedSolarDate: Date | null = event.solar_date;
  if (event.lunar_day && event.lunar_month) {
    try {
      computedSolarDate = getSolarDateFromLunar(event.lunar_day, event.lunar_month, currentYear);
    } catch {
      computedSolarDate = event.solar_date;
    }
  }

  // Tải các lễ hội khác để hiển thị ở sidebar
  const otherEvents = await prisma.event.findMany({
    where: {
      id: { not: event.id },
      is_active: true,
    },
    take: 4,
    orderBy: [{ lunar_month: 'asc' }, { lunar_day: 'asc' }],
    include: {
      translations: { where: { language_code: { in: [locale, 'vi'] } } },
    },
  });

  const bannerImage =
    event.image_url ||
    event.attraction?.image ||
    'https://images.unsplash.com/photo-1544644181-1484b3fdfc62?q=80&w=1400&auto=format&fit=crop';

  return (
    <div className="min-h-screen bg-stone-50 pb-24 dark:bg-stone-950">
      {/* 1. HERO BANNER */}
      <div className="relative h-[380px] sm:h-[460px] w-full overflow-hidden bg-stone-950 text-white">
        <Image
          src={bannerImage}
          alt={trans.name || t('title')}
          fill
          className="object-cover opacity-45 brightness-75 scale-105 filter blur-[1px]"
          priority
        />
        <div className="absolute inset-0 bg-gradient-to-t from-stone-950 via-stone-950/60 to-transparent" />

        <div className="relative mx-auto flex h-full max-w-7xl flex-col justify-between px-4 pb-10 pt-6 sm:px-6 lg:px-8">
          {/* Breadcrumb */}
          <nav className="flex items-center gap-2 text-xs font-medium text-stone-300">
            <Link href="/" className="hover:text-amber-400 transition-colors">
              {t('home')}
            </Link>
            <ChevronRight className="size-3 text-stone-500" />
            <Link href="/events" className="hover:text-amber-400 transition-colors">
              {t('title')}
            </Link>
            <ChevronRight className="size-3 text-stone-500" />
            <span className="text-amber-300 truncate max-w-xs">{trans.name}</span>
          </nav>

          {/* Tiêu đề & Thông tin thời gian */}
          <div className="space-y-4 max-w-3xl">
            <div className="flex flex-wrap items-center gap-2">
              {event.lunar_day && event.lunar_month && (
                <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-amber-500 text-stone-950 font-extrabold text-xs shadow-md">
                  <Moon className="size-3.5 fill-current" />
                  {t('lunar_day_format', { day: event.lunar_day, month: event.lunar_month })}
                </span>
              )}

              {computedSolarDate && (
                <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white/20 backdrop-blur-md text-white font-bold text-xs border border-white/30">
                  <Sun className="size-3.5 text-amber-300" />
                  {t('year_solar_format', {
                    year: currentYear,
                    date: new Date(computedSolarDate).toLocaleDateString(locale === 'vi' ? 'vi-VN' : locale),
                  })}
                </span>
              )}

              {event.is_annual && (
                <span className="px-2.5 py-0.5 rounded-full bg-stone-800/80 text-stone-300 text-xs border border-stone-700">
                  {t('annual')}
                </span>
              )}
            </div>

            <h1 className="text-3xl sm:text-5xl font-bold font-sans tracking-normal leading-tight text-white">
              {trans.name}
            </h1>

            <div className="flex items-center gap-2 text-stone-300 text-sm">
              <MapPin className="size-4 text-amber-400 shrink-0" />
              <span>{trans.location_name || attractionTrans?.name || 'Hà Tĩnh'}</span>
            </div>

            {/* Các nút hành động (Thêm vào lịch, Chia sẻ, Lập lịch trình) */}
            <div className="pt-2">
              <EventActionButtons
                eventName={trans.name || t('title')}
                locationName={trans.location_name || attractionTrans?.name || 'Hà Tĩnh'}
                description={trans.description || ''}
                solarDate={computedSolarDate}
                slug={event.slug}
                attractionId={event.attraction_id}
              />
            </div>
          </div>
        </div>
      </div>

      {/* 2. NỘI DUNG CHI TIẾT */}
      <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          {/* CỘT TRÁI: Mô tả, Nghi lễ, Hoạt động phần hội */}
          <div className="lg:col-span-8 space-y-8">
            {/* Giới thiệu tổng quan */}
            {trans.description && (
              <div className="bg-white dark:bg-stone-900 rounded-3xl p-6 sm:p-8 border border-stone-200 dark:border-stone-800 shadow-sm space-y-4">
                <h2 className="text-xl font-bold font-serif text-stone-900 dark:text-stone-100 flex items-center gap-2">
                  <Sparkles className="size-5 text-amber-500" /> {t('detail_overview')}
                </h2>
                <p className="text-stone-700 dark:text-stone-300 text-base leading-relaxed">
                  {trans.description}
                </p>
              </div>
            )}

            {/* Nghi lễ & Phần hội */}
            <div className="bg-white dark:bg-stone-900 rounded-3xl p-6 sm:p-8 border border-stone-200 dark:border-stone-800 shadow-sm space-y-5">
              <h2 className="text-xl font-bold font-serif text-stone-900 dark:text-stone-100 flex items-center gap-2 border-b border-stone-100 dark:border-stone-800 pb-3">
                <BookOpen className="size-5 text-amber-500" /> {t('detail_rituals')}
              </h2>

              {trans.content ? (
                <div className="prose dark:prose-invert max-w-none text-stone-700 dark:text-stone-300 text-sm sm:text-base leading-relaxed whitespace-pre-line space-y-4">
                  {trans.content}
                </div>
              ) : (
                <div className="space-y-4 text-stone-700 dark:text-stone-300 text-sm leading-relaxed">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2">
                    <div className="rounded-2xl bg-amber-50/60 dark:bg-stone-800/60 p-4 border border-amber-200/60 dark:border-stone-700 space-y-2">
                      <h3 className="font-bold text-amber-800 dark:text-amber-300 text-sm flex items-center gap-1.5">
                        <Landmark className="size-4" /> {t('detail_ritual_title')}
                      </h3>
                      <p className="text-xs text-stone-600 dark:text-stone-400">
                        {t('detail_ritual_desc')}
                      </p>
                    </div>

                    <div className="rounded-2xl bg-orange-50/60 dark:bg-stone-800/60 p-4 border border-orange-200/60 dark:border-stone-700 space-y-2">
                      <h3 className="font-bold text-orange-800 dark:text-orange-300 text-sm flex items-center gap-1.5">
                        <Compass className="size-4" /> {t('detail_fest_title')}
                      </h3>
                      <p className="text-xs text-stone-600 dark:text-stone-400">
                        {t('detail_fest_desc')}
                      </p>
                    </div>
                  </div>
                </div>
              )}
            </div>
          </div>

          {/* CỘT PHẢI: Card Địa điểm & Lễ hội khác */}
          <div className="lg:col-span-4 space-y-6 sticky top-20">
            {/* Thẻ Địa điểm liên kết */}
            {event.attraction && (
              <div className="bg-white dark:bg-stone-900 rounded-3xl p-6 border border-stone-200 dark:border-stone-800 shadow-sm space-y-4">
                <span className="text-xs font-bold uppercase tracking-wider text-amber-600 dark:text-amber-400">
                  {t('related_attraction')}
                </span>

                <div className="relative aspect-video w-full rounded-2xl overflow-hidden bg-stone-100">
                  <Image
                    src={event.attraction.image || bannerImage}
                    alt={attractionTrans?.name || 'Destination'}
                    fill
                    className="object-cover"
                  />
                </div>

                <div>
                  <h4 className="font-bold text-base text-stone-900 dark:text-stone-100">
                    {attractionTrans?.name}
                  </h4>
                  {attractionTrans?.description && (
                    <p className="text-xs text-stone-500 mt-1 line-clamp-2">
                      {attractionTrans.description.replace(/<[^>]*>/g, '')}
                    </p>
                  )}
                </div>

                <Link
                  href={`/tourist-attractions/${attractionTrans?.slug || event.attraction.id}`}
                  className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-stone-100 dark:bg-stone-800 hover:bg-stone-200 text-stone-800 dark:text-stone-200 font-bold text-xs py-2.5 transition-colors"
                >
                  <Landmark className="size-3.5" /> {t('view_attraction')}
                </Link>
              </div>
            )}

            {/* Các lễ hội khác */}
            {otherEvents.length > 0 && (
              <div className="bg-white dark:bg-stone-900 rounded-3xl p-6 border border-stone-200 dark:border-stone-800 shadow-sm space-y-4">
                <h3 className="font-bold text-base text-stone-900 dark:text-stone-100 flex items-center justify-between">
                  <span>{t('other_events')}</span>
                  <Link href="/events" className="text-xs text-amber-600 font-semibold hover:underline">
                    {t('see_more')}
                  </Link>
                </h3>

                <div className="divide-y divide-stone-100 dark:divide-stone-800">
                  {otherEvents.map((other) => {
                    const oTrans = other.translations.find((tr) => tr.language_code === locale) || other.translations[0] || {};
                    return (
                      <Link
                        key={other.id}
                        href={`/events/${other.slug}`}
                        className="py-3 flex items-center gap-3 group hover:opacity-80 transition-opacity"
                      >
                        <div className="size-12 rounded-xl bg-amber-500/10 text-amber-600 dark:text-amber-400 flex flex-col items-center justify-center font-bold text-xs shrink-0 border border-amber-200/50">
                          <span>{other.lunar_day || 1}</span>
                          <span className="text-[9px] uppercase font-normal">
                            {t('month_prefix')} {other.lunar_month || 1}
                          </span>
                        </div>
                        <div className="flex-1 min-w-0">
                          <h4 className="text-xs font-bold text-stone-900 dark:text-stone-100 truncate group-hover:text-amber-600 transition-colors">
                            {oTrans.name || t('title')}
                          </h4>
                          <span className="text-[11px] text-stone-500 truncate block">
                            {oTrans.location_name || 'Hà Tĩnh'}
                          </span>
                        </div>
                        <ChevronRight className="size-4 text-stone-400 group-hover:translate-x-0.5 transition-transform" />
                      </Link>
                    );
                  })}
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
