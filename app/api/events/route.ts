import { NextResponse } from 'next/server';
import prisma from '@/lib/prisma';
import { getSolarDateFromLunar } from '@/lib/lunar';

export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const month = searchParams.get('month'); // Tháng (1-12)
    const isLunar = searchParams.get('is_lunar') === 'true'; // Lọc theo tháng âm hay dương
    const lang = searchParams.get('lang') || 'vi';

    const events = await prisma.event.findMany({
      where: {
        is_active: true,
      },
      include: {
        translations: {
          where: { language_code: lang },
        },
        attraction: {
          include: {
            translations: {
              where: { language_code: lang },
            },
          },
        },
      },
      orderBy: [
        { lunar_month: 'asc' },
        { lunar_day: 'asc' },
        { solar_date: 'asc' },
      ],
    });

    const currentYear = new Date().getFullYear();

    // Map dữ liệu và tính ngày dương lịch cho năm nay nếu lễ hội theo âm lịch
    const formattedEvents = events.map((ev) => {
      const trans = ev.translations[0] || {};
      const attractionTrans = ev.attraction?.translations[0];

      let computedSolarDate: Date | null = ev.solar_date;
      if (ev.lunar_day && ev.lunar_month) {
        try {
          computedSolarDate = getSolarDateFromLunar(ev.lunar_day, ev.lunar_month, currentYear);
        } catch {
          computedSolarDate = ev.solar_date;
        }
      }

      return {
        id: ev.id,
        slug: trans.slug || ev.slug,
        image_url: ev.image_url || ev.attraction?.image,
        solar_date: computedSolarDate,
        original_solar_date: ev.solar_date,
        lunar_day: ev.lunar_day,
        lunar_month: ev.lunar_month,
        is_annual: ev.is_annual,
        best_months: ev.best_months,
        name: trans.name || 'Lễ hội chưa đặt tên',
        description: trans.description || '',
        content: trans.content || '',
        location_name: trans.location_name || attractionTrans?.name || 'Hà Tĩnh',
        attraction: ev.attraction
          ? {
              id: ev.attraction.id,
              name: attractionTrans?.name || '',
            }
          : null,
      };
    });

    // Lọc theo tháng nếu có query param
    let result = formattedEvents;
    if (month) {
      const m = parseInt(month, 10);
      if (isLunar) {
        result = formattedEvents.filter((ev) => ev.lunar_month === m);
      } else {
        result = formattedEvents.filter((ev) => {
          if (!ev.solar_date) return false;
          const evMonth = new Date(ev.solar_date).getMonth() + 1;
          return evMonth === m;
        });
      }
    }

    return NextResponse.json({
      success: true,
      data: result,
      total: result.length,
      currentYear,
    });
  } catch (error: any) {
    console.error('GET Events Error:', error);
    return NextResponse.json(
      { success: false, message: 'Lỗi khi tải danh sách lễ hội.' },
      { status: 500 }
    );
  }
}
