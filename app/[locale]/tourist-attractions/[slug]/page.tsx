import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { getTranslations } from 'next-intl/server';
import { getAttractionBySlug, getNearbyAttractions } from '@/lib/data/attractions';
import { AttractionDetail } from '@/models/attractions/detail/attraction-detail';
import { JsonLd } from '@/components/seo/json-ld';
import { getNearbyServices } from '@/lib/data/services';
import { RelatedServicesSection } from '@/components/services/RelatedServicesSection';
import { CheckInPanel } from '@/components/community/CheckInPanel';
import { QuestionsSection } from '@/components/community/QuestionsSection';
import { VisitorPhotos } from '@/components/community/VisitorPhotos';
import { aggregateRatingLd, absoluteImage, breadcrumbLd, buildMetadata, localizedUrl, toPlainText } from '@/lib/seo';
import { decodeSlug } from '@/lib/decode-slug';

interface PageProps {
  params: Promise<{ locale: string; slug: string }>;
}

const pathMap = (slugs: Record<string, string> | undefined, fallbackSlug: string) =>
  slugs && Object.keys(slugs).length
    ? Object.fromEntries(Object.entries(slugs).map(([code, s]) => [code, `/tourist-attractions/${s}`]))
    : `/tourist-attractions/${fallbackSlug}`;

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const { locale, slug } = await params;
  const attraction = await getAttractionBySlug(decodeSlug(slug), locale);
  if (!attraction) return { title: 'Not found', robots: { index: false } };

  const fallback = locale === 'vi' ? 'Khám phá địa điểm du lịch tại Hà Tĩnh' : 'Discover tourist attractions in Ha Tinh';
  const paths = pathMap(attraction.slugs, attraction.slug);
  return buildMetadata({
    locale,
    paths,
    // Ngôn ngữ chưa có bản dịch: canonical trỏ về chính URL đang xem, không khai báo hreflang cho ngôn ngữ đó
    canonicalPath: `/tourist-attractions/${attraction.slug}`,
    title: attraction.name,
    description: toPlainText(attraction.description) || fallback,
    image: attraction.image,
  });
}

export default async function AttractionDetailPage({ params }: PageProps) {
  const { locale, slug } = await params;
  const item = await getAttractionBySlug(decodeSlug(slug), locale);
  if (!item) notFound();

  const [nearby, t, nearbyServices] = await Promise.all([
    item.location ? getNearbyAttractions(locale, [item.location.lat, item.location.lng], item.id) : Promise.resolve([]),
    getTranslations({ locale, namespace: 'nav' }),
    // Lỗi lấy dịch vụ không được làm hỏng trang địa điểm
    getNearbyServices({ attractionId: item.id, lat: item.location?.lat, lng: item.location?.lng }, locale).catch(() => []),
  ]);

  const ownPath = `/tourist-attractions/${item.slugs?.[locale] ?? item.slug}`;
  const lowPrice = item.min_price > 0 ? item.min_price : item.max_price;

  const attractionLd = {
    '@context': 'https://schema.org',
    '@type': 'TouristAttraction',
    name: item.name,
    description: toPlainText(item.description, 300),
    url: localizedUrl(locale, ownPath),
    image: [item.image, ...(item.sub_image ?? [])].filter(Boolean).map((src) => absoluteImage(src)),
    touristType: item.type ?? undefined,
    telephone: item.phone_number,
    sameAs: item.website ? [item.website] : undefined,
    isAccessibleForFree: item.max_price === 0,
    ...(item.max_price > 0 ? { priceRange: `${lowPrice}–${item.max_price} VND` } : {}),
    address: {
      '@type': 'PostalAddress',
      streetAddress: item.address.address_detail,
      addressLocality: item.address.ward,
      addressRegion: item.address.district ?? 'Hà Tĩnh',
      addressCountry: 'VN',
    },
    geo: item.location ? { '@type': 'GeoCoordinates', latitude: item.location.lat, longitude: item.location.lng } : undefined,
    aggregateRating: aggregateRatingLd(item.rating),
  };

  return (
    <>
      <JsonLd
        data={[
          attractionLd,
          breadcrumbLd(locale, [
            { name: t('home'), path: '/' },
            { name: t('attractions'), path: '/tourist-attractions' },
            { name: item.name, path: ownPath },
          ]),
        ]}
      />
      <AttractionDetail item={item} nearby={nearby} locale={locale} />
      {/* Check-in GPS cần toạ độ địa điểm; không có toạ độ thì du khách quét QR tại điểm */}
      {item.location && (
        <div className="mx-auto max-w-[1200px] px-4 pt-10 sm:px-6">
          <CheckInPanel mode="gps" attractionId={item.id} attractionName={item.name} />
        </div>
      )}
      <VisitorPhotos attractionId={item.id} />
      <RelatedServicesSection locale={locale} services={nearbyServices} variant="nearby" />
      <QuestionsSection targetType="attraction" targetId={item.id} targetName={item.name} />
    </>
  );
}
