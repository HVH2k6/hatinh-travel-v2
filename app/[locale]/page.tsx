import { Compass, Landmark, ShoppingBag, UtensilsCrossed, type LucideIcon } from "lucide-react";
import { Metadata } from 'next';
import { getTranslations } from "next-intl/server";

import { Link } from '@/i18n/navigation';
import prisma from "@/lib/prisma";
import { getPopularAttractions } from "@/lib/data/attractions";
import AIChatBox from "@/components/AIChatBox";
import { HeroSection } from "@/components/sections/hero-section";
import { AiAssistantBand } from "@/components/sections/ai-assistant-band";
import { SectionHeader } from "@/components/layout/section-header";
import { BlogCard } from "@/components/cards/blog-card";
import { getLatestBlogs } from "@/lib/data/blogs";
import { JsonLd } from "@/components/seo/json-ld";
import { buildMetadata, websiteLd, SITE_NAME } from "@/lib/seo";
import AttractionData from "@/models/attractions/AttractionData";
import CulturalArtData from "@/models/cultural-arts/cultural-art-data";
import LocalSpecialtyData from "@/models/local-specialty/local-specialty-data";
import { UpcomingEventsSection } from "@/components/sections/upcoming-events-section";
import { ExhibitsSection } from "@/components/sections/exhibits-section";

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: 'home.hero' });
  return {
    ...buildMetadata({ locale, paths: '', title: `${SITE_NAME} – ${t('title')}`, description: t('description') }),
    title: { absolute: `${SITE_NAME} – ${t('title')}` },
  };
}

async function getCounts() {
  try {
    const [attractions, specialties, culture, shops] = await Promise.all([
      prisma.tourist_Attraction.count({ where: { is_active: true } }),
      prisma.local_Specialty.count({ where: { status: 'active' } }),
      prisma.cultural_Art.count({ where: { is_active: true } }),
      prisma.shop.count({ where: { status: 'active' } }),
    ]);
    return { attractions, specialties, culture, shops };
  } catch (error) {
    console.error('Lỗi đếm dữ liệu trang chủ:', error);
    return null;
  }
}

async function getSuggestions(locale: string) {
  try {
    const top = await getPopularAttractions(locale, 3);
    return top.filter((a) => a.slug).map((a) => ({ label: a.name, href: `/tourist-attractions/${a.slug}` }));
  } catch {
    return [];
  }
}

async function loadLatestBlogs(locale: string) {
  try {
    return await getLatestBlogs(locale, 3);
  } catch (error) {
    console.error('Lỗi lấy bài viết mới:', error);
    return [];
  }
}

export default async function HomePage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  const [t, tn, tc, counts, suggestions, blogs] = await Promise.all([
    getTranslations('homepage'),
    getTranslations('nav'),
    getTranslations('common'),
    getCounts(),
    getSuggestions(locale),
    loadLatestBlogs(locale),
  ]);

  const tiles: { href: string; label: string; count?: string; icon: LucideIcon }[] = [
    { href: '/tourist-attractions', label: tn('attractions'), count: counts ? t('count_attractions', { count: counts.attractions }) : undefined, icon: Compass },
    { href: '/local-specialty', label: tn('specialties'), count: counts ? t('count_specialties', { count: counts.specialties }) : undefined, icon: UtensilsCrossed },
    { href: '/cultural-arts', label: tn('culture'), count: counts ? t('count_culture', { count: counts.culture }) : undefined, icon: Landmark },
    { href: '/market', label: tn('market'), count: counts ? t('count_shops', { count: counts.shops }) : undefined, icon: ShoppingBag },
  ];

  return (
    <div className="pb-20">
      <JsonLd data={websiteLd(locale)} />
      <HeroSection suggestions={suggestions} />
      <AIChatBox />

      {/* Danh mục */}
      <section className="relative mx-auto -mt-10 max-w-[1200px] px-4 sm:px-6">
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-4 lg:gap-4">
          {tiles.map(({ href, label, count, icon: Icon }) => (
            <Link
              key={href}
              href={href}
              className="flex items-center gap-3 rounded-xl border border-slate-200 bg-white p-4 shadow-sm transition-colors hover:border-slate-300 sm:gap-4 sm:p-5"
            >
              <span className="flex size-11 shrink-0 items-center justify-center rounded-lg bg-orange-50 text-orange-700">
                <Icon className="size-5" aria-hidden="true" />
              </span>
              <span className="flex min-w-0 flex-col">
                <span className="text-sm font-semibold text-slate-900 sm:text-base">{label}</span>
                {count && <span className="text-sm text-slate-500">{count}</span>}
              </span>
            </Link>
          ))}
        </div>
      </section>

      <section className="mx-auto max-w-[1200px] px-4 pt-16 sm:px-6 lg:pt-20">
        <SectionHeader tag={t('featured_tag')} title={t('featured_title')} href="/tourist-attractions" linkLabel={tc('see_all')} />
        <AttractionData locale={locale} />
      </section>

      <section className="mx-auto max-w-[1200px] px-4 pt-16 sm:px-6 lg:pt-20">
        <SectionHeader tag={t('specialties_tag')} title={t('specialties_title')} href="/local-specialty" linkLabel={tc('see_all')} />
        <LocalSpecialtyData locale={locale} take={4} />
      </section>

      <section className="mx-auto max-w-[1200px] px-4 pt-16 sm:px-6 lg:pt-20">
        <SectionHeader tag={t('culture_tag')} title={t('culture_title')} href="/cultural-arts" linkLabel={tc('see_all')} />
        <CulturalArtData locale={locale} take={4} />
      </section>

      <UpcomingEventsSection locale={locale} />

      <ExhibitsSection locale={locale} />

      <section className="mx-auto max-w-[1200px] px-4 pt-16 sm:px-6 lg:pt-20">
        <AiAssistantBand />
      </section>

      {blogs.length > 0 && (
        <section className="mx-auto max-w-[1200px] px-4 pt-16 sm:px-6 lg:pt-20">
          <SectionHeader tag={t('guides_tag')} title={t('guides_title')} href="/blog" linkLabel={tc('see_all')} />
          <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {blogs.map((blog) => (
              <BlogCard key={blog.id} item={blog} />
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
