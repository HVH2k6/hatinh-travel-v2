import React from 'react';
import type { Metadata } from 'next';
import { cache } from 'react';
import { getTranslations } from 'next-intl/server';
import { JsonLd } from '@/components/seo/json-ld';
import { aggregateRatingLd, absoluteImage, breadcrumbLd, buildMetadata, localizedUrl, toPlainText } from '@/lib/seo';
import { getRatingMap } from '@/lib/reviews';
import { getLocale } from 'next-intl/server';
import { notFound } from 'next/navigation';
import { IGetProductDetailResponse } from '@/interface/IProduct';
import ProductDetailClient from '@/models/product/product-detail';

interface PageProps {
  params: Promise<{
    slug: string;
    locale: string;
  }>;
}

import prisma from '@/lib/prisma';

const fetchProductDetail = cache(async function (slug: string, locale: string): Promise<any | null> {
  const encodedSlug = encodeURIComponent(slug);
  const product = await prisma.product.findFirst({
    where: { translations: { some: { OR: [{ slug }, { slug: encodedSlug }] } }, status: 'active' },
    include: {
      translations: true,
      unit: { include: { translations: true } },
      shop: { include: { translations: true } }
    }
  });

  if (!product) return null;

  prisma.product.update({
    where: { id: product.id },
    data: { views: { increment: 1 } }
  }).catch(console.error);

  const trans = product.translations.find((t: any) => t.language_code === locale) || product.translations[0];
  const unitTrans = product.unit?.translations.find((t: any) => t.language_code === locale) || product.unit?.translations[0];
  
  let shopData = null;
  if (product.shop) {
    const shopTrans = product.shop.translations.find((t: any) => t.language_code === locale) || product.shop.translations[0];
    shopData = {
      id: product.shop.id,
      slug: shopTrans?.slug || '',
      name: shopTrans?.name || 'N/A',
      logo_url: product.shop.logo_url,
      rating: Number(product.shop.rating ?? 0),
    };
  }

  return {
    success: true,
    data: {
      id: product.id,
      shop_id: product.shop_id,
      slug: trans?.slug || '',
      slugs: Object.fromEntries(product.translations.map((t: any) => [t.language_code, t.slug])),
      name: trans?.name || 'N/A',
      description: trans?.description || '',
      price: Number(product.price),
      image: product.image,
      list_image: typeof product.list_image === 'string' ? JSON.parse(product.list_image) : (product.list_image || []),
      is_featured: product.is_featured,
      views: product.views || 0,
      unit: unitTrans?.name || '',
      shop: shopData,
      created_at: product.created_at,
    }
  };
});

const pathsFor = (slugs: Record<string, string> | undefined, own: string) =>
  slugs && Object.keys(slugs).length
    ? Object.fromEntries(Object.entries(slugs).map(([code, s]) => [code, `/products/${s}`]))
    : `/products/${own}`;

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const { locale, slug } = await params;
  const response = await fetchProductDetail(decodeURIComponent(slug), locale);
  if (!response?.success || !response.data) return { title: 'Not found', robots: { index: false } };

  const product = response.data;
  return buildMetadata({
    locale,
    paths: pathsFor(product.slugs, product.slug),
    canonicalPath: `/products/${product.slug}`,
    title: product.name,
    description: toPlainText(product.description) || (locale === 'vi' ? 'Đặc sản Hà Tĩnh' : 'Ha Tinh specialty'),
    image: product.image,
  });
}

export default async function ProductDetailPage({ params }: PageProps) {
  const { locale, slug } = await params;

  const response = await fetchProductDetail(decodeURIComponent(slug), locale);

  if (!response || !response.success || !response.data) {
    notFound();
  }

  const product = response.data;
  const [t, ratings] = await Promise.all([
    getTranslations({ locale, namespace: 'nav' }),
    getRatingMap('product', [product.id]),
  ]);
  const ownPath = `/products/${product.slug}`;
  const productLd = {
    '@context': 'https://schema.org',
    '@type': 'Product',
    name: product.name,
    description: toPlainText(product.description, 300),
    image: [product.image, ...(Array.isArray(product.list_image) ? product.list_image : [])].filter(Boolean).map((src: string) => absoluteImage(src)),
    url: localizedUrl(locale, ownPath),
    brand: product.shop?.name ? { '@type': 'Brand', name: product.shop.name } : undefined,
    offers: {
      '@type': 'Offer',
      price: product.price,
      priceCurrency: 'VND',
      availability: 'https://schema.org/InStock',
      url: localizedUrl(locale, ownPath),
    },
    aggregateRating: aggregateRatingLd(ratings.get(product.id)),
  };

  return (
    <>
      <JsonLd
        data={[
          productLd,
          breadcrumbLd(locale, [
            { name: t('home'), path: '/' },
            { name: t('market'), path: '/market' },
            ...(product.shop?.slug ? [{ name: product.shop.name, path: `/market/${product.shop.slug}` }] : []),
            { name: product.name, path: ownPath },
          ]),
        ]}
      />
      <ProductDetailClient product={product} />
    </>
  );
}
