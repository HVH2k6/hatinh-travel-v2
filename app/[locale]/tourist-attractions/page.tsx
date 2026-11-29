import { Suspense } from 'react';
import { Metadata } from 'next';
import { getLocale, getTranslations } from 'next-intl/server';
import { Search } from 'lucide-react';

import { Link } from '@/i18n/navigation';
import { ATTRACTION_SORTS, AttractionSort, getAttractionFacets, listAttractions } from '@/lib/data/attractions';
import { PageHeader } from '@/components/layout/page-header';
import { Pagination } from '@/components/layout/pagination';
import { EmptyState } from '@/components/layout/empty-state';
import { AttractionCard } from '@/components/cards/attraction-card';
import { AttractionFilters, AttractionSortSelect } from '@/models/attractions/attraction-filters';
import { buildMetadata } from '@/lib/seo';

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: 'attractions_list' });
  return buildMetadata({ locale, paths: '/tourist-attractions', title: t('title'), description: t('subtitle') });
}

type SearchParams = Promise<{ [key: string]: string | string[] | undefined }>;

function single(value: string | string[] | undefined): string | undefined {
  const v = Array.isArray(value) ? value[0] : value;
  return v?.trim() || undefined;
}

export default async function AttractionsPage({ searchParams }: { searchParams: SearchParams }) {
  const locale = await getLocale();
  const t = await getTranslations('attractions_list');
  const raw = await searchParams;

  const sortParam = single(raw.sort);
  const filters = {
    q: single(raw.q)?.slice(0, 100),
    type: single(raw.type),
    category: single(raw.category),
    ward: Number(single(raw.ward)) || undefined,
    price: (['free', 'paid'] as const).find((p) => p === single(raw.price)),
    sort: ATTRACTION_SORTS.includes(sortParam as AttractionSort) ? (sortParam as AttractionSort) : undefined,
    page: Number(single(raw.page)) || 1,
  };

  const [facets, result] = await Promise.all([getAttractionFacets(locale), listAttractions(locale, filters)]);

  // Giữ nguyên các bộ lọc hiện tại khi chuyển trang
  const hrefFor = (page: number) => {
    const params = new URLSearchParams();
    for (const [key, value] of Object.entries(raw)) {
      const v = single(value);
      if (v && key !== 'page') params.set(key, v);
    }
    if (page > 1) params.set('page', String(page));
    const qs = params.toString();
    return qs ? `/tourist-attractions?${qs}` : '/tourist-attractions';
  };

  return (
    <>
      <PageHeader title={t('title')} description={t('subtitle')} crumbs={[{ label: t('title') }]}>
        <form action={`/${locale}/tourist-attractions`} method="get" role="search" className="flex w-full gap-2 sm:w-[380px]">
          {/* Giữ các bộ lọc khác khi tìm theo tên */}
          {(['type', 'category', 'ward', 'price', 'sort'] as const).map((key) => {
            const v = single(raw[key]);
            return v ? <input key={key} type="hidden" name={key} value={v} /> : null;
          })}
          <label htmlFor="list-q" className="sr-only">{t('search_label')}</label>
          <input
            id="list-q"
            name="q"
            type="search"
            defaultValue={filters.q}
            placeholder={t('search_placeholder')}
            className="h-10 min-w-0 flex-1 rounded-md border border-slate-200 bg-white px-3 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-orange-700/30"
          />
          <button
            type="submit"
            aria-label={t('search_label')}
            className="flex size-10 items-center justify-center rounded-md bg-orange-700 text-white hover:bg-orange-800"
          >
            <Search className="size-4" aria-hidden="true" />
          </button>
        </form>
      </PageHeader>

      <div className="mx-auto flex max-w-[1200px] flex-wrap items-start gap-6 px-4 py-8 pb-20 sm:px-6">
        <div className="w-full lg:w-64 lg:shrink-0">
          {/* useSearchParams cần nằm trong Suspense */}
          <Suspense>
            <AttractionFilters types={facets.types} categories={facets.categories} wards={facets.wards} />
          </Suspense>
        </div>

        <div className="flex min-w-0 flex-1 flex-col gap-5">
          <div className="flex flex-wrap items-center gap-3">
            <p className="text-sm text-slate-600">{t('count', { count: result.total })}</p>
            <div className="ml-auto">
              <Suspense>
                <AttractionSortSelect />
              </Suspense>
            </div>
          </div>

          {result.items.length === 0 ? (
            <EmptyState
              title={t('empty')}
              description={t('empty_hint')}
              action={
                <Link href="/tourist-attractions" className="text-sm font-semibold text-orange-700 hover:text-orange-800">
                  {t('clear')}
                </Link>
              }
            />
          ) : (
            <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 xl:grid-cols-3">
              {result.items.map((item) => (
                <AttractionCard key={item.id} item={item} />
              ))}
            </div>
          )}

          <Pagination page={result.page} totalPages={result.totalPages} hrefFor={hrefFor} />
        </div>
      </div>
    </>
  );
}
