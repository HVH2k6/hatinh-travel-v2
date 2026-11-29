import { Prisma } from '@prisma/client';
import prisma from '@/lib/prisma';
import { authorSelect, type Author } from '@/lib/community/core';

/**
 * Bình luận lồng nhau (đệ quy) kiểu Facebook.
 * Dữ liệu là cây cha → con không giới hạn ý nghĩa; độ sâu lưu tối đa MAX_COMMENT_DEPTH,
 * trả lời sâu hơn được gắn làm "anh em" của bình luận cha để cây không quá sâu.
 */

export const MAX_COMMENT_DEPTH = 8;
export const COMMENT_MAX_LENGTH = 2000;

export const commentSelect = {
  id: true,
  post_id: true,
  parent_id: true,
  depth: true,
  content: true,
  status: true,
  likes_count: true,
  replies_count: true,
  created_at: true,
  updated_at: true,
  user_id: true,
  user: { select: authorSelect },
  parent: { select: { user: { select: { id: true, username: true } } } },
} satisfies Prisma.Post_CommentSelect;

type CommentRow = Prisma.Post_CommentGetPayload<{ select: typeof commentSelect }>;

export interface CommentDTO {
  id: string;
  post_id: string;
  parent_id: string | null;
  depth: number;
  content: string;
  status: string;
  likes_count: number;
  replies_count: number;
  created_at: Date;
  updated_at: Date;
  edited: boolean;
  author: Author;
  /** Người được trả lời (hiện "→ Tên" như Facebook) */
  reply_to: { id: string; username: string | null } | null;
  viewer: { is_author: boolean; liked: boolean };
}

export async function serializeComments(rows: CommentRow[], viewerId: string | null): Promise<CommentDTO[]> {
  const liked = viewerId && rows.length
    ? new Set(
        (await prisma.comment_Like.findMany({ where: { user_id: viewerId, comment_id: { in: rows.map((r) => r.id) } }, select: { comment_id: true } })).map(
          (l) => l.comment_id,
        ),
      )
    : new Set<string>();
  return rows.map((c) => ({
    id: c.id,
    post_id: c.post_id,
    parent_id: c.parent_id,
    depth: c.depth,
    content: c.content,
    status: c.status,
    likes_count: c.likes_count,
    replies_count: c.replies_count,
    created_at: c.created_at,
    updated_at: c.updated_at,
    edited: c.updated_at.getTime() - c.created_at.getTime() > 60_000,
    author: c.user,
    reply_to: c.parent?.user ?? null,
    viewer: { is_author: c.user_id === viewerId, liked: liked.has(c.id) },
  }));
}

/** Đồng bộ bộ đếm: số bình luận đang hiển thị của bài + số trả lời trực tiếp của các bình luận cha. */
export async function refreshCommentCounts(postId: string, parentIds: (string | null | undefined)[] = []) {
  const n = await prisma.post_Comment.count({ where: { post_id: postId, status: 'published' } });
  await prisma.post.update({ where: { id: postId }, data: { comments_count: n } });
  const parents = [...new Set(parentIds.filter((p): p is string => !!p))];
  await Promise.all(
    parents.map(async (pid) => {
      const replies = await prisma.post_Comment.count({ where: { parent_id: pid, status: 'published' } });
      await prisma.post_Comment.updateMany({ where: { id: pid }, data: { replies_count: replies } });
    }),
  );
}

/** Toàn bộ id con cháu của các bình luận (duyệt theo tầng, giới hạn độ sâu). */
export async function descendantIds(ids: string[]): Promise<string[]> {
  const all: string[] = [];
  let frontier = ids;
  for (let level = 0; level <= MAX_COMMENT_DEPTH + 1 && frontier.length; level++) {
    const children = await prisma.post_Comment.findMany({ where: { parent_id: { in: frontier } }, select: { id: true } });
    frontier = children.map((c) => c.id);
    all.push(...frontier);
  }
  return all;
}
