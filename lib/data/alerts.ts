import { unstable_cache } from 'next/cache';
import prisma from '@/lib/prisma';
import { pickLocalized } from './translation';

export interface SiteAlert {
  id: string;
  level: 'info' | 'warning' | 'danger';
  message: string;
  link: string | null;
  // Dùng làm khoá "đã ẩn" → sửa nội dung thì banner hiện lại
  version: string;
}

// Đọc DB tối đa 1 lần / phút cho mọi request (banner nằm ở layout → chạy trên mọi trang)
const loadActiveAlerts = unstable_cache(
  async () => {
    const now = new Date();
    const rows = await prisma.alert.findMany({
      where: {
        is_active: true,
        AND: [
          { OR: [{ starts_at: null }, { starts_at: { lte: now } }] },
          { OR: [{ ends_at: null }, { ends_at: { gt: now } }] },
        ],
      },
      orderBy: [{ level: 'desc' }, { created_at: 'desc' }],
      take: 3,
    });
    return rows.map((r) => ({ id: r.id, level: r.level, message: r.message, link: r.link, updated_at: r.updated_at.toISOString() }));
  },
  ['site-alerts'],
  { revalidate: 60, tags: ['alerts'] },
);

export async function getActiveAlerts(locale: string): Promise<SiteAlert[]> {
  try {
    const rows = await loadActiveAlerts();
    return rows
      .map((r) => ({
        id: r.id,
        level: r.level,
        message: pickLocalized(r.message, locale) ?? '',
        link: r.link && /^(https?:\/\/|\/)/.test(r.link) ? r.link : null,
        version: `${r.id}:${r.updated_at}`,
      }))
      .filter((a) => a.message);
  } catch (error) {
    console.error('getActiveAlerts error:', error);
    return [];
  }
}
