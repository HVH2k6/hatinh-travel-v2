import React from 'react';
import Image from 'next/image';
import prisma from '@/lib/prisma';
import { Link } from '@/i18n/navigation';
import { Headphones, Sparkles, ChevronRight, Layers, MapPin } from 'lucide-react';
import { SectionHeader } from '@/components/layout/section-header';
import { getTranslations } from 'next-intl/server';

interface ExhibitsSectionProps {
  locale: string;
}

export async function ExhibitsSection({ locale }: ExhibitsSectionProps) {
  const t = await getTranslations({ locale, namespace: 'exhibits' });

  const spaces = await prisma.exhibit_Space.findMany({
    where: { is_active: true },
    take: 3,
    orderBy: { created_at: 'desc' },
    include: {
      translations: { where: { language_code: { in: [locale, 'vi'] } } },
      attraction: {
        include: {
          translations: { where: { language_code: { in: [locale, 'vi'] } } },
        },
      },
      zones: true,
      items: {
        where: { is_active: true },
        select: { id: true, audio_url: true },
      },
    },
  });

  if (spaces.length === 0) return null;

  return (
    <section className="mx-auto max-w-[1200px] px-4 pt-16 sm:px-6 lg:pt-20">
      <SectionHeader
        tag={t('space_badge')}
        title={t('title')}
        href="/exhibits"
        linkLabel={t('explore_space')}
      />

      <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3">
        {spaces.map((space) => {
          const trans =
            space.translations.find((tr) => tr.language_code === locale) ||
            space.translations[0] ||
            {};
          const attractionTrans =
            space.attraction?.translations?.find((tr) => tr.language_code === locale) ||
            space.attraction?.translations?.[0];
          const hasAudio = space.items.some((i) => !!i.audio_url);

          const img =
            space.cover_image ||
            'https://images.unsplash.com/photo-1566127444979-b3d2b654e3d7?q=80&w=800&auto=format&fit=crop';

          return (
            <Link
              key={space.id}
              href={`/exhibits/${space.slug}`}
              className="group flex flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white text-slate-900 shadow-sm transition-all duration-300 hover:-translate-y-1 hover:border-orange-500/60 hover:shadow-xl dark:border-stone-800 dark:bg-stone-900 dark:text-stone-100"
            >
              <div className="relative aspect-[16/10] w-full overflow-hidden bg-slate-100 dark:bg-stone-950">
                <Image
                  src={img}
                  alt={trans.name || t('title')}
                  fill
                  className="object-cover transition-transform duration-500 group-hover:scale-105"
                  sizes="(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 33vw"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-slate-950/70 via-transparent to-transparent" />

                <div className="absolute left-3 top-3 flex items-center gap-1.5">
                  <span className="rounded-xl bg-slate-900/80 px-2.5 py-1 text-xs font-semibold text-white border border-white/20 backdrop-blur-md flex items-center gap-1">
                    <Layers className="size-3 text-amber-400" />
                    {t('zones_count', { count: space.zones.length })}
                  </span>
                </div>

                {hasAudio && (
                  <span className="absolute right-3 top-3 flex items-center gap-1 rounded-xl bg-orange-600 px-2.5 py-1 text-xs font-bold text-white shadow-md">
                    <Headphones className="size-3.5" />
                    {t('audio_guide')}
                  </span>
                )}
              </div>

              <div className="flex flex-1 flex-col justify-between p-5">
                <div className="space-y-2">
                  {attractionTrans && (
                    <div className="flex items-center gap-1.5 text-xs text-orange-600 font-semibold dark:text-amber-400">
                      <MapPin className="size-3.5 shrink-0" />
                      <span className="truncate">{attractionTrans.name}</span>
                    </div>
                  )}

                  <h3 className="text-base font-bold font-sans text-slate-900 group-hover:text-orange-600 transition-colors line-clamp-2 dark:text-white dark:group-hover:text-amber-400">
                    {trans.name}
                  </h3>

                  {trans.description && (
                    <p className="text-xs text-slate-600 line-clamp-2 leading-relaxed font-normal dark:text-stone-300">
                      {trans.description}
                    </p>
                  )}
                </div>

                <div className="mt-4 pt-3 border-t border-slate-100 flex items-center justify-between text-xs text-slate-400 dark:border-stone-800">
                  <span>{t('items_count', { count: space.items.length })}</span>
                  <span className="font-semibold text-orange-600 group-hover:translate-x-1 transition-transform flex items-center gap-1 dark:text-amber-400">
                    {t('explore_space')} <ChevronRight className="size-3.5" />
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
