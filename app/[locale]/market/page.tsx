import { Metadata } from 'next';
import { IGetShopsResponse } from '@/interface/IShop';
import ShopsList from '@/models/market/market-data';
import { getTranslations, getLocale } from 'next-intl/server';
import { PageHeader } from '@/components/layout/page-header';
import { MarketSellerCta } from '@/components/shop/market-seller-cta';
import { EmptyState } from '@/components/layout/empty-state';

import prisma from '@/lib/prisma';
import { buildMetadata } from '@/lib/seo';

async function fetchShops(locale: string): Promise<IGetShopsResponse | null> {
  try {
    const dbShops = await prisma.shop.findMany({
      where: { status: 'active' },
      take: 20,
      include: {
        translations: true,
        address: { include: { ward: true, translations: true } }
      }
    });

    const shopIds = dbShops.map((s: any) => s.id);
    const reviews = await prisma.review.groupBy({
      by: ['reviewable_id'],
      where: {
        reviewable_type: { in: ['Shop', 'App\\Models\\Shop'] },
        reviewable_id: { in: shopIds },
        is_approved: true
      },
      _avg: {
        rating: true
      },
      _count: {
        rating: true
      }
    });

    const reviewMap = new Map(reviews.map((r: any) => [r.reviewable_id, r]));

    const shops = dbShops.map((s: any) => {
      const translation = s.translations.find((t: any) => t.language_code === locale) || s.translations.find((t: any) => t.language_code === 'vi') || s.translations[0];
      const addrTrans = s.address?.translations.find((t: any) => t.language_code === locale) || s.address?.translations.find((t: any) => t.language_code === 'vi');

      return {
        id: s.id,
        slug: translation?.slug || '',
        name: translation?.name || '',
        description: translation?.description || '',
        phone_number: s.phone_number || '',
        contact_email: s.contact_email || '',
        logo_url: s.logo_url || null,
        rating: reviewMap.get(s.id)?._avg?.rating || 0,
        total_reviews: reviewMap.get(s.id)?._count?.rating || 0,
        views: s.views || 0,
        location: {
          address_detail: addrTrans?.detail || '',
          ward_name: s.address?.ward?.name || '',
          map_url: s.address?.map_url || null,
        },
        created_at: s.created_at ? s.created_at.toISOString() : new Date().toISOString()
      };
    });

    return {
      success: true,
      message: 'Success',
      data: {
        current_page: 1,
        data: shops,
        first_page_url: '',
        from: 1,
        last_page: 1,
        last_page_url: '',
        links: [],
        next_page_url: null,
        path: '',
        per_page: 20,
        prev_page_url: null,
        to: shops.length,
        total: shops.length,
      }
    };
  } catch (error) {
    console.error('Lỗi khi tải danh sách cửa hàng:', error);
    return null;
  }
}

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: 'nav' });
  const tp = await getTranslations({ locale, namespace: 'pages' });
  return buildMetadata({ locale, paths: '/market', title: t('market'), description: tp('market_desc') });
}

export default async function MarketPage() {
  const tn = await getTranslations('nav');
  const tp = await getTranslations('pages');
  const tc = await getTranslations('common');
  const locale = await getLocale();

  const response = await fetchShops(locale);

  return (
    <>
      <PageHeader title={tn('market')} description={tp('market_desc')} crumbs={[{ label: tn('market') }]} />
      <div className='mx-auto max-w-[1200px] px-4 py-8 pb-20 sm:px-6'>
        <MarketSellerCta />
        {response && response.success ? (
          <ShopsList response={response} />
        ) : (
          <EmptyState title={tc('load_error')} />
        )}
      </div>
    </>
  );
}
