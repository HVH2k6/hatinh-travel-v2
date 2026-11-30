import React from 'react';
import Image from 'next/image';
import type { Metadata } from 'next';
import prisma from '@/lib/prisma';
import { Link } from '@/i18n/navigation';
import {
  Sparkles,
  Headphones,
  MapPin,
  ChevronRight,
  ArrowRight,
  Landmark,
  Layers,
} from 'lucide-react';
import { getTranslations } from 'next-intl/server';
import { buildMetadata } from '@/lib/seo';

interface Props {
  params: Promise<{ locale: string }>;
}

export async function generateMetadata(props: Props): Promise<Metadata> {
  const { locale } = await props.params;
  const t = await getTranslations({ locale, namespace: 'exhibits' });
  return buildMetadata({ locale, paths: '/exhibits', title: t('title'), description: t('subtitle') });
}

export default async function ExhibitsListPage(props: Props) {
  const { locale } = await props.params;
  const t = await getTranslations({ locale, namespace: 'exhibits' });

  const rawSpaces = await prisma.exhibit_Space.findMany({
    where: { is_active: true },
    include: {
      translations: { where: { language_code: { in: [locale, 'vi'] } } },
      attraction: {
        include: {
          translations: { where: { language_code: { in: [locale, 'vi'] } } },
        },
      },
      zones: {
        include: {
          translations: { where: { language_code: { in: [locale, 'vi'] } } },
        },
      },
      items: {
        where: { is_active: true },
        select: { id: true, audio_url: true },
      },
    },
    orderBy: { created_at: 'desc' },
  });

  const spaces = rawSpaces.map((space) => {
    const spaceTrans =
      space.translations.find((tr) => tr.language_code === locale) ||
      space.translations[0] ||
      {};
    const attractionTrans =
      space.attraction?.translations?.find((tr) => tr.language_code === locale) ||
      space.attraction?.translations?.[0] ||
      {};
    const hasAudio = space.items.some((i) => !!i.audio_url);

    return {
      id: space.id,
      slug: spaceTrans.slug || space.slug,
      cover_image:
        space.cover_image ||
        'https://images.unsplash.com/photo-1566127444979-b3d2b654e3d7?q=80&w=1200&auto=format&fit=crop',
      name: spaceTrans.name || 'Không gian trưng bày số',
      description: spaceTrans.description || '',
      attraction: space.attraction
        ? {
            id: space.attraction.id,
            name: attractionTrans.name || 'Hà Tĩnh',
            slug: attractionTrans.slug || space.attraction.id,
          }
        : null,
      zones_count: space.zones.length,
      items_count: space.items.length,
      has_audio: hasAudio,
    };
  });

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 pb-24 dark:bg-stone-950 dark:text-stone-100">
      {/* 1. HERO BANNER: Không gian bảo tàng số sang trọng */}
      <div className="relative overflow-hidden bg-gradient-to-br from-amber-600 via-orange-600 to-amber-700 py-16 sm:py-24 text-white shadow-inner">
        <div className="absolute inset-0 opacity-15 mix-blend-overlay">
          <div className="absolute inset-0 bg-[radial-gradient(#fff_1px,transparent_1px)] [background-size:20px_20px]" />
        </div>

        <div className="relative mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 text-center space-y-4">
          <span className="inline-flex items-center gap-1.5 rounded-full bg-white/20 px-3.5 py-1 text-xs font-semibold text-white border border-white/30 backdrop-blur-md">
            <Sparkles className="size-3.5 text-amber-300" />
            {t('space_badge')}
          </span>
          <h1 className="text-3xl sm:text-5xl font-bold font-sans tracking-normal leading-tight">
            {t('title')}
          </h1>
          <p className="mx-auto max-w-2xl text-sm sm:text-base text-amber-100 font-light leading-relaxed">
            {t('subtitle')}
          </p>
        </div>
      </div>

      {/* 2. DANH SÁCH CÁC KHÔNG GIAN TRƯNG BÀY */}
      <div className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8">
        {spaces.length === 0 ? (
          <div className="rounded-3xl border border-dashed border-slate-300 bg-white p-12 text-center text-slate-500 max-w-xl mx-auto space-y-3 dark:border-stone-800 dark:bg-stone-900/40 dark:text-stone-400">
            <Landmark className="mx-auto size-12 text-slate-400 opacity-60" />
            <h3 className="text-lg font-bold text-slate-800 dark:text-stone-200">{t('empty_spaces')}</h3>
            <p className="text-xs text-slate-500 dark:text-stone-400">{t('empty_spaces_desc')}</p>
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-8 md:grid-cols-2 lg:grid-cols-3">
            {spaces.map((space) => (
              <Link
                key={space.id}
                href={`/exhibits/${space.slug}`}
                className="group relative flex flex-col overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-sm transition-all duration-300 hover:-translate-y-1.5 hover:border-orange-500/60 hover:shadow-xl dark:border-stone-800 dark:bg-stone-900"
              >
                {/* Cover Image */}
                <div className="relative aspect-[16/10] w-full overflow-hidden bg-slate-100 dark:bg-stone-950">
                  <Image
                    src={space.cover_image}
                    alt={space.name}
                    fill
                    className="object-cover transition-transform duration-500 group-hover:scale-105"
                    sizes="(max-width: 768px) 100vw, (max-width: 1200px) 50vw, 33vw"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-slate-900/80 via-slate-900/20 to-transparent" />

                  {/* Top badges */}
                  <div className="absolute left-3 top-3 flex flex-wrap items-center gap-1.5">
                    <span className="rounded-xl bg-slate-900/80 px-2.5 py-1 text-[11px] font-semibold text-white border border-white/20 backdrop-blur-md flex items-center gap-1">
                      <Layers className="size-3 text-amber-400" />
                      {t('zones_count', { count: space.zones_count })}
                    </span>
                    <span className="rounded-xl bg-slate-900/80 px-2.5 py-1 text-[11px] font-semibold text-white/90 border border-white/20 backdrop-blur-md">
                      {t('items_count', { count: space.items_count })}
                    </span>
                  </div>

                  {space.has_audio && (
                    <span className="absolute right-3 top-3 flex items-center gap-1 rounded-xl bg-orange-600 px-2.5 py-1 text-[11px] font-bold text-white shadow-md">
                      <Headphones className="size-3.5" />
                      {t('audio_guide')}
                    </span>
                  )}
                </div>

                {/* Content */}
                <div className="flex flex-1 flex-col justify-between p-6">
                  <div className="space-y-3">
                    {space.attraction && (
                      <div className="flex items-center gap-1.5 text-xs text-orange-600 font-semibold dark:text-amber-400">
                        <MapPin className="size-3.5 shrink-0" />
                        <span className="truncate">{space.attraction.name}</span>
                      </div>
                    )}

                    <h2 className="text-xl font-bold font-sans text-slate-900 group-hover:text-orange-600 transition-colors dark:text-white dark:group-hover:text-amber-400">
                      {space.name}
                    </h2>

                    {space.description && (
                      <p className="text-xs leading-relaxed text-slate-600 line-clamp-3 font-normal dark:text-stone-300">
                        {space.description}
                      </p>
                    )}
                  </div>

                  {/* Action link */}
                  <div className="mt-6 flex items-center justify-between border-t border-slate-100 pt-4 text-xs dark:border-stone-800">
                    <span className="text-slate-400 font-medium">
                      {t('space_badge')}
                    </span>
                    <span className="flex items-center gap-1 font-bold text-orange-600 group-hover:translate-x-1 transition-transform dark:text-amber-400">
                      {t('explore_space')} <ChevronRight className="size-4" />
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
