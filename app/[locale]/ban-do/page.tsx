import type { Metadata } from 'next';
import { getTranslations } from 'next-intl/server';
import { getMapPlaces } from '@/lib/data/map-places';
import { ExploreMap } from '@/models/map/explore-map';
import { buildMetadata } from '@/lib/seo';

interface PageProps {
  params: Promise<{ locale: string }>;
  searchParams: Promise<{ focus?: string }>;
}

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: 'map' });
  return buildMetadata({ locale, paths: '/ban-do', title: t('title'), description: t('description') });
}

export default async function MapPage({ params, searchParams }: PageProps) {
  const { locale } = await params;
  const { focus } = await searchParams;
  const t = await getTranslations('map');
  const places = await getMapPlaces(locale, { culture: t('layer_culture'), specialty: t('layer_specialty'), other: t('layer_other') });

  return <ExploreMap places={places} initialFocus={focus ?? null} />;
}
