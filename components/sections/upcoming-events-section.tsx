import React from 'react';
import Image from 'next/image';
import prisma from '@/lib/prisma';
import { getSolarDateFromLunar } from '@/lib/lunar';
import { Link } from '@/i18n/navigation';
import { MapPin, ChevronRight } from 'lucide-react';
import { SectionHeader } from '@/components/layout/section-header';
import { getTranslations } from 'next-intl/server';

interface UpcomingEventsSectionProps {
  locale: string;
}

export async function UpcomingEventsSection({ locale }: UpcomingEventsSectionProps) {
  const currentYear = new Date().getFullYear();
  const t = await getTranslations({ locale, namespace: 'events' });

  const events = await prisma.event.findMany({
    where: { is_active: true },
    take: 3,
    orderBy: [
      { lunar_month: 'asc' },
      { lunar_day: 'asc' },
      { solar_date: 'asc' },
    ],
    include: {
      translations: { where: { language_code: { in: [locale, 'vi'] } } },
      attraction: {
        include: {
          translations: { where: { language_code: { in: [locale, 'vi'] } } },
        },
      },
    },
  });

  if (events.length === 0) return null;

  return (
    <section className="mx-auto max-w-[1200px] px-4 pt-16 sm:px-6 lg:pt-20">
      <SectionHeader
        tag={t('section_tag')}
        title={t('section_title')}
        href="/events"
        linkLabel={t('section_view_all')}
      />

      <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3">
        {events.map((ev) => {
          const trans = ev.translations.find((tr) => tr.language_code === locale) || ev.translations[0] || {};
          const attractionTrans =
            ev.attraction?.translations.find((tr) => tr.language_code === locale) ||
            ev.attraction?.translations[0];

          let computedSolarDate = ev.solar_date;
          if (ev.lunar_day && ev.lunar_month) {
            try {
              computedSolarDate = getSolarDateFromLunar(ev.lunar_day, ev.lunar_month, currentYear);
            } catch {
              computedSolarDate = ev.solar_date;
            }
          }

          const img =
            ev.image_url ||
            ev.attraction?.image ||
            'https://images.unsplash.com/photo-1544644181-1484b3fdfc62?q=80&w=600';

          return (
            <Link
              key={ev.id}
              href={`/events/${ev.slug}`}
              className="group flex flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xs hover:shadow-lg transition-all duration-300 hover:-translate-y-1"
            >
              <div className="relative aspect-[16/10] w-full overflow-hidden bg-slate-100">
                <Image
                  src={img}
                  alt={trans.name || t('title')}
                  fill
                  className="object-cover transition-transform duration-500 group-hover:scale-105"
                  sizes="(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 33vw"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-black/60 via-transparent to-transparent" />

                {/* Badge ngày âm */}
                <div className="absolute left-3 top-3 rounded-xl bg-amber-500 text-stone-950 font-extrabold text-xs px-2.5 py-1 shadow-md">
                  {ev.lunar_day && ev.lunar_month ? (
                    <span>{ev.lunar_day}/{ev.lunar_month} {t('lunar')}</span>
                  ) : computedSolarDate ? (
                    <span>{new Date(computedSolarDate).toLocaleDateString(locale === 'vi' ? 'vi-VN' : locale)}</span>
                  ) : (
                    <span>{t('annual')}</span>
                  )}
                </div>
              </div>

              <div className="flex flex-1 flex-col justify-between p-5">
                <div className="space-y-2">
                  <div className="flex items-center gap-1.5 text-xs text-amber-600 font-semibold">
                    <MapPin className="size-3.5 shrink-0" />
                    <span className="truncate">{trans.location_name || attractionTrans?.name || 'Hà Tĩnh'}</span>
                  </div>

                  <h3 className="text-base font-bold text-slate-900 group-hover:text-orange-600 transition-colors line-clamp-2">
                    {trans.name}
                  </h3>

                  {trans.description && (
                    <p className="text-xs text-slate-500 line-clamp-2 leading-relaxed">
                      {trans.description}
                    </p>
                  )}
                </div>

                <div className="mt-4 pt-3 border-t border-slate-100 flex items-center justify-between text-xs text-slate-400">
                  <span>{t('card_tag')}</span>
                  <span className="font-semibold text-orange-600 group-hover:translate-x-1 transition-transform flex items-center gap-1">
                    {t('see_more')} <ChevronRight className="size-3.5" />
                  </span>
                </div>
              </div>
            </Link>
          );
        })}
      </div>
    </section>
  );
}
