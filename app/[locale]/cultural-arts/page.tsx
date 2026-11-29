import React from 'react';
import { Metadata } from 'next';
import { getTranslations } from 'next-intl/server';
import CulturalArtsClientData from '@/models/cultural-arts/cultural-arts-client-data';
import { PageHeader } from '@/components/layout/page-header';
import { buildMetadata } from '@/lib/seo';

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: 'nav' });
  const tp = await getTranslations({ locale, namespace: 'pages' });
  return buildMetadata({ locale, paths: '/cultural-arts', title: t('culture'), description: tp('culture_desc') });
}

export default async function CulturalArtsPage() {
  const t = await getTranslations('nav');
  const tp = await getTranslations('pages');

  return (
    <>
      <PageHeader title={t('culture')} description={tp('culture_desc')} crumbs={[{ label: t('culture') }]} />
      <div className="mx-auto max-w-[1200px] px-4 py-8 pb-20 sm:px-6">
        <CulturalArtsClientData />
      </div>
    </>
  );
}
