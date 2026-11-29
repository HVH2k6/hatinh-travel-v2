import { NextResponse } from 'next/server';
import prisma from '@/lib/prisma';
import { matchesUnaccent, removeAccents } from '@/lib/unaccent';

export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const q = (searchParams.get('q') || '').trim();
    const lang = searchParams.get('lang') || 'vi';

    if (!q || q.length < 2) {
      return NextResponse.json({ success: true, data: [] });
    }

    const [attractions, specialties, events] = await Promise.all([
      prisma.tourist_Attraction.findMany({
        where: { is_active: true },
        take: 30,
        include: {
          translations: {
            where: { language_code: { in: [lang, 'vi'] } },
          },
        },
      }),
      prisma.local_Specialty.findMany({
        where: { status: 'active' },
        take: 30,
        include: {
          translations: {
            where: { language_code: { in: [lang, 'vi'] } },
          },
        },
      }),
      prisma.event.findMany({
        where: { is_active: true },
        take: 20,
        include: {
          translations: {
            where: { language_code: { in: [lang, 'vi'] } },
          },
        },
      }),
    ]);

    const items: any[] = [];

    attractions.forEach((a) => {
      const trans = a.translations.find((t) => t.language_code === lang) || a.translations[0];
      if (trans && trans.name) {
        items.push({
          id: a.id,
          name: trans.name,
          slug: trans.slug || a.id,
          type: 'attraction',
          typeName: 'Điểm du lịch',
          image: a.image || '',
          link: `/tourist-attractions/${trans.slug || a.id}`,
        });
      }
    });

    specialties.forEach((s) => {
      const trans = s.translations.find((t) => t.language_code === lang) || s.translations[0];
      if (trans && trans.name) {
        items.push({
          id: s.id,
          name: trans.name,
          slug: trans.slug || s.id,
          type: 'specialty',
          typeName: 'Đặc sản',
          image: s.image || '',
          link: `/local-specialty/${trans.slug || s.id}`,
        });
      }
    });

    events.forEach((e) => {
      const trans = e.translations.find((t) => t.language_code === lang) || e.translations[0];
      if (trans && trans.name) {
        items.push({
          id: e.id,
          name: trans.name,
          slug: e.slug,
          type: 'event',
          typeName: 'Lễ hội',
          image: e.image_url || '',
          link: `/events`,
        });
      }
    });

    const cleanQ = removeAccents(q);

    const filtered = items
      .filter((item) => matchesUnaccent(item.name, q))
      .map((item) => {
        const cleanName = removeAccents(item.name);
        let score = 0;
        if (cleanName === cleanQ) score = 100;
        else if (cleanName.startsWith(cleanQ)) score = 80;
        else score = 50;
        return { ...item, _score: score };
      })
      .sort((a, b) => b._score - a._score)
      .slice(0, 8);

    return NextResponse.json({
      success: true,
      data: filtered,
    });
  } catch (error) {
    console.error('Search suggestions error:', error);
    return NextResponse.json({ success: false, data: [] });
  }
}
