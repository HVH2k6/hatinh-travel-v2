import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { getTranslations } from 'next-intl/server';
import { getSharedItinerary } from '@/lib/data/itineraries';
import ItineraryShareClient from '@/components/itinerary/ItineraryShareClient';

interface Props {
  params: Promise<{ locale: string; token: string }>;
}

export async function generateMetadata(props: Props): Promise<Metadata> {
  const { locale, token } = await props.params;
  const [t, itinerary] = await Promise.all([getTranslations({ locale, namespace: 'planner' }), getSharedItinerary(token, locale)]);
  if (!itinerary) return { title: t('share_not_found'), robots: { index: false } };

  const description = itinerary.description || t('share_meta_desc', { days: itinerary.total_days, count: itinerary.items.length });
  const image = itinerary.items.find((i) => i.image)?.image;
  return {
    title: itinerary.title,
    description,
    // Link chia sẻ riêng → không lập chỉ mục
    robots: { index: false },
    openGraph: { title: itinerary.title, description, images: image ? [image] : undefined },
  };
}

export default async function SharedItineraryPage(props: Props) {
  const { locale, token } = await props.params;
  const itinerary = await getSharedItinerary(token, locale);
  if (!itinerary) notFound();
  return <ItineraryShareClient itinerary={itinerary} />;
}
