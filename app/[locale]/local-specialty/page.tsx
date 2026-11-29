import React from 'react';
import { Metadata } from 'next';
import { getTranslations } from 'next-intl/server';
import LocalSpecialtiesClientData from '@/models/local-specialty/local-specialties-client-data';
import { PageHeader } from '@/components/layout/page-header';
import { buildMetadata } from '@/lib/seo';

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: 'nav' });
  const tp = await getTranslations({ locale, namespace: 'pages' });
  return buildMetadata({ locale, paths: '/local-specialty', title: t('specialties'), description: tp('specialties_desc') });
}

export default async function LocalSpecialtiesPage() {
  const t = await getTranslations('nav');
  const tp = await getTranslations('pages');

  return (
    <>
      <PageHeader title={t('specialties')} description={tp('specialties_desc')} crumbs={[{ label: t('specialties') }]} />
      <div className="mx-auto max-w-[1200px] px-4 py-8 pb-20 sm:px-6">
        <LocalSpecialtiesClientData />
      </div>
    </>
  );
}
