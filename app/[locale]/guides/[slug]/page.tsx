import React, { cache } from 'react';
import { notFound } from 'next/navigation';
import type { Metadata } from 'next';
import Image from 'next/image';
import { getFormatter, getTranslations } from 'next-intl/server';
import prisma from '@/lib/prisma';
import { decodeSlug } from '@/lib/decode-slug';
import { isUuid } from '@/lib/favorites';
import { Link } from '@/i18n/navigation';
import { ChevronRight, ShieldCheck, Star, Languages, MapPin, Award, CheckCircle2 } from 'lucide-react';
import { GuideBookingWidget } from '@/components/guides/GuideBookingWidget';

interface Props {
  params: Promise<{ locale: string; slug: string }>;
}

// Cột id là UUID: chỉ so khớp id khi tham số đúng định dạng UUID, nếu không Postgres báo lỗi P2007.
// cache() để generateMetadata và trang dùng chung một truy vấn trong cùng request.
const getGuide = cache(async (slugOrId: string) => {
  const slug = decodeSlug(slugOrId);
  const encodedSlug = encodeURIComponent(slug);
  return prisma.guide_Profile.findFirst({
    where: {
      OR: isUuid(slug) ? [{ slug }, { slug: encodedSlug }, { id: slug }] : [{ slug }, { slug: encodedSlug }],
      is_active: true,
    },
    include: {
      reviews: {
        include: {
          user: {
            select: { id: true, username: true, avatar: true },
          },
        },
        orderBy: { created_at: 'desc' },
        take: 20,
      },
    },
  });
});

export async function generateMetadata(props: Props): Promise<Metadata> {
  const { locale, slug } = await props.params;
  const t = await getTranslations({ locale, namespace: 'tour_guides' });
  const guide = await getGuide(slug);

  if (!guide) {
    return { title: t('not_found_title') };
  }

  return {
    title: t('detail_meta_title', { name: guide.full_name }),
    description:
      guide.bio ||
      t('detail_meta_desc', {
        name: guide.full_name,
        card: guide.card_type || t('card_default'),
        years: guide.experience_years,
      }),
  };
}

export default async function GuideDetailPage(props: Props) {
  const { locale, slug } = await props.params;
  const t = await getTranslations({ locale, namespace: 'tour_guides' });
  const format = await getFormatter({ locale });
  const guide = await getGuide(slug);

  if (!guide) {
    notFound();
  }

  const languages = (guide.languages as string[]) || ['vi'];
  const areas = (guide.areas as string[]) || [];
  const specialties = (guide.specialties as string[]) || [];

  return (
    <div className="min-h-screen bg-slate-50 pb-20 dark:bg-stone-950">

      {/* Breadcrumb Bar */}
      <div className="border-b border-slate-200 bg-white py-3 dark:border-stone-800 dark:bg-stone-900">
        <div className="mx-auto flex max-w-7xl items-center gap-2 px-4 sm:px-6 lg:px-8 text-xs font-medium text-slate-500">
          <Link href="/" className="hover:text-orange-600 transition-colors">
            {t('breadcrumb_home')}
          </Link>
          <ChevronRight className="size-3 text-slate-400" />
          <Link href="/guides" className="hover:text-orange-600 transition-colors">
            {t('breadcrumb_guides')}
          </Link>
          <ChevronRight className="size-3 text-slate-400" />
          <span className="text-slate-900 font-semibold truncate max-w-xs dark:text-white">
            {guide.full_name}
          </span>
        </div>
      </div>

      <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
        <div className="grid grid-cols-1 gap-8 lg:grid-cols-12">

          {/* CỘT TRÁI (8 phần): HỒ SƠ CHI TIẾT */}
          <div className="lg:col-span-8 space-y-6">

            {/* Header Profile Box */}
            <div className="flex flex-col sm:flex-row items-start sm:items-center gap-6 rounded-3xl border border-slate-200 bg-white p-6 sm:p-8 shadow-sm dark:border-stone-800 dark:bg-stone-900">
              <div className="relative size-28 sm:size-32 shrink-0 overflow-hidden rounded-3xl border-4 border-orange-500/20 bg-slate-100 shadow-md">
                <Image
                  src={
                    guide.avatar_url ||
                    'https://images.unsplash.com/photo-1534528741775-53994a69daeb?q=80&w=400'
                  }
                  alt={guide.full_name}
                  fill
                  sizes="128px"
                  className="object-cover"
                  priority
                />
              </div>

              <div className="space-y-2">
                <div className="flex flex-wrap items-center gap-2">
                  <h1 className="text-2xl sm:text-3xl font-bold font-sans text-slate-900 dark:text-white">
                    {guide.full_name}
                  </h1>
                  {guide.is_verified && (
                    <span className="flex items-center gap-1 rounded-full bg-blue-50 px-2.5 py-0.5 text-xs font-semibold text-blue-700 border border-blue-200">
                      <ShieldCheck className="size-3.5" /> {t('verified_badge')}
                    </span>
                  )}
                </div>

                <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500">
                  <span className="rounded-lg bg-orange-50 px-2.5 py-1 font-bold text-orange-700 border border-orange-200">
                    {guide.card_type || t('card_default')}
                  </span>
                  {guide.card_number && (
                    <span>
                      {t('card_number')} <b>{guide.card_number}</b>
                    </span>
                  )}
                  <span>•</span>
                  <span>{t('experience_years', { years: guide.experience_years })}</span>
                </div>

                <div className="flex items-center gap-2 text-sm text-slate-600 dark:text-stone-300 pt-1">
                  <span className="flex items-center gap-1 font-bold text-amber-500">
                    <Star className="size-4 fill-current" />
                    {Number(guide.rating_avg).toFixed(1)}
                  </span>
                  <span>{t('reviews_count', { count: guide.reviews_count })}</span>
                </div>
              </div>
            </div>

            {/* Giới thiệu & Tiểu sử (nội dung do HDV tự viết) */}
            <div className="rounded-3xl border border-slate-200 bg-white p-6 sm:p-8 shadow-sm dark:border-stone-800 dark:bg-stone-900 space-y-3">
              <h2 className="text-lg font-bold text-slate-900 dark:text-white">{t('about_title')}</h2>
              {guide.bio ? (
                <p className="text-sm leading-relaxed text-slate-700 dark:text-stone-300 whitespace-pre-line font-normal">
                  {guide.bio}
                </p>
              ) : (
                <p className="text-sm italic text-slate-500">{t('bio_fallback')}</p>
              )}
            </div>

            {/* Ngôn ngữ & Khu vực thế mạnh */}
            <div className="grid grid-cols-1 gap-6 sm:grid-cols-2">
              <div className="rounded-3xl border border-slate-200 bg-white p-6 shadow-sm dark:border-stone-800 dark:bg-stone-900 space-y-3">
                <h3 className="text-base font-bold text-slate-900 dark:text-white flex items-center gap-2">
                  <Languages className="size-4 text-orange-600" /> {t('languages_title')}
                </h3>
                <div className="flex flex-wrap gap-2 text-xs">
                  {languages.map((lang, idx) => (
                    <span
                      key={idx}
                      className="rounded-xl bg-orange-50 px-3 py-1.5 font-bold uppercase text-orange-700 border border-orange-200"
                    >
                      {lang}
                    </span>
                  ))}
                </div>
              </div>

              <div className="rounded-3xl border border-slate-200 bg-white p-6 shadow-sm dark:border-stone-800 dark:bg-stone-900 space-y-3">
                <h3 className="text-base font-bold text-slate-900 dark:text-white flex items-center gap-2">
                  <MapPin className="size-4 text-orange-600" /> {t('areas_title')}
                </h3>
                <div className="flex flex-wrap gap-1.5 text-xs text-slate-700">
                  {areas.map((area, idx) => (
                    <span key={idx} className="rounded-xl bg-slate-100 px-3 py-1.5 font-medium">
                      {area}
                    </span>
                  ))}
                </div>
              </div>
            </div>

            {/* Chủ đề chuyên sâu */}
            {specialties.length > 0 && (
              <div className="rounded-3xl border border-slate-200 bg-white p-6 shadow-sm dark:border-stone-800 dark:bg-stone-900 space-y-3">
                <h3 className="text-base font-bold text-slate-900 dark:text-white flex items-center gap-2">
                  <Award className="size-4 text-orange-600" /> {t('specialties_title')}
                </h3>
                <div className="flex flex-wrap gap-2 text-xs">
                  {specialties.map((spec, idx) => (
                    <span key={idx} className="flex items-center gap-1.5 rounded-xl bg-amber-50 px-3 py-1.5 text-amber-800 font-semibold border border-amber-200">
                      <CheckCircle2 className="size-3.5 text-amber-600" />
                      {spec}
                    </span>
                  ))}
                </div>
              </div>
            )}

            {/* Đánh giá từ khách du lịch */}
            <div className="rounded-3xl border border-slate-200 bg-white p-6 sm:p-8 shadow-sm dark:border-stone-800 dark:bg-stone-900 space-y-4">
              <h3 className="text-xl font-bold text-slate-900 dark:text-white">
                {t('reviews_title', { count: guide.reviews.length })}
              </h3>

              {guide.reviews.length === 0 ? (
                <p className="text-xs text-slate-500 italic">{t('no_reviews')}</p>
              ) : (
                <div className="space-y-3">
                  {guide.reviews.map((rev) => (
                    <div key={rev.id} className="rounded-2xl border border-slate-100 bg-slate-50 p-4 dark:border-stone-800 dark:bg-stone-950">
                      <div className="flex items-center justify-between">
                        <div className="flex items-center gap-2.5">
                          <div className="size-8 rounded-full bg-orange-100 text-orange-700 font-bold flex items-center justify-center text-xs">
                            {rev.user?.username?.charAt(0)?.toUpperCase() || 'U'}
                          </div>
                          <div>
                            <span className="font-semibold text-xs text-slate-900 dark:text-white">
                              {rev.user?.username || t('anonymous')}
                            </span>
                            <div className="flex text-amber-500">
                              {Array.from({ length: rev.rating }).map((_, i) => (
                                <Star key={i} className="size-3 fill-current" />
                              ))}
                            </div>
                          </div>
                        </div>
                        <span className="text-[11px] text-slate-400">
                          {format.dateTime(new Date(rev.created_at), { dateStyle: 'medium' })}
                        </span>
                      </div>
                      {rev.comment && (
                        <p className="mt-2 text-xs text-slate-600 dark:text-stone-300 leading-relaxed">
                          {rev.comment}
                        </p>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </div>

          </div>

          {/* CỘT PHẢI (4 phần): KHUNG ĐẶT LỊCH HƯỚNG DẪN VIÊN */}
          <div className="lg:col-span-4 space-y-4">
            <div className="sticky top-20">
              <GuideBookingWidget
                guide={{
                  id: guide.id,
                  slug: guide.slug,
                  full_name: guide.full_name,
                  daily_rate: Number(guide.daily_rate),
                  half_day_rate: Number(guide.half_day_rate),
                  phone: guide.phone,
                }}
              />
            </div>
          </div>

        </div>
      </div>

    </div>
  );
}
