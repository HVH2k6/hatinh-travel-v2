import { NextResponse } from 'next/server';
import prisma from '@/lib/prisma';
import { matchesUnaccent, removeAccents } from '@/lib/unaccent';

export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const lang = searchParams.get('lang') || request.headers.get('Accept-Language') || 'vi';
    const q = (searchParams.get('q') || '').trim();
    const typesParam = searchParams.get('types') || '';
    const sort = searchParams.get('sort') || 'latest';
    const page = parseInt(searchParams.get('page') || '1', 10);
    const limit = parseInt(searchParams.get('limit') || '12', 10);

    const validTypes = ['attraction', 'specialty', 'art', 'event', 'shop', 'product'];
    let selectedTypes = typesParam
      .split(',')
      .map((t) => t.trim())
      .filter((t) => validTypes.includes(t));

    // Mặc định tìm kiếm tất cả các loại nếu không chỉ định hoặc chọn "all"
    if (selectedTypes.length === 0 || typesParam.includes('all')) {
      selectedTypes = validTypes;
    }

    const promises: Promise<any[]>[] = [];

    // 1. Điểm du lịch (Tourist_Attraction)
    if (selectedTypes.includes('attraction')) {
      promises.push(
        prisma.tourist_Attraction
          .findMany({
            where: { is_active: true },
            include: { translations: true },
          })
          .then((items: any[]) =>
            items.map((item) => {
              const trans =
                item.translations.find((t: any) => t.language_code === lang) ||
                item.translations.find((t: any) => t.language_code === 'vi') ||
                item.translations[0];
              return {
                id: item.id,
                name: trans?.name || '',
                slug: trans?.slug || '',
                description: trans?.description || '',
                image: item.image || '',
                category_id: item.category_id || '',
                views: item.view_count || 0,
                created_at: item.created_at,
                type: 'attraction',
                link: `/tourist-attractions/${trans?.slug || item.id}`,
              };
            })
          )
      );
    } else {
      promises.push(Promise.resolve([]));
    }

    // 2. Đặc sản địa phương (Local_Specialty)
    if (selectedTypes.includes('specialty')) {
      promises.push(
        prisma.local_Specialty
          .findMany({
            where: { status: 'active' },
            include: { translations: true },
          })
          .then((items: any[]) =>
            items.map((item) => {
              const trans =
                item.translations.find((t: any) => t.language_code === lang) ||
                item.translations.find((t: any) => t.language_code === 'vi') ||
                item.translations[0];
              return {
                id: item.id,
                name: trans?.name || '',
                slug: trans?.slug || '',
                description: trans?.description || '',
                image: item.image || '',
                category_id: item.category_id || '',
                views: item.views || 0,
                created_at: item.created_at,
                type: 'specialty',
                link: `/local-specialty/${trans?.slug || item.id}`,
              };
            })
          )
      );
    } else {
      promises.push(Promise.resolve([]));
    }

    // 3. Văn hóa nghệ thuật (Cultural_Art)
    if (selectedTypes.includes('art')) {
      promises.push(
        prisma.cultural_Art
          .findMany({
            where: { is_active: true },
            include: { translations: true },
          })
          .then((items: any[]) =>
            items.map((item) => {
              const trans =
                item.translations.find((t: any) => t.language_code === lang) ||
                item.translations.find((t: any) => t.language_code === 'vi') ||
                item.translations[0];
              return {
                id: item.id,
                name: trans?.name || '',
                slug: trans?.slug || '',
                description: trans?.description || '',
                image: item.image || '',
                category_id: item.category_id || '',
                views: item.views || 0,
                created_at: item.created_at,
                type: 'art',
                link: `/cultural-arts/${trans?.slug || item.id}`,
              };
            })
          )
      );
    } else {
      promises.push(Promise.resolve([]));
    }

    // 4. Lễ hội truyền thống (Event)
    if (selectedTypes.includes('event')) {
      promises.push(
        prisma.event
          .findMany({
            where: { is_active: true },
            include: { translations: true },
          })
          .then((items: any[]) =>
            items.map((item) => {
              const trans =
                item.translations.find((t: any) => t.language_code === lang) ||
                item.translations.find((t: any) => t.language_code === 'vi') ||
                item.translations[0];
              return {
                id: item.id,
                name: trans?.name || '',
                slug: item.slug || '',
                description: trans?.description || trans?.location_name || '',
                image: item.image_url || '',
                category_id: 'event',
                views: 0,
                created_at: item.created_at,
                type: 'event',
                link: `/events`,
              };
            })
          )
      );
    } else {
      promises.push(Promise.resolve([]));
    }

    // 5. Cửa hàng / Gian hàng (Shop)
    if (selectedTypes.includes('shop')) {
      promises.push(
        prisma.shop
          .findMany({
            where: { status: 'active' },
            include: { translations: true },
          })
          .then((items: any[]) =>
            items.map((item) => {
              const trans =
                item.translations.find((t: any) => t.language_code === lang) ||
                item.translations.find((t: any) => t.language_code === 'vi') ||
                item.translations[0];
              return {
                id: item.id,
                name: trans?.name || '',
                slug: trans?.slug || '',
                description: trans?.description || '',
                image: item.logo_url || item.cover_image_url || '',
                category_id: 'shop',
                views: 0,
                created_at: item.created_at,
                type: 'shop',
                link: `/market/${trans?.slug || item.id}`,
              };
            })
          )
      );
    } else {
      promises.push(Promise.resolve([]));
    }

    // 6. Sản phẩm OCOP / Đặc sản đóng gói (Product)
    if (selectedTypes.includes('product')) {
      promises.push(
        prisma.product
          .findMany({
            where: { status: 'active' },
            include: { translations: true },
          })
          .then((items: any[]) =>
            items.map((item) => {
              const trans =
                item.translations.find((t: any) => t.language_code === lang) ||
                item.translations.find((t: any) => t.language_code === 'vi') ||
                item.translations[0];
              return {
                id: item.id,
                name: trans?.name || '',
                slug: trans?.slug || '',
                description: trans?.description || '',
                image: item.image || '',
                category_id: 'product',
                views: item.views || 0,
                created_at: item.created_at,
                type: 'product',
                link: `/products/${trans?.slug || item.id}`,
              };
            })
          )
      );
    } else {
      promises.push(Promise.resolve([]));
    }

    const [attractions, specialties, arts, events, shops, products] = await Promise.all(promises);

    let allResults = [...attractions, ...specialties, ...arts, ...events, ...shops, ...products];

    // Lọc bỏ các mục không có tên hoặc slug
    allResults = allResults.filter((item) => item.name && item.name.trim().length > 0);

    // Tìm kiếm không dấu & xếp hạng liên quan (Ranking)
    if (q) {
      const cleanQ = removeAccents(q);

      allResults = allResults
        .filter((item) => matchesUnaccent(item.name, q) || matchesUnaccent(item.description, q))
        .map((item) => {
          const cleanName = removeAccents(item.name);
          let score = 0;
          if (cleanName === cleanQ) {
            score = 100; // Khớp chính xác hoàn toàn
          } else if (cleanName.startsWith(cleanQ)) {
            score = 80; // Bắt đầu bằng từ khoá
          } else if (cleanName.includes(cleanQ)) {
            score = 50; // Tên chứa từ khoá
          } else {
            score = 20; // Mô tả chứa từ khoá
          }
          return { ...item, _score: score };
        });

      // Sắp xếp theo độ liên quan trước
      allResults.sort((a: any, b: any) => {
        if (b._score !== a._score) return b._score - a._score;
        return (b.views || 0) - (a.views || 0);
      });
    } else {
      // Sắp xếp theo lựa chọn khi không có từ khoá
      if (sort === 'latest') {
        allResults.sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime());
      } else if (sort === 'popular' || sort === 'views_desc') {
        allResults.sort((a, b) => (b.views || 0) - (a.views || 0));
      }
    }

    const total = allResults.length;
    const lastPage = Math.ceil(total / limit) || 1;
    const skip = (page - 1) * limit;
    const paginatedResults = allResults.slice(skip, skip + limit);

    return NextResponse.json({
      success: true,
      data: paginatedResults,
      current_page: page,
      last_page: lastPage,
      total: total,
    });
  } catch (error) {
    console.error('Search API error:', error);
    return NextResponse.json({ success: false, message: 'Lỗi server khi tìm kiếm' }, { status: 500 });
  }
}
