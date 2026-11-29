-- CreateEnum
CREATE TYPE "attraction_status" AS ENUM ('open', 'temporarily_closed', 'seasonal');

-- CreateEnum
CREATE TYPE "alert_level" AS ENUM ('info', 'warning', 'danger');

-- CreateEnum
CREATE TYPE "report_target" AS ENUM ('attraction', 'specialty', 'culture', 'product', 'shop', 'review');

-- CreateEnum
CREATE TYPE "report_status" AS ENUM ('pending', 'resolved', 'dismissed');

-- AlterTable
ALTER TABLE "Address" ADD COLUMN     "latitude" DECIMAL(9,6),
ADD COLUMN     "longitude" DECIMAL(9,6);

-- AlterTable
ALTER TABLE "Tourist_Attraction" ADD COLUMN     "best_months" INTEGER[] DEFAULT ARRAY[]::INTEGER[],
ADD COLUMN     "status" "attraction_status" NOT NULL DEFAULT 'open',
ADD COLUMN     "status_note" JSONB;

-- AlterTable
ALTER TABLE "reviews" ADD COLUMN     "helpful_count" INTEGER NOT NULL DEFAULT 0;

-- CreateTable
CREATE TABLE "amenities" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "code" TEXT NOT NULL,
    "icon" TEXT,
    "name" JSONB NOT NULL,
    "position" INTEGER NOT NULL DEFAULT 0,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "amenities_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "attraction_amenities" (
    "attraction_id" UUID NOT NULL,
    "amenity_id" UUID NOT NULL,

    CONSTRAINT "attraction_amenities_pkey" PRIMARY KEY ("attraction_id","amenity_id")
);

-- CreateTable
CREATE TABLE "attraction_tickets" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "attraction_id" UUID NOT NULL,
    "label" JSONB NOT NULL,
    "note" JSONB,
    "price" DECIMAL NOT NULL DEFAULT 0,
    "position" INTEGER NOT NULL DEFAULT 0,

    CONSTRAINT "attraction_tickets_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "alerts" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "level" "alert_level" NOT NULL DEFAULT 'info',
    "message" JSONB NOT NULL,
    "link" TEXT,
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "starts_at" TIMESTAMPTZ(6),
    "ends_at" TIMESTAMPTZ(6),
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "alerts_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "content_reports" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "user_id" UUID,
    "target_type" "report_target" NOT NULL,
    "target_id" UUID NOT NULL,
    "reason" TEXT NOT NULL,
    "message" TEXT,
    "contact_email" TEXT,
    "status" "report_status" NOT NULL DEFAULT 'pending',
    "admin_note" TEXT,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "content_reports_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "review_helpful" (
    "review_id" UUID NOT NULL,
    "user_id" UUID NOT NULL,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "review_helpful_pkey" PRIMARY KEY ("review_id","user_id")
);

-- CreateIndex
CREATE UNIQUE INDEX "amenities_code_key" ON "amenities"("code");

-- CreateIndex
CREATE INDEX "attraction_tickets_attraction_id_idx" ON "attraction_tickets"("attraction_id");

-- CreateIndex
CREATE INDEX "alerts_is_active_idx" ON "alerts"("is_active");

-- CreateIndex
CREATE INDEX "content_reports_status_created_at_idx" ON "content_reports"("status", "created_at" DESC);

-- CreateIndex
CREATE INDEX "content_reports_target_type_target_id_idx" ON "content_reports"("target_type", "target_id");

-- CreateIndex
CREATE INDEX "reviews_reviewable_type_reviewable_id_idx" ON "reviews"("reviewable_type", "reviewable_id");

-- AddForeignKey
ALTER TABLE "attraction_amenities" ADD CONSTRAINT "attraction_amenities_attraction_id_fkey" FOREIGN KEY ("attraction_id") REFERENCES "Tourist_Attraction"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "attraction_amenities" ADD CONSTRAINT "attraction_amenities_amenity_id_fkey" FOREIGN KEY ("amenity_id") REFERENCES "amenities"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "attraction_tickets" ADD CONSTRAINT "attraction_tickets_attraction_id_fkey" FOREIGN KEY ("attraction_id") REFERENCES "Tourist_Attraction"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "content_reports" ADD CONSTRAINT "content_reports_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "review_helpful" ADD CONSTRAINT "review_helpful_review_id_fkey" FOREIGN KEY ("review_id") REFERENCES "reviews"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "review_helpful" ADD CONSTRAINT "review_helpful_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- Bật RLS cho bảng mới: chặn truy cập trực tiếp qua Supabase REST bằng anon key.
-- Prisma kết nối bằng owner nên không bị ảnh hưởng.
ALTER TABLE "amenities" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "attraction_amenities" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "attraction_tickets" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "alerts" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "content_reports" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "review_helpful" ENABLE ROW LEVEL SECURITY;

-- Tiện ích mặc định
INSERT INTO "amenities" ("code", "icon", "name", "position") VALUES
  ('parking',    'car',            '{"vi":"Bãi đỗ xe","en":"Parking"}', 1),
  ('restroom',   'toilet',         '{"vi":"Nhà vệ sinh","en":"Restrooms"}', 2),
  ('wifi',       'wifi',           '{"vi":"Wi-Fi","en":"Wi-Fi"}', 3),
  ('food',       'utensils',       '{"vi":"Ăn uống","en":"Food & drinks"}', 4),
  ('guide',      'users',          '{"vi":"Hướng dẫn viên","en":"Tour guide"}', 5),
  ('accessible', 'accessibility',  '{"vi":"Lối đi xe lăn","en":"Wheelchair access"}', 6),
  ('camping',    'tent',           '{"vi":"Cắm trại","en":"Camping"}', 7),
  ('swimming',   'waves',          '{"vi":"Tắm biển / bơi","en":"Swimming"}', 8),
  ('lodging',    'bed-double',     '{"vi":"Lưu trú","en":"Lodging"}', 9),
  ('first_aid',  'cross',          '{"vi":"Sơ cứu","en":"First aid"}', 10)
ON CONFLICT ("code") DO NOTHING;
