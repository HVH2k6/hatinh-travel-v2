import React from 'react';
import Link from 'next/link';
import Image from 'next/image';
import prisma from '@/lib/prisma';
import { getSolarDateFromLunar } from '@/lib/lunar';
import { Calendar, MapPin, Sparkles, ChevronRight, Moon, Sun } from 'lucide-react';
import type { Metadata } from 'next';
import { getTranslations } from 'next-intl/server';
import { buildMetadata } from '@/lib/seo';

interface Props {
  params: Promise<{ locale: string }>;
  searchParams: Promise<{ month?: string; calendar?: string }>;
}

export async function generateMetadata(props: Props): Promise<Metadata> {
  const { locale } = await props.params;
  const t = await getTranslations({ locale, namespace: 'events' });
  const currentYear = new Date().getFullYear();
  return buildMetadata({
    locale,
    paths: '/events',
    title: t('title'),
    description: t('subtitle', { year: currentYear }),
  });
}

export default async function EventsPage(props: Props) {
  const { locale } = await props.params;
  const { month, calendar } = await props.searchParams;
  const t = await getTranslations({ locale, namespace: 'events' });

  const currentYear = new Date().getFullYear();
  const selectedMonth = month ? parseInt(month, 10) : undefined;
  const isLunar = calendar === 'lunar';

  const rawEvents = await prisma.event.findMany({
    where: { is_active: true },
    include: {
      translations: { where: { language_code: { in: [locale, 'vi'] } } },
      attraction: {
        include: { translations: { where: { language_code: { in: [locale, 'vi'] } } } },
      },
    },
    orderBy: [
      { lunar_month: 'asc' },
      { lunar_day: 'asc' },
      { solar_date: 'asc' },
    ],
  });

  const formattedEvents = rawEvents.map((ev) => {
    const trans = ev.translations.find((t) => t.language_code === locale) || ev.translations[0] || {};
    const attractionTrans =
      ev.attraction?.translations.find((t) => t.language_code === locale) ||
      ev.attraction?.translations[0];

    let computedSolarDate: Date | null = ev.solar_date;
    if (ev.lunar_day && ev.lunar_month) {
      try {
        computedSolarDate = getSolarDateFromLunar(ev.lunar_day, ev.lunar_month, currentYear);
      } catch {
        computedSolarDate = ev.solar_date;
      }
    }

    return {
      id: ev.id,
      slug: trans.slug || ev.slug,
      image_url: ev.image_url || ev.attraction?.image || 'https://images.unsplash.com/photo-1544644181-1484b3fdfc62?q=80&w=1200&auto=format&fit=crop',
      solar_date: computedSolarDate,
      lunar_day: ev.lunar_day,
      lunar_month: ev.lunar_month,
      is_annual: ev.is_annual,
      name: trans.name || t('title'),
      description: trans.description || '',
      location_name: trans.location_name || attractionTrans?.name || 'Hà Tĩnh',
      attraction: ev.attraction
        ? {
            id: ev.attraction.id,
            name: attractionTrans?.name || '',
          }
        : null,
    };
  });

  // Filter theo tháng
  const filteredEvents = selectedMonth
    ? formattedEvents.filter((ev) => {
        if (isLunar) {
          return ev.lunar_month === selectedMonth;
        } else {
          if (!ev.solar_date) return false;
          return new Date(ev.solar_date).getMonth() + 1 === selectedMonth;
        }
      })
    : formattedEvents;

  const months = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12];

  return (
    <div className="min-h-screen bg-stone-50 pb-24 dark:bg-stone-950">
      
      {/* Header Banner */}
      <div className="relative overflow-hidden bg-gradient-to-br from-amber-600 via-amber-700 to-stone-900 py-16 text-white sm:py-20">
        <div className="absolute inset-0 opacity-15 mix-blend-overlay">
          <div className="absolute inset-0 bg-[radial-gradient(#fff_1px,transparent_1px)] [background-size:16px_16px]" />
        </div>

        <div className="relative mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 text-center">
          <span className="inline-flex items-center gap-1.5 rounded-full bg-white/20 px-3 py-1 text-xs font-semibold backdrop-blur-md">
            <Sparkles className="size-3.5 text-amber-300" />
            {t('eyebrow')}
          </span>
          <h1 className="mt-3 text-3xl sm:text-5xl font-bold font-sans tracking-normal leading-tight">
            {t('title')}
          </h1>
          <p className="mx-auto mt-3 max-w-2xl text-sm sm:text-base text-amber-100 font-light">
            {t('subtitle', { year: currentYear })}
          </p>
        </div>
      </div>

      {/* Filter Bar */}
      <div className="sticky top-0 z-20 border-b border-stone-200 bg-white/90 backdrop-blur-md dark:border-stone-800 dark:bg-stone-950/90 shadow-sm">
        <div className="mx-auto max-w-7xl px-4 py-3 sm:px-6 lg:px-8 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          
          {/* Lọc theo âm/dương lịch */}
          <div className="flex items-center gap-2">
            <span className="text-xs font-semibold text-stone-500 uppercase">{t('calendar_label')}:</span>
            <div className="flex rounded-lg bg-stone-100 p-0.5 dark:bg-stone-900">
              <Link
                href={`/${locale}/events?${new URLSearchParams({
                  ...(selectedMonth ? { month: selectedMonth.toString() } : {}),
                  calendar: 'solar',
                })}`}
                className={`flex items-center gap-1 rounded-md px-3 py-1 text-xs font-medium transition-all ${
                  !isLunar ? 'bg-white shadow text-stone-900 font-bold dark:bg-stone-800 dark:text-white' : 'text-stone-500 hover:text-stone-900 dark:hover:text-stone-300'
                }`}
              >
                <Sun className="size-3 text-amber-500" /> {t('solar')}
              </Link>
              <Link
                href={`/${locale}/events?${new URLSearchParams({
                  ...(selectedMonth ? { month: selectedMonth.toString() } : {}),
                  calendar: 'lunar',
                })}`}
                className={`flex items-center gap-1 rounded-md px-3 py-1 text-xs font-medium transition-all ${
                  isLunar ? 'bg-white shadow text-stone-900 font-bold dark:bg-stone-800 dark:text-white' : 'text-stone-500 hover:text-stone-900 dark:hover:text-stone-300'
                }`}
              >
                <Moon className="size-3 text-indigo-400" /> {t('lunar')}
              </Link>
            </div>
          </div>

          {/* Tháng 1 - 12 */}
          <div className="flex items-center gap-1.5 overflow-x-auto pb-1 sm:pb-0 scrollbar-none">
            <Link
              href={`/${locale}/events?${new URLSearchParams({
                ...(isLunar ? { calendar: 'lunar' } : {}),
              })}`}
              className={`rounded-full px-3 py-1 text-xs shrink-0 transition-all ${
                !selectedMonth
                  ? 'bg-amber-600 text-white font-bold'
                  : 'bg-stone-100 text-stone-600 hover:bg-stone-200 dark:bg-stone-800 dark:text-stone-300'
              }`}
            >
              {t('all_year')}
            </Link>
            {months.map((m) => (
              <Link
                key={m}
                href={`/${locale}/events?${new URLSearchParams({
                  month: m.toString(),
                  ...(isLunar ? { calendar: 'lunar' } : {}),
                })}`}
                className={`rounded-full px-3 py-1 text-xs shrink-0 transition-all ${
                  selectedMonth === m
                    ? 'bg-amber-600 text-white font-bold shadow'
                    : 'bg-stone-100 text-stone-600 hover:bg-stone-200 dark:bg-stone-800 dark:text-stone-300'
                }`}
              >
                {t('month_prefix')} {m}
              </Link>
            ))}
          </div>

        </div>
      </div>

      {/* Danh sách Lễ hội */}
      <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8">
        
        {filteredEvents.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-stone-300 bg-white py-16 text-center text-stone-500 dark:border-stone-800 dark:bg-stone-900">
            <Calendar className="mx-auto size-10 text-stone-400 mb-2 opacity-50" />
            <p className="text-base font-medium">{t('empty_title')}</p>
            <p className="text-xs text-stone-400 mt-1">{t('empty_desc')}</p>
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {filteredEvents.map((ev) => (
              <Link
                key={ev.id}
                href={`/${locale}/events/${ev.slug}`}
                className="group flex flex-col overflow-hidden rounded-2xl border border-stone-200 bg-white shadow-sm transition-all duration-300 hover:-translate-y-1 hover:shadow-xl dark:border-stone-800 dark:bg-stone-900"
              >
                {/* Image */}
                <div className="relative aspect-[16/10] w-full overflow-hidden bg-stone-100 dark:bg-stone-800">
                  <Image
                    src={ev.image_url}
                    alt={ev.name}
                    fill
                    className="object-cover transition-transform duration-500 group-hover:scale-105"
                    sizes="(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 33vw"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-black/70 via-black/20 to-transparent" />
                  
                  {/* Badge ngày */}
                  <div className="absolute left-3 top-3 rounded-xl bg-amber-500/95 px-3 py-1.5 text-stone-950 shadow-md backdrop-blur-sm">
                    {ev.lunar_day && ev.lunar_month ? (
                      <div className="text-center font-bold leading-tight">
                        <span className="block text-sm">{ev.lunar_day}/{ev.lunar_month}</span>
                        <span className="text-[10px] font-normal uppercase tracking-wider block">{t('lunar')}</span>
                      </div>
                    ) : ev.solar_date ? (
                      <div className="text-center font-bold leading-tight">
                        <span className="block text-sm">
                          {new Date(ev.solar_date).getDate()}/{new Date(ev.solar_date).getMonth() + 1}
                        </span>
                        <span className="text-[10px] font-normal uppercase tracking-wider block">{t('solar')}</span>
                      </div>
                    ) : null}
                  </div>
                </div>

                {/* Content */}
                <div className="flex flex-1 flex-col justify-between p-5">
                  <div>
                    <div className="flex items-center gap-1.5 text-xs text-amber-600 font-medium dark:text-amber-400">
                      <MapPin className="size-3.5 shrink-0" />
                      <span className="truncate">{ev.location_name}</span>
                    </div>

                    <h3 className="mt-2 text-lg font-bold font-serif text-stone-900 group-hover:text-amber-600 transition-colors dark:text-stone-100">
                      {ev.name}
                    </h3>

                    {ev.description && (
                      <p className="mt-2 text-xs leading-relaxed text-stone-600 line-clamp-3 dark:text-stone-400">
                        {ev.description}
                      </p>
                    )}
                  </div>

                  {/* Footer Card */}
                  <div className="mt-4 flex items-center justify-between border-t border-stone-100 pt-3 text-xs text-stone-500 dark:border-stone-800">
                    {ev.solar_date && ev.lunar_day ? (
                      <span>
                        {t('solar_year', { year: currentYear })}:{' '}
                        <strong className="text-stone-800 dark:text-stone-200">
                          {new Date(ev.solar_date).toLocaleDateString(locale === 'vi' ? 'vi-VN' : locale)}
                        </strong>
                      </span>
                    ) : (
                      <span>{t('annual')}</span>
                    )}

                    <span className="flex items-center font-semibold text-amber-600 group-hover:translate-x-0.5 transition-transform dark:text-amber-400">
                      {t('see_more')} <ChevronRight className="size-3.5" />
                    </span>
                  </div>

                </div>

              </Link>
            ))}
          </div>
        )}

      </div>

    </div>
  );
}
