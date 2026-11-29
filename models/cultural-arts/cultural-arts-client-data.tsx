"use client";

import React, { useState, useEffect } from 'react';
import { CulturalArtCard } from '@/components/cards/cultural-art-card';
import { CulturalArt } from '@/interface/ICulturalArt';
import { useLocale, useTranslations } from 'next-intl';
import { Skeleton } from '@/components/ui/skeleton';
import { EmptyState } from '@/components/layout/empty-state';

export default function CulturalArtsClientData() {
  const locale = useLocale();
  const t = useTranslations('common');
  const [data, setData] = useState<CulturalArt[]>([]);
  const [loading, setLoading] = useState(true);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);

  useEffect(() => {
    const fetchData = async () => {
      try {
        setLoading(true);
        const res = await fetch(`/api/client/cultural-arts?page=${page}&limit=20&lang=${locale}`);
        const result = await res.json();

        if (result.success) {
          const formattedData: CulturalArt[] = result.data.map((art: any) => {
            const translation = art.translations[0];
            const catTrans = art.category?.translations?.[0];
            const addrTrans = art.address?.translations?.[0];

            return {
              id: art.id,
              image: art.image,
              list_image: art.list_image,
              link_video: art.link_video,
              name: translation?.name || '',
              slug: translation?.slug || '',
              description: translation?.description || '',
              is_featured: art.is_featured || false,
              views: art.views || 0,
              position: art.position || 0,
              category: catTrans ? { id: art.category_id!, name: catTrans.name } : null,
              address: {
                ward: art.address?.ward?.name || null,
                address_detail: addrTrans?.detail || '',
                map_url: art.address?.map_url || null,
              },
              created_at: art.created_at,
              rating: art.rating ?? undefined,
            };
          });
          
          setData(formattedData);
          setTotalPages(result.pagination.last_page);
        }
      } catch (error) {
        console.error('Error fetching cultural arts:', error);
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
        {data.map((art) => (
          <CulturalArtCard key={art.id} item={art} />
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
