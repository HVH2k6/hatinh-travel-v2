-- AlterTable
ALTER TABLE "Blog" ADD COLUMN     "category_id" UUID;

-- CreateTable
CREATE TABLE "Blog_Translation" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "blog_id" UUID NOT NULL,
    "language_code" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "slug" TEXT NOT NULL,
    "summary" TEXT,
    "content" TEXT NOT NULL,
    "tags" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Blog_Translation_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Blog_Category" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "slug" TEXT NOT NULL,
    "position" INTEGER NOT NULL DEFAULT 0,
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Blog_Category_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Blog_Category_Translation" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "category_id" UUID NOT NULL,
    "language_code" TEXT NOT NULL,
    "name" TEXT NOT NULL,

    CONSTRAINT "Blog_Category_Translation_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "Blog_Translation_blog_id_language_code_key" ON "Blog_Translation"("blog_id", "language_code");

-- CreateIndex
CREATE UNIQUE INDEX "Blog_Translation_language_code_slug_key" ON "Blog_Translation"("language_code", "slug");

-- CreateIndex
CREATE UNIQUE INDEX "Blog_Category_slug_key" ON "Blog_Category"("slug");

-- CreateIndex
CREATE UNIQUE INDEX "Blog_Category_Translation_category_id_language_code_key" ON "Blog_Category_Translation"("category_id", "language_code");

-- CreateIndex
CREATE INDEX "Blog_is_active_created_at_idx" ON "Blog"("is_active", "created_at" DESC);

-- CreateIndex
CREATE INDEX "Blog_category_id_idx" ON "Blog"("category_id");

-- AddForeignKey
ALTER TABLE "Blog" ADD CONSTRAINT "Blog_category_id_fkey" FOREIGN KEY ("category_id") REFERENCES "Blog_Category"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Blog_Translation" ADD CONSTRAINT "Blog_Translation_blog_id_fkey" FOREIGN KEY ("blog_id") REFERENCES "Blog"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Blog_Translation" ADD CONSTRAINT "Blog_Translation_language_code_fkey" FOREIGN KEY ("language_code") REFERENCES "Language"("code") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Blog_Category_Translation" ADD CONSTRAINT "Blog_Category_Translation_category_id_fkey" FOREIGN KEY ("category_id") REFERENCES "Blog_Category"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Blog_Category_Translation" ADD CONSTRAINT "Blog_Category_Translation_language_code_fkey" FOREIGN KEY ("language_code") REFERENCES "Language"("code") ON DELETE RESTRICT ON UPDATE CASCADE;

-- Bật RLS cho bảng mới (chặn truy cập trực tiếp qua Supabase REST, Prisma dùng role riêng)
ALTER TABLE "Blog_Translation" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "Blog_Category" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "Blog_Category_Translation" ENABLE ROW LEVEL SECURITY;

-- Chuyển bài viết hiện có thành bản dịch tiếng Việt (Blog.name / slug / content giữ nguyên làm bản gốc)
INSERT INTO "Blog_Translation" ("blog_id", "language_code", "name", "slug", "content", "created_at", "updated_at")
SELECT b."id", 'vi', b."name", b."slug", b."content", b."created_at", b."updated_at"
FROM "Blog" b
WHERE EXISTS (SELECT 1 FROM "Language" l WHERE l."code" = 'vi')
ON CONFLICT DO NOTHING;
