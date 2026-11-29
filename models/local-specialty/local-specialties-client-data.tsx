"use client";

import React, { useState, useEffect } from 'react';
import { LocalSpecialtyCard } from '@/components/cards/local-specicalty-card';
import { useLocale, useTranslations } from 'next-intl';
import { Skeleton } from '@/components/ui/skeleton';
import { EmptyState } from '@/components/layout/empty-state';

export default function LocalSpecialtiesClientData() {
  const locale = useLocale();
  const t = useTranslations('common');
  const [data, setData] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);

  useEffect(() => {
    const fetchData = async () => {
      try {
        setLoading(true);
        const res = await fetch(`/api/client/local-specialties?page=${page}&limit=20&lang=${locale}`);
        const result = await res.json();

        if (result.success) {
          const formattedData = result.data.map((item: any) => {
            const translation = item.translations?.[0];
            const catTrans = item.category?.translations?.[0];
            const unitTrans = item.unit?.translations?.[0];
            const addrTrans = item.address?.translations?.[0];

            return {
              id: item.id,
              image: item.image,
              name: translation?.name || '',
              slug: translation?.slug || '',
              description: translation?.description || '',
              ingredients: translation?.ingredients || null,
              price: item.price ? Number(item.price) : 0,
              views: item.views || 0,
              category: catTrans ? { id: item.category_id!, name: catTrans.name } : null,
              unit: unitTrans?.name || null,
              address: {
                ward: item.address?.ward?.name || null,
                district: item.address?.ward?.district_name || null,
                address_detail: addrTrans?.detail || '',
                map_url: item.address?.map_url || null,
              },
              is_featured: item.is_featured || false,
              view_count: item.views || 0,
              created_at: item.created_at,
              rating: item.rating ?? undefined,
            };
          });
          
          setData(formattedData);
          setTotalPages(result.pagination.last_page);
        }
      } catch (error) {
        console.error('Error fetching local specialties:', error);
      } finally {
        setLoading(false);
      }
    };

    fetchData();
  }, [page, locale]);

  if (loading) {
    return (
      <div aria-busy="true" className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
        {Array.from({ length: 8 }, (_, i) => (
          <Skeleton key={i} className="aspect-4/3 w-full rounded-xl" />
        ))}
      </div>
    );
  }

  if (data.length === 0) {
    return <EmptyState title={t('empty')} />;
  }

  return (
    <div className="flex flex-col gap-6">
      <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
        {data.map((item) => (
          <LocalSpecialtyCard key={item.id} item={item} />
        ))}
      </div>

      {totalPages > 1 && (
        <nav aria-label={t('pagination')} className="flex items-center justify-center gap-2 pt-4">
          <button
            type="button"
            onClick={() => setPage(p => Math.max(1, p - 1))}
            disabled={page === 1}
            className="h-10 rounded-md border border-slate-200 bg-white px-4 text-sm font-medium text-slate-700 transition-colors hover:bg-slate-50 disabled:opacity-50"
          >
            {t('previous')}
          </button>
          <span className="px-3 text-sm text-slate-600">{t('page_of', { page, total: totalPages })}</span>
          <button
            type="button"
            onClick={() => setPage(p => Math.min(totalPages, p + 1))}
            disabled={page === totalPages}
            className="h-10 rounded-md border border-slate-200 bg-white px-4 text-sm font-medium text-slate-700 transition-colors hover:bg-slate-50 disabled:opacity-50"
          >
            {t('next')}
          </button>
        </nav>
      )}
    </div>
  );
}
