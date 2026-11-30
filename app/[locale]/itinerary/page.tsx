import React from 'react';
import type { Metadata } from 'next';
import { getTranslations } from 'next-intl/server';
import ItineraryListClient from '@/components/itinerary/ItineraryListClient';
import { buildMetadata } from '@/lib/seo';

interface Props {
  params: Promise<{ locale: string }>;
}

export async function generateMetadata(props: Props): Promise<Metadata> {
  const { locale } = await props.params;
  const t = await getTranslations({ locale, namespace: 'itinerary' });
  return buildMetadata({ locale, paths: '/itinerary', title: t('title'), description: t('description') });
}

export default async function ItineraryPage() {
  return <ItineraryListClient />;
}
