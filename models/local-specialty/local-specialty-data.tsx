import React from 'react';
import { getTranslations } from 'next-intl/server';
import { LocalSpecialtyCard } from '@/components/cards/local-specicalty-card';
import { EmptyState } from '@/components/layout/empty-state';
import { LocalSpecialty } from '@/interface/ILocalSpecialty';

import prisma from '@/lib/prisma';
import { getRatingMap } from '@/lib/reviews';

interface LocalSpecialtyDataProps {
  locale: string;
  take?: number;
}

export default async function LocalSpecialtyData({ locale, take = 8 }: LocalSpecialtyDataProps) {
  const t = await getTranslations('common');

  try {
    const dbSpecialties = await prisma.local_Specialty.findMany({
      where: { status: 'active' },
      take,
      orderBy: { views: 'desc' },
      include: {
        translations: true,
        category: {
          include: { translations: true }
        },
        unit: {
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

    const ratings = await getRatingMap('local-specialty', dbSpecialties.map((s) => s.id));
    const data: LocalSpecialty[] = dbSpecialties.map(spec => {
      const translation = spec.translations.find(t => t.language_code === locale) || spec.translations.find(t => t.language_code === 'vi') || spec.translations[0];
      const catTrans = spec.category?.translations.find(t => t.language_code === locale) || spec.category?.translations.find(t => t.language_code === 'vi');
      const unitTrans = spec.unit?.translations.find(t => t.language_code === locale) || spec.unit?.translations.find(t => t.language_code === 'vi');
      const addrTrans = spec.address?.translations.find(t => t.language_code === locale) || spec.address?.translations.find(t => t.language_code === 'vi');

      return {
        id: spec.id,
        image: spec.image,
        sub_image: spec.list_image as string[] | null,
        name: translation?.name || '',
        slug: translation?.slug || '',
        description: translation?.description || '',
        ingredients: translation?.ingredients || null,
        category: catTrans ? { id: spec.category_id!, name: catTrans.name } : null,
        unit: unitTrans?.name || null,
        price: spec.price ? Number(spec.price) : 0,
        address: {
          ward: spec.address?.ward?.name || null,
          district: spec.address?.ward?.district_name || null,
          address_detail: addrTrans?.detail || '',
          map_url: spec.address?.map_url || null,
        },
        is_featured: spec.is_featured || false,
        view_count: spec.views || 0,
        rating: ratings.get(spec.id),
      };
    });

    if (data.length === 0) {
      return <EmptyState title={t('empty')} />;
    }

    return (
      <div className='grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4'>
        {data.map((item) => (
          <LocalSpecialtyCard key={item.id} item={item} />
        ))}
      </div>
    );
  } catch (error) {
    console.error('Lỗi lấy dữ liệu đặc sản:', error);
    return (
      <p role='alert' className='rounded-xl border border-red-100 bg-red-50 p-4 text-sm text-red-700'>
        {t('load_error')}
      </p>
    );
  }
}