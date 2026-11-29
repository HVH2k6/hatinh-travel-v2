import React from 'react';
import { getTranslations } from 'next-intl/server';
import { AttractionCard } from '@/components/cards/attraction-card';
import { EmptyState } from '@/components/layout/empty-state';
import { getPopularAttractions } from '@/lib/data/attractions';

interface AttractionDataProps {
  locale: string;
  take?: number;
}

export default async function AttractionData({ locale, take = 8 }: AttractionDataProps) {
  const t = await getTranslations('common');

  try {
    const attractions = await getPopularAttractions(locale, take);

    if (attractions.length === 0) {
      return <EmptyState title={t('empty')} />;
    }

    return (
      <div className='grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4'>
        {attractions.map((item) => (
          <AttractionCard key={item.id} item={item} />
        ))}
      </div>
    );
  } catch (error) {
    console.error('Lỗi lấy dữ liệu điểm du lịch:', error);
    return (
      <p role='alert' className='rounded-xl border border-red-100 bg-red-50 p-4 text-sm text-red-700'>
        {t('load_error')}
      </p>
    );
  }
}
