
import { LocalSpecialty } from "@/interface/ILocalSpecialty";
import { LocalSpecialtyDetailView } from "@/models/local-specialty/local-specialty-detail";
import { notFound } from "next/navigation";
import { Metadata } from 'next';
import { sanitizeRichText } from "@/lib/sanitize";
import { cache } from 'react';
import { getTranslations } from 'next-intl/server';
import { JsonLd } from '@/components/seo/json-ld';
import { getServicesForSpecialty } from '@/lib/data/services';
import { RelatedServicesSection } from '@/components/services/RelatedServicesSection';
import { absoluteImage, breadcrumbLd, buildMetadata, localizedUrl, toPlainText } from '@/lib/seo';
import { decodeSlug } from '@/lib/decode-slug';

export async function generateMetadata({ params }: { params: Promise<{ locale: string; slug: string }> }): Promise<Metadata> {
  const { locale, slug } = await params;
  const specialty = await getData(decodeSlug(slug), locale);
  if (!specialty) return { title: 'Not found', robots: { index: false } };

  const fallback = locale === 'vi' ? 'Khám phá đặc sản địa phương tại Hà Tĩnh' : 'Discover local specialties in Ha Tinh';
  return buildMetadata({
    locale,
    paths: pathsFor(specialty.slugs, specialty.slug),
    canonicalPath: `/local-specialty/${specialty.slug}`,
    title: specialty.name,
    description: toPlainText(specialty.description) || fallback,
    image: specialty.image,
  });
}

const pathsFor = (slugs: Record<string, string> | undefined, own: string) =>
  slugs && Object.keys(slugs).length
    ? Object.fromEntries(Object.entries(slugs).map(([code, s]) => [code, `/local-specialty/${s}`]))
    : `/local-specialty/${own}`;

import prisma from "@/lib/prisma";

async function loadData(slug: string, locale: string): Promise<LocalSpecialty | null> {
  try {
    const encodedSlug = encodeURIComponent(slug);
    const translationWithSlug = await prisma.local_Specialty_Translation.findFirst({
      where: { OR: [{ slug }, { slug: encodedSlug }] }
    });

    if (!translationWithSlug) return null;

    const dbSpecialty = await prisma.local_Specialty.findUnique({
      where: { id: translationWithSlug.local_specialty_id, status: 'active' },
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
        },
        unit: {
          include: { translations: true }
        }
      }
    });

    if (!dbSpecialty) return null;

    // 3. Map dữ liệu
    const translation = dbSpecialty.translations?.find((t: any) => t.language_code === locale) || dbSpecialty.translations?.find((t: any) => t.language_code === 'vi') || dbSpecialty.translations?.[0];
    const catTrans = dbSpecialty.category?.translations?.find((t: any) => t.language_code === locale) || dbSpecialty.category?.translations?.find((t: any) => t.language_code === 'vi');
    const unitTrans = dbSpecialty.unit?.translations?.find((t: any) => t.language_code === locale) || dbSpecialty.unit?.translations?.find((t: any) => t.language_code === 'vi');
    const addrTrans = dbSpecialty.address?.translations?.find((t: any) => t.language_code === locale) || dbSpecialty.address?.translations?.find((t: any) => t.language_code === 'vi');

    const slugs: Record<string, string> = {};
    if (dbSpecialty.translations) {
      dbSpecialty.translations.forEach((t: any) => {
        slugs[t.language_code] = t.slug;
      });
    }

    return {
      id: dbSpecialty.id,
      image: dbSpecialty.image,
      sub_image: dbSpecialty.list_image as string[] | null,
      name: translation?.name || '',
      slug: translation?.slug || '',
      slugs: slugs,
      description: sanitizeRichText(translation?.description),
      ingredients: translation?.ingredients || null,
      category: catTrans ? { id: dbSpecialty.category_id!, name: catTrans.name } : null,
      unit: unitTrans?.name || null,
      price: dbSpecialty.price ? Number(dbSpecialty.price) : 0,
      address: {
        ward: dbSpecialty.address?.ward?.name || null,
        district: dbSpecialty.address?.ward?.district_name || null,
        address_detail: addrTrans?.detail || '',
        map_url: dbSpecialty.address?.map_url || null,
      },
      is_featured: dbSpecialty.is_featured || false,
      view_count: dbSpecialty.views || 0,
    };
  } catch (error) {
    console.error("Lỗi API đặc sản:", error);
    return null;
  }
}

const getData = cache(loadData);

interface PageProps {
  params: Promise<{ locale: string; slug: string }>;
}

export default async function LocalSpecialtyDetailPage({ params }: PageProps) {
  const { locale, slug } = await params;
  const item = await getData(decodeSlug(slug), locale);
  if (!item) notFound();

  const [t, whereToEat] = await Promise.all([
    getTranslations({ locale, namespace: 'nav' }),
    getServicesForSpecialty(item.id, locale).catch(() => []),
  ]);
  const ownPath = `/local-specialty/${item.slug}`;
  const specialtyLd = {
    '@context': 'https://schema.org',
    '@type': 'Thing',
    name: item.name,
    description: toPlainText(item.description, 300),
    image: absoluteImage(item.image),
    url: localizedUrl(locale, ownPath),
  };

  return (
    <>
      <JsonLd
        data={[
          specialtyLd,
          breadcrumbLd(locale, [
            { name: t('home'), path: '/' },
            { name: t('specialties'), path: '/local-specialty' },
            { name: item.name, path: ownPath },
          ]),
        ]}
      />
      <LocalSpecialtyDetailView item={item} />
      <RelatedServicesSection locale={locale} services={whereToEat} variant="where_to_eat" />
    </>
  );
}
