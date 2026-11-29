import prisma from '@/lib/prisma';
import { checkUser } from '@/lib/auth';

/**
 * Kiểm tra user có phải seller (có shop) không
 * @returns { isSeller: boolean, shop: Shop | null, userId: string | null }
 */
export async function checkSeller() {
  const userId = await checkUser();

  if (!userId) {
    return { isSeller: false, shop: null, userId: null };
  }

  const shop = await prisma.shop.findUnique({
    where: { user_id: userId },
    select: {
      id: true,
      status: true,
      created_at: true,
    },
  });

  return {
    isSeller: !!shop && shop.status === 'active',
    shop,
    userId,
  };
}

/**
 * Kiểm tra seller hoặc throw error
 * Dùng trong API routes cần bảo vệ
 */
export async function requireSeller() {
  const result = await checkSeller();

  if (!result.userId) {
    throw new Error('UNAUTHORIZED');
  }

  if (!result.isSeller) {
    throw new Error('NOT_SELLER');
  }

  return result;
}
