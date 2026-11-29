-- Cộng đồng kiểu Facebook: tiêu đề + nội dung định dạng (TinyMCE), cảm xúc bài viết, bình luận lồng nhau nhiều cấp, thích bình luận.
-- Chạy lại nhiều lần không lỗi.

-- AlterTable
ALTER TABLE "post_comments" ADD COLUMN IF NOT EXISTS "depth" INTEGER NOT NULL DEFAULT 0,
ADD COLUMN IF NOT EXISTS "likes_count" INTEGER NOT NULL DEFAULT 0,
ADD COLUMN IF NOT EXISTS "replies_count" INTEGER NOT NULL DEFAULT 0;

-- AlterTable
ALTER TABLE "post_likes" ADD COLUMN IF NOT EXISTS "reaction" TEXT NOT NULL DEFAULT 'like';

-- AlterTable
ALTER TABLE "posts" ADD COLUMN IF NOT EXISTS "content_html" TEXT,
ADD COLUMN IF NOT EXISTS "title" TEXT;

-- CreateTable
CREATE TABLE IF NOT EXISTS "comment_likes" (
    "comment_id" UUID NOT NULL,
    "user_id" UUID NOT NULL,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "comment_likes_pkey" PRIMARY KEY ("comment_id","user_id")
);

-- CreateIndex
CREATE INDEX IF NOT EXISTS "comment_likes_user_id_idx" ON "comment_likes"("user_id");

-- CreateIndex
CREATE INDEX IF NOT EXISTS "post_comments_parent_id_created_at_idx" ON "post_comments"("parent_id", "created_at");

-- AddForeignKey
DO $$ BEGIN
  ALTER TABLE "comment_likes" ADD CONSTRAINT "comment_likes_comment_id_fkey" FOREIGN KEY ("comment_id") REFERENCES "post_comments"("id") ON DELETE CASCADE ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

-- AddForeignKey
DO $$ BEGIN
  ALTER TABLE "comment_likes" ADD CONSTRAINT "comment_likes_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

-- ---------------------------------------------------------------------------
-- Điền lại dữ liệu cho bình luận đã có (trước đây chỉ có trả lời 1 cấp)
-- ---------------------------------------------------------------------------
UPDATE "post_comments" SET "depth" = 1 WHERE "parent_id" IS NOT NULL AND "depth" = 0;

UPDATE "post_comments" c
SET "replies_count" = sub.n
FROM (
  SELECT "parent_id", COUNT(*)::int AS n
  FROM "post_comments"
  WHERE "parent_id" IS NOT NULL AND "status" = 'published'
  GROUP BY "parent_id"
) sub
WHERE c."id" = sub."parent_id";
