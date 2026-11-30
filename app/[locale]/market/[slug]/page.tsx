// app/[locale]/shops/[slug]/page.tsx

import React from 'react';
import { getLocale } from 'next-intl/server';
import { notFound } from 'next/navigation';
import { IGetShopDetailResponse } from '@/interface/IShop';
import { IGetShopProductsResponse } from '@/interface/IProduct';
import ShopDetailClient from '@/models/market/shop-detail';
import { Metadata } from 'next';
import { cache } from 'react';
import { getTranslations } from 'next-intl/server';
import { JsonLd } from '@/components/seo/json-ld';
import { aggregateRatingLd, absoluteImage, breadcrumbLd, buildMetadata, localizedUrl, toPlainText } from '@/lib/seo';
import { decodeSlug } from '@/lib/decode-slug';

export async function generateMetadata({ params }: { params: Promise<{ locale: string; slug: string }> }): Promise<Metadata> {
  const { locale, slug } = await params;
  const shopRes = await fetchShopDetail(decodeSlug(slug), locale);
  if (!shopRes?.success || !shopRes.data) return { title: 'Not found', robots: { index: false } };

  const shop = shopRes.data;
  return buildMetadata({
    locale,
    paths: pathsFor(shop.slugs, shop.slug),
    canonicalPath: `/market/${shop.slug}`,
    title: shop.name,
    description: toPlainText(shop.description) || (locale === 'vi' ? 'Khám phá cửa hàng đặc sản tại Hà Tĩnh' : 'Discover specialty shops in Ha Tinh'),
    image: shop.logo_url || shop.cover_image_url,
  });
}

const pathsFor = (slugs: Record<string, string> | undefined, own: string) =>
  slugs && Object.keys(slugs).length
    ? Object.fromEntries(Object.entries(slugs).map(([code, s]) => [code, `/market/${s}`]))
    : `/market/${own}`;

import prisma from '@/lib/prisma';

const fetchShopDetail = cache(async function (slug: string, locale: string): Promise<any | null> {
  const encodedSlug = encodeURIComponent(slug);
  const shop = await prisma.shop.findFirst({
    where: {
      translations: { some: { OR: [{ slug }, { slug: encodedSlug }] } },
      status: 'active'
    },
    include: {
      translations: true,
      address: {
        include: { translations: true, ward: true }
      }
    }
  });

  if (!shop) return null;

  prisma.shop.update({
    where: { id: shop.id },
    data: { views: { increment: 1 } }
  }).catch(console.error);

  const trans = shop.translations.find((t: any) => t.language_code === locale) || shop.translations[0];
  const addrTrans = shop.address?.translations.find((t: any) => t.language_code === locale) || shop.address?.translations[0];

  const reviewStats = await prisma.review.aggregate({
    where: {
      reviewable_type: { in: ['Shop', 'App\\Models\\Shop'] },
      reviewable_id: shop.id,
      is_approved: true
    },
    _avg: { rating: true },
    _count: { rating: true }
  });

  return {
    success: true,
    data: {
      id: shop.id,
      slug: trans?.slug || '',
      slugs: Object.fromEntries(shop.translations.map((t: any) => [t.language_code, t.slug])),
      name: trans?.name || 'N/A',
      description: trans?.description || '',
      phone_number: shop.phone_number || '',
      contact_email: shop.contact_email || '',
      zalo_link: shop.zalo_link || null,
      delivery_policy: shop.delivery_policy || null,
      return_policy: shop.return_policy || null,
      logo_url: shop.logo_url,
      cover_image_url: shop.cover_image_url,
      rating: reviewStats._avg.rating || 0,
      total_reviews: reviewStats._count.rating || 0,
      views: shop.views || 0,
      location: {
        address_detail: addrTrans?.detail || '',
        ward_name: shop.address?.ward?.name || '',
        map_url: shop.address?.map_url || null,
      },
      created_at: shop.created_at,
    }
  };
});

async function fetchShopProducts(shopId: string, locale: string): Promise<any | null> {
  const limit = 8;
  const products = await prisma.product.findMany({
    where: { shop_id: shopId, status: 'active' },
    orderBy: { created_at: 'desc' },
    take: limit,
    include: {
      translations: true,
      unit: { include: { translations: true } }
    }
  });
  
  const total = await prisma.product.count({
    where: { shop_id: shopId, status: 'active' }
  });

  const formattedData = products.map((item: any) => {
    const trans = item.translations?.find((t: any) => t.language_code === locale) || item.translations?.[0];
    const unitTrans = item.unit?.translations?.find((t: any) => t.language_code === locale) || item.unit?.translations?.[0];

    return {
      id: item.id,
      slug: trans?.slug || '',
      name: trans?.name || 'N/A',
      description: trans?.description || '',
      price: Number(item.price),
      image: item.image,
      list_image: typeof item.list_image === 'string' ? JSON.parse(item.list_image) : (item.list_image || []),
      is_featured: item.is_featured,
      unit: unitTrans?.name || '',
    };
  });

  return {
    success: true,
    data: {
      data: formattedData,
      total,
      current_page: 1,
      last_page: Math.ceil(total / limit)
    }
  };
}

export default async function ShopDetailPage({ params }: { params: Promise<{ locale: string; slug: string }> }) {
  const { locale, slug } = await params;

  const shopRes = await fetchShopDetail(decodeSlug(slug), locale);
  if (!shopRes || !shopRes.success || !shopRes.data) return notFound();

  const [productsRes, t] = await Promise.all([
    fetchShopProducts(shopRes.data.id, locale),
    getTranslations({ locale, namespace: 'nav' }),
  ]);

  const shop = shopRes.data;
  const ownPath = `/market/${shop.slug}`;
  const shopLd = {
    '@context': 'https://schema.org',
    '@type': 'LocalBusiness',
    name: shop.name,
    description: toPlainText(shop.description, 300),
    image: absoluteImage(shop.logo_url || shop.cover_image_url),
    url: localizedUrl(locale, ownPath),
    telephone: shop.phone_number,
    email: shop.contact_email,
    address: {
      '@type': 'PostalAddress',
      streetAddress: shop.location?.address_detail,
      addressLocality: shop.location?.ward_name,
      addressRegion: 'Hà Tĩnh',
      addressCountry: 'VN',
    },
    aggregateRating: aggregateRatingLd({ avg: Math.round(Number(shop.rating) * 10) / 10, count: shop.total_reviews }),
  };

  return (
    <>
      <JsonLd
        data={[
          shopLd,
          breadcrumbLd(locale, [
            { name: t('home'), path: '/' },
            { name: t('market'), path: '/market' },
            { name: shop.name, path: ownPath },
          ]),
        ]}
      />
      <ShopDetailClient
        shop={shop}
        // Truyền cục response sản phẩm xuống Client Component
        productsResponse={productsRes || { success: false, message: '', data: { data: [] } } as any}
      />
    </>
  );
}
