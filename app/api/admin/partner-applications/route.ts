import { NextResponse } from 'next/server';
import prisma from '@/lib/prisma';
import { checkAdmin } from '@/lib/auth';
import { adminDocumentLinks } from '@/lib/partner-documents';

export async function GET(request: Request) {
  try {
    const isAdmin = await checkAdmin();
    if (!isAdmin) {
      return NextResponse.json({ success: false, message: 'Unauthorized' }, { status: 401 });
    }

    const { searchParams } = new URL(request.url);
    const type = searchParams.get('type'); // 'shop', 'service', 'guide', 'all'
    const status = searchParams.get('status'); // 'pending', 'approved', 'rejected', 'all'
    const page = parseInt(searchParams.get('page') || '1', 10);
    const limit = parseInt(searchParams.get('limit') || '10', 10);
    const skip = (page - 1) * limit;

    const where: any = {};
    if (type && type !== 'all') {
      where.type = type;
    }
    if (status && status !== 'all') {
      where.status = status;
    }

    const statusWhere: any = type && type !== 'all' ? { type } : {};
    const [applications, total, statusCounts] = await Promise.all([
      prisma.seller_Application.findMany({
        where,
        include: {
          user: {
            select: {
              id: true,
              username: true,
              email: true,
              avatar: true,
              phoneNumber: true,
            },
          },
        },
        orderBy: { created_at: 'desc' },
        skip,
        take: limit,
      }),
      prisma.seller_Application.count({ where }),
      prisma.seller_Application.groupBy({ by: ['status'], where: statusWhere, _count: true }),
    ]);

    // Link xem giấy tờ cố định (bucket public), không hết hạn
    const data = applications.map((app) => ({
      ...app,
      daily_rate: Number(app.daily_rate || 0),
      half_day_rate: Number(app.half_day_rate || 0),
      document_links: adminDocumentLinks(app.documents),
    }));

    return NextResponse.json({
      success: true,
      data,
      status_counts: Object.fromEntries(statusCounts.map((c) => [c.status || 'pending', c._count])),
      total,
      page,
      last_page: Math.ceil(total / limit) || 1,
    });
  } catch (error) {
    console.error('Lỗi khi lấy danh sách hồ sơ đối tác cho admin:', error);
    return NextResponse.json({ success: false, message: 'Lỗi hệ thống' }, { status: 500 });
  }
}
