import { notFound } from 'next/navigation';
import prisma from '@/lib/prisma';
import ExhibitShowcase, { ExhibitSpaceData } from '@/components/exhibits/ExhibitShowcase';
import type { Metadata } from 'next';
import { readItemAudios } from '@/lib/exhibit-audio';

interface Props {
  params: Promise<{
    locale: string;
    slug: string;
  }>;
}

export async function generateMetadata(props: Props): Promise<Metadata> {
  const { locale, slug } = await props.params;
  const decodedSlug = decodeURIComponent(slug);
  const encodedSlug = encodeURIComponent(decodedSlug);
  const space = await prisma.exhibit_Space.findFirst({
    where: {
      OR: [
        { slug: decodedSlug },
        { slug: encodedSlug },
        { translations: { some: { OR: [{ slug: decodedSlug }, { slug: encodedSlug }] } } },
      ],
    },
    include: {
      translations: { where: { language_code: locale } },
      attraction: {
        include: { translations: { where: { language_code: locale } } },
      },
    },
  });

  if (!space) return { title: 'Không gian trưng bày | Hà Tĩnh Travel' };

  const name = space.translations[0]?.name || 'Không gian trưng bày';
  const desc = space.translations[0]?.description || 'Khám phá các hiện vật lịch sử quý giá qua tủ kính bảo tàng số.';

  return {
    title: `${name} - ${space.attraction.translations[0]?.name || 'Hà Tĩnh'}`,
    description: desc,
    openGraph: {
      images: space.cover_image ? [space.cover_image] : [],
    },
  };
}

export default async function ExhibitPage(props: Props) {
  const { locale, slug } = await props.params;
  const decodedSlug = decodeURIComponent(slug);
  const encodedSlug = encodeURIComponent(decodedSlug);

  const space = await prisma.exhibit_Space.findFirst({
    where: {
      OR: [
        { slug: decodedSlug },
        { slug: encodedSlug },
        { translations: { some: { OR: [{ slug: decodedSlug }, { slug: encodedSlug }] } } },
      ],
    },
    include: {
      translations: { where: { language_code: { in: [locale, 'vi'] } } },
      attraction: {
        include: { translations: { where: { language_code: { in: [locale, 'vi'] } } } },
      },
      zones: {
        orderBy: { position: 'asc' },
        include: { translations: { where: { language_code: { in: [locale, 'vi'] } } } },
      },
      items: {
        where: { is_active: true },
        orderBy: { position: 'asc' },
        include: { translations: { where: { language_code: { in: [locale, 'vi'] } } } },
      },
    },
  });

  if (!space || !space.is_active) {
    notFound();
  }

  const spaceTrans = space.translations.find((t) => t.language_code === locale) || space.translations[0] || {};
  const attractionTrans = space.attraction.translations.find((t) => t.language_code === locale) || space.attraction.translations[0] || {};

  const formattedData: ExhibitSpaceData = {
    id: space.id,
    slug: space.slug,
    cover_image: space.cover_image,
    name: spaceTrans.name || 'Không gian trưng bày',
    description: spaceTrans.description || '',
    attraction: {
      id: space.attraction.id,
      name: attractionTrans.name || '',
    },
    zones: space.zones.map((z) => {
      const zTrans = z.translations.find((t) => t.language_code === locale) || z.translations[0] || {};
      return {
        id: z.id,
        position: z.position,
        name: zTrans.name || 'Gian trưng bày',
        description: zTrans.description || '',
      };
    }),
    items: space.items.map((item) => {
      const itemTrans = item.translations.find((t) => t.language_code === locale) || item.translations[0] || {};
      return {
        id: item.id,
        code: item.code,
        zone_id: item.zone_id,
        name: itemTrans.name || 'Hiện vật chưa đặt tên',
        summary: itemTrans.summary || '',
        content_text: itemTrans.content_text || '',
        image_url: item.image_url,
        gallery_urls: item.gallery_urls,
        period: item.period,
        material: item.material,
        audio_url: item.audio_url,
        voice_code: item.voice_code,
        voice_name: item.voice_name,
        audio_duration: item.audio_duration,
        audios: readItemAudios(item),
        position: item.position,
      };
    }),
  };

  return <ExhibitShowcase space={formattedData} />;
}
