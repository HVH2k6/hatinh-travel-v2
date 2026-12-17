import React from 'react';
import type { Metadata } from 'next';
import { getTranslations } from 'next-intl/server';
import prisma from '@/lib/prisma';
import { GUIDE_USER_AVATAR, guideAvatarUrl } from '@/lib/guides/avatar';
import { Sparkles, Compass } from 'lucide-react';
import { GuidesFilterView, GuideItem } from '@/components/guides/GuidesFilterView';
import { buildMetadata } from '@/lib/seo';

interface Props {
  params: Promise<{ locale: string }>;
}

export async function generateMetadata(props: Props): Promise<Metadata> {
  const { locale } = await props.params;
  const t = await getTranslations({ locale, namespace: 'tour_guides' });
  return buildMetadata({ locale, paths: '/guides', title: t('meta_title'), description: t('meta_desc') });
}

export default async function GuidesPage(props: Props) {
  const { locale } = await props.params;
  const t = await getTranslations({ locale, namespace: 'tour_guides' });

  const rawGuides = await prisma.guide_Profile.findMany({
    where: { is_active: true },
    include: {
      ...GUIDE_USER_AVATAR,
      availabilities: {
        where: { all_day_busy: true },
        select: { date: true },
      },
      bookings: {
        where: { status: 'confirmed' },
        select: { tour_date: true, end_date: true },
      },
    },
    orderBy: [{ rating_avg: 'desc' }, { reviews_count: 'desc' }],
  });

  const formattedGuides: GuideItem[] = rawGuides.map((g) => {
    // Thu thập danh sách ngày bận dạng YYYY-MM-DD
    const busyDatesSet = new Set<string>();

    g.availabilities.forEach((a) => {
      busyDatesSet.add(a.date.toISOString().slice(0, 10));
    });

    g.bookings.forEach((b) => {
      const start = new Date(b.tour_date);
      const end = b.end_date ? new Date(b.end_date) : start;
      const cur = new Date(start);
      while (cur <= end) {
        busyDatesSet.add(cur.toISOString().slice(0, 10));
        cur.setDate(cur.getDate() + 1);
      }
    });

    return {
      id: g.id,
      user_id: g.user_id,
      full_name: g.full_name,
      slug: g.slug,
      avatar_url: guideAvatarUrl(g),
      phone: g.phone,
      email: g.email,
      card_number: g.card_number,
      card_type: g.card_type,
      languages: (g.languages as string[]) || ['vi'],
      areas: (g.areas as string[]) || [],
      specialties: (g.specialties as string[]) || [],
      bio: g.bio,
      experience_years: g.experience_years,
      daily_rate: Number(g.daily_rate),
      half_day_rate: Number(g.half_day_rate),
      rating_avg: Number(g.rating_avg),
      reviews_count: g.reviews_count,
      is_verified: g.is_verified,
      busy_dates: Array.from(busyDatesSet),
    };
  });

  return (
    <div className="min-h-screen bg-slate-50 pb-20 dark:bg-stone-950">
      
      {/* 1. HERO BANNER: Hướng dẫn viên du lịch */}
      <div className="relative overflow-hidden bg-gradient-to-br from-amber-600 via-orange-600 to-amber-700 py-16 text-white sm:py-20 shadow-inner">
        <div className="absolute inset-0 opacity-15 mix-blend-overlay">
          <div className="absolute inset-0 bg-[radial-gradient(#fff_1px,transparent_1px)] [background-size:20px_20px]" />
        </div>

        <div className="relative mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 text-center space-y-3">
          <span className="inline-flex items-center gap-1.5 rounded-full bg-white/20 px-3.5 py-1 text-xs font-semibold text-white border border-white/30 backdrop-blur-md">
            <Sparkles className="size-3.5 text-amber-300" />
            {t('hero_badge')}
          </span>
          <h1 className="text-3xl sm:text-5xl font-bold font-sans tracking-normal leading-tight">
            {t('hero_title')}
          </h1>
          <p className="mx-auto max-w-2xl text-sm sm:text-base text-amber-100 font-light leading-relaxed">
            {t('hero_desc')}
          </p>
        </div>
      </div>

      {/* 2. KHU VỰC BỘ LỌC VÀ DANH SÁCH HDV */}
      <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
        <GuidesFilterView initialGuides={formattedGuides} locale={locale} />
      </div>

    </div>
  );
}
