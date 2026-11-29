import { NextResponse } from 'next/server';
import prisma from '@/lib/prisma';
import { headers, cookies } from 'next/headers';

export async function GET(
  request: Request,
  props: { params: Promise<{ code: string }> }
) {
  try {
    const { code } = await props.params;

    // Xác định locale từ cookie hoặc header accept-language
    const cookieStore = await cookies();
    let locale = cookieStore.get('NEXT_LOCALE')?.value;

    if (!locale) {
      const headersList = await headers();
      const acceptLanguage = headersList.get('accept-language') || '';
      if (acceptLanguage.includes('en')) locale = 'en';
      else if (acceptLanguage.includes('ja')) locale = 'ja';
      else if (acceptLanguage.includes('ko')) locale = 'ko';
      else if (acceptLanguage.includes('zh')) locale = 'zh';
      else locale = 'vi';
    }

    // 1. Kiểm tra xem code có phải là hiện vật trưng bày (Exhibit_Item) không
    const item = await prisma.exhibit_Item.findUnique({
      where: { code },
      include: {
        space: true,
      },
    });

    if (item && item.space) {
      const targetUrl = new URL(`/${locale}/exhibits/${item.space.slug}?item=${encodeURIComponent(item.code)}`, request.url);
      return NextResponse.redirect(targetUrl, 307);
    }

    // 2. Kiểm tra nếu code là slug của không gian trưng bày
    const space = await prisma.exhibit_Space.findUnique({
      where: { slug: code },
    });

    if (space) {
      const targetUrl = new URL(`/${locale}/exhibits/${space.slug}`, request.url);
      return NextResponse.redirect(targetUrl, 307);
    }

    // Mặc định về trang chủ nếu không tìm thấy
    return NextResponse.redirect(new URL(`/${locale}`, request.url), 307);
  } catch (error: any) {
    console.error('QR Route Error:', error);
    return NextResponse.redirect(new URL('/', request.url), 307);
  }
}
