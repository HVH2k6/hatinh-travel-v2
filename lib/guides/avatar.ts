/**
 * Ảnh đại diện HDV: ảnh riêng của hồ sơ (Guide_Profile.avatar_url), không có thì lấy ảnh tài khoản
 * (User.avatar). Không có cả hai → null để giao diện hiện chữ cái đầu, không dùng ảnh mẫu của người khác.
 */
export function guideAvatarUrl(g: { avatar_url?: string | null; user?: { avatar?: string | null } | null }): string | null {
  return g.avatar_url?.trim() || g.user?.avatar?.trim() || null;
}

/** Prisma select lấy kèm ảnh tài khoản để dùng với guideAvatarUrl. */
export const GUIDE_USER_AVATAR = { user: { select: { avatar: true } } } as const;
