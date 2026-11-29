import type { Metadata } from 'next';
import { getTranslations } from 'next-intl/server';
import { getAttractionPickerOptions } from '@/lib/data/attractions';
import ItineraryCreateClient from '@/components/itinerary/ItineraryCreateClient';

interface Props {
  params: Promise<{ locale: string }>;
}

export async function generateMetadata(props: Props): Promise<Metadata> {
  const { locale } = await props.params;
  const t = await getTranslations({ locale, namespace: 'itinerary' });
  return { title: t('create_button'), description: t('description') };
}

export default async function CreateItineraryPage(props: Props) {
  const { locale } = await props.params;
  // Lấy danh sách địa điểm phía server (API /api/attractions chỉ dành cho admin)
  const attractions = await getAttractionPickerOptions(locale);
  return <ItineraryCreateClient attractions={attractions} />;
}
