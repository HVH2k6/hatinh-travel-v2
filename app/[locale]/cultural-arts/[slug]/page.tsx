import { CulturalArt } from "@/interface/ICulturalArt";
import { CulturalArtDetailView } from "@/models/cultural-arts/cultural-art-detail-view";
import { notFound } from "next/navigation";

import prisma from "@/lib/prisma";
import { sanitizeEmbed, sanitizeRichText } from "@/lib/sanitize";
import type { Metadata } from "next";
import { cache } from 'react';
import { getTranslations } from 'next-intl/server';
import { JsonLd } from '@/components/seo/json-ld';
import { absoluteImage, breadcrumbLd, buildMetadata, localizedUrl, toPlainText } from '@/lib/seo';
import { decodeSlug } from '@/lib/decode-slug';

// link_video có thể là URL hoặc nguyên thẻ <iframe>: lọc iframe, chỉ nhận URL https.
function normalizeVideo(value: string | null): string | null {
  if (!value) return null;
  if (value.includes('<iframe')) return sanitizeEmbed(value) || null;
  return /^https:\/\//i.test(value.trim()) ? value.trim() : null;
}

// Hàm Server gọi Database trực tiếp (chuẩn App Router)
async function loadCulturalArtDetail(slug: string, locale: string): Promise<CulturalArt | null> {
  try {
    const encodedSlug = encodeURIComponent(slug);
    const translationWithSlug = await prisma.cultural_Art_Translation.findFirst({
      where: { OR: [{ slug }, { slug: encodedSlug }] }
    });

    if (!translationWithSlug) return null;

    const dbArt = await prisma.cultural_Art.findUnique({
      where: { id: translationWithSlug.cultural_art_id },
      include: {
        translations: true,
        address: {
          include: { 
            ward: true,
            translations: true 
          }
        },
        category: {
          include: { translations: true }
        }
      }
    });

    if (!dbArt || dbArt.is_active === false) return null;

    // 3. Map dữ liệu
    const translation = dbArt.translations?.find((t: any) => t.language_code === locale) || dbArt.translations?.find((t: any) => t.language_code === 'vi') || dbArt.translations?.[0];
    const catTrans = dbArt.category?.translations?.find((t: any) => t.language_code === locale) || dbArt.category?.translations?.find((t: any) => t.language_code === 'vi');
    const addrTrans = dbArt.address?.translations?.find((t: any) => t.language_code === locale) || dbArt.address?.translations?.find((t: any) => t.language_code === 'vi');

    const slugs: Record<string, string> = {};
    if (dbArt.translations) {
      dbArt.translations.forEach((t: any) => {
        slugs[t.language_code] = t.slug;
      });
    }

    return {
      id: dbArt.id,
      image: dbArt.image,
      list_image: dbArt.list_image as string[] | null,
      link_video: normalizeVideo(dbArt.link_video),
      name: translation?.name || '',
      slug: translation?.slug || '',
      slugs: slugs,
      description: sanitizeRichText(translation?.description),
      is_featured: dbArt.is_featured || false,
      views: dbArt.views || 0,
      position: dbArt.position || 0,
      category: catTrans ? { id: dbArt.category_id!, name: catTrans.name } : null,
      address: {
        ward: dbArt.address?.ward?.name || null,
        address_detail: addrTrans?.detail || '',
        map_url: dbArt.address?.map_url || null,
      },
      created_at: dbArt.created_at ? new Date(dbArt.created_at).toISOString() : null,
    };
  } catch (error) {
    console.error("Lỗi API văn hóa nghệ thuật:", error);
    return null;
  }
}

const getCulturalArtDetail = cache(loadCulturalArtDetail);

interface PageProps {
  params: Promise<{ locale: string; slug: string }>;
}

const pathsFor = (slugs: Record<string, string> | undefined, own: string) =>
  slugs && Object.keys(slugs).length
    ? Object.fromEntries(Object.entries(slugs).map(([code, s]) => [code, `/cultural-arts/${s}`]))
    : `/cultural-arts/${own}`;

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const { locale, slug } = await params;
  const art = await getCulturalArtDetail(decodeSlug(slug), locale);
  if (!art) return { title: 'Not found', robots: { index: false } };

  const fallback = locale === 'vi' ? 'Khám phá văn hoá nghệ thuật Hà Tĩnh' : 'Discover the arts and culture of Ha Tinh';
  return buildMetadata({
    locale,
    paths: pathsFor(art.slugs, art.slug),
    canonicalPath: `/cultural-arts/${art.slug}`,
    title: art.name,
    description: toPlainText(art.description) || fallback,
    image: art.image,
  });
}

export default async function CulturalArtDetailPage({ params }: PageProps) {
  const { locale, slug } = await params;
  const data = await getCulturalArtDetail(decodeSlug(slug), locale);
  if (!data) notFound();

  const t = await getTranslations({ locale, namespace: 'nav' });
  const ownPath = `/cultural-arts/${data.slug}`;
  const artLd = {
    '@context': 'https://schema.org',
    '@type': 'CreativeWork',
    name: data.name,
    description: toPlainText(data.description, 300),
    image: absoluteImage(data.image),
    url: localizedUrl(locale, ownPath),
    inLanguage: locale,
    dateCreated: data.created_at ?? undefined,
  };

  return (
    <>
      <JsonLd
        data={[
          artLd,
          breadcrumbLd(locale, [
            { name: t('home'), path: '/' },
            { name: t('culture'), path: '/cultural-arts' },
            { name: data.name, path: ownPath },
          ]),
        ]}
      />
      <CulturalArtDetailView item={data} />
    </>
  );
}
