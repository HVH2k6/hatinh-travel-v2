import React from 'react';
import { getTranslations } from 'next-intl/server';
import { CulturalArtCard } from '@/components/cards/cultural-art-card';
import { EmptyState } from '@/components/layout/empty-state';
import { CulturalArt } from '@/interface/ICulturalArt';

import prisma from '@/lib/prisma';
import { getRatingMap } from '@/lib/reviews';

interface CulturalArtDataProps {
  locale: string;
  take?: number;
}

export default async function CulturalArtData({ locale, take = 8 }: CulturalArtDataProps) {
  const t = await getTranslations('common');

  try {
    const dbArts = await prisma.cultural_Art.findMany({
      where: { is_active: true },
      take,
      orderBy: { views: 'desc' },
      include: {
        translations: true,
        category: {
          include: { translations: true }
        },
        address: {
          include: {
            ward: true,
            translations: true
          }
        }
      }
    });

    const ratings = await getRatingMap('cultural-art', dbArts.map((a) => a.id));
    const data: CulturalArt[] = dbArts.map(art => {
      const translation = art.translations.find(t => t.language_code === locale) || art.translations.find(t => t.language_code === 'vi') || art.translations[0];
      const catTrans = art.category?.translations.find(t => t.language_code === locale) || art.category?.translations.find(t => t.language_code === 'vi');
      const addrTrans = art.address?.translations.find(t => t.language_code === locale) || art.address?.translations.find(t => t.language_code === 'vi');

      return {
        id: art.id,
        image: art.image,
        list_image: art.list_image as string[] | null,
        link_video: art.link_video || null,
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
        created_at: art.created_at ? art.created_at.toISOString() : null,
        rating: ratings.get(art.id),
      };
    });

    if (data.length === 0) {
      return <EmptyState title={t('empty')} />;
    }

    return (
      <div className='grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4'>
        {data.map((item: CulturalArt) => (
          <CulturalArtCard key={item.id} item={item} />
        ))}
      </div>
    );
  } catch (error) {
    console.error('Lỗi lấy dữ liệu văn hóa nghệ thuật:', error);
    return (
      <p role='alert' className='rounded-xl border border-red-100 bg-red-50 p-4 text-sm text-red-700'>
        {t('load_error')}
      </p>
    );
  }
}
