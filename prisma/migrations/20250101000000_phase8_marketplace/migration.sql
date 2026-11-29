-- Phase 8: Chợ đặc sản nâng cấp
-- 1. Thêm relation Product ↔ Local_Specialty (nhiều-nhiều qua bảng trung gian)
-- 2. Thêm chính sách giao hàng/đổi trả cho Shop
-- 3. Thêm featured_count để track số sản phẩm nổi bật

-- Bảng trung gian: Product ↔ Local_Specialty
CREATE TABLE IF NOT EXISTS "product_specialties" (
  "id" UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  "product_id" UUID NOT NULL REFERENCES "products"("id") ON DELETE CASCADE,
  "specialty_id" UUID NOT NULL REFERENCES "local_specialties"("id") ON DELETE CASCADE,
  "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT NOW(),
  UNIQUE("product_id", "specialty_id")
);

CREATE INDEX "idx_product_specialties_product" ON "product_specialties"("product_id");
CREATE INDEX "idx_product_specialties_specialty" ON "product_specialties"("specialty_id");

-- Thêm chính sách cho Shop
ALTER TABLE "shops" ADD COLUMN IF NOT EXISTS "delivery_policy" TEXT;
ALTER TABLE "shops" ADD COLUMN IF NOT EXISTS "return_policy" TEXT;
ALTER TABLE "shops" ADD COLUMN IF NOT EXISTS "featured_products_count" INT DEFAULT 0;

-- Thêm zalo_link cho Shop (để contact qua Zalo)
ALTER TABLE "shops" ADD COLUMN IF NOT EXISTS "zalo_link" TEXT;

-- Cập nhật featured_products_count cho các shop hiện có
UPDATE "shops" s
SET "featured_products_count" = (
  SELECT COUNT(*)
  FROM "products" p
  WHERE p."shop_id" = s."id"
    AND p."is_featured" = true
    AND p."status" = 'active'
);

-- Function tự động cập nhật featured_products_count khi product thay đổi
CREATE OR REPLACE FUNCTION update_shop_featured_count()
RETURNS TRIGGER AS $$
BEGIN
  IF TG_OP = 'INSERT' AND NEW.is_featured = true AND NEW.status = 'active' THEN
    UPDATE shops SET featured_products_count = featured_products_count + 1 WHERE id = NEW.shop_id;
  ELSIF TG_OP = 'UPDATE' THEN
    -- Từ không featured → featured
    IF OLD.is_featured = false AND NEW.is_featured = true AND NEW.status = 'active' THEN
      UPDATE shops SET featured_products_count = featured_products_count + 1 WHERE id = NEW.shop_id;
    -- Từ featured → không featured
    ELSIF OLD.is_featured = true AND NEW.is_featured = false THEN
      UPDATE shops SET featured_products_count = GREATEST(0, featured_products_count - 1) WHERE id = NEW.shop_id;
    -- Từ active featured → inactive
    ELSIF OLD.is_featured = true AND OLD.status = 'active' AND NEW.status != 'active' THEN
      UPDATE shops SET featured_products_count = GREATEST(0, featured_products_count - 1) WHERE id = NEW.shop_id;
    -- Từ inactive featured → active
    ELSIF OLD.is_featured = true AND OLD.status != 'active' AND NEW.status = 'active' THEN
      UPDATE shops SET featured_products_count = featured_products_count + 1 WHERE id = NEW.shop_id;
    END IF;
  ELSIF TG_OP = 'DELETE' AND OLD.is_featured = true AND OLD.status = 'active' THEN
    UPDATE shops SET featured_products_count = GREATEST(0, featured_products_count - 1) WHERE id = OLD.shop_id;
  END IF;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- Trigger tự động cập nhật featured count
DROP TRIGGER IF EXISTS trigger_update_shop_featured_count ON products;
CREATE TRIGGER trigger_update_shop_featured_count
AFTER INSERT OR UPDATE OR DELETE ON products
FOR EACH ROW
EXECUTE FUNCTION update_shop_featured_count();
