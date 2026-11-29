-- ========================================================
-- Migration: Phase 7 (Services, Guides, Bookings & Partner)
-- ========================================================

-- 1. Service Providers & Translations
CREATE TABLE IF NOT EXISTS "service_providers" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "owner_id" UUID,
    "kind" TEXT NOT NULL, -- 'stay', 'food', 'transport', 'tour', 'essential'
    "phone" TEXT NOT NULL,
    "email" TEXT,
    "website" TEXT,
    "district" TEXT,
    "address" TEXT NOT NULL,
    "lat" DOUBLE PRECISION,
    "lng" DOUBLE PRECISION,
    "price_min" DECIMAL(12,2) DEFAULT 0,
    "price_max" DECIMAL(12,2) DEFAULT 0,
    "rating_avg" DECIMAL(3,2) DEFAULT 0,
    "reviews_count" INTEGER DEFAULT 0,
    "cover_image" TEXT,
    "gallery" JSONB DEFAULT '[]'::jsonb,
    "amenities" JSONB DEFAULT '[]'::jsonb,
    "room_types" JSONB DEFAULT '[]'::jsonb,
    "opening_hours" TEXT,
    "policies" TEXT,
    "related_attraction_id" UUID,
    "related_specialty_ids" JSONB DEFAULT '[]'::jsonb,
    "is_verified" BOOLEAN NOT NULL DEFAULT false,
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "service_providers_pkey" PRIMARY KEY ("id")
);

CREATE TABLE IF NOT EXISTS "service_provider_translations" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "provider_id" UUID NOT NULL,
    "language_code" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "slug" TEXT NOT NULL,
    "description" TEXT,
    "address" TEXT,
    "policies" TEXT,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "service_provider_translations_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "service_provider_trans_unique" UNIQUE ("provider_id", "language_code"),
    CONSTRAINT "service_provider_slug_lang_unique" UNIQUE ("slug", "language_code")
);

-- 2. Service Booking Requests
CREATE TABLE IF NOT EXISTS "booking_requests" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "booking_code" TEXT NOT NULL,
    "provider_id" UUID NOT NULL,
    "user_id" UUID,
    "customer_name" TEXT NOT NULL,
    "customer_phone" TEXT NOT NULL,
    "customer_email" TEXT,
    "checkin_date" DATE NOT NULL,
    "checkout_date" DATE,
    "adults_count" INTEGER NOT NULL DEFAULT 1,
    "children_count" INTEGER NOT NULL DEFAULT 0,
    "item_details" JSONB DEFAULT '{}'::jsonb,
    "special_requests" TEXT,
    "estimated_total" DECIMAL(12,2) DEFAULT 0,
    "status" TEXT NOT NULL DEFAULT 'pending',
    "rejection_reason" TEXT,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "booking_requests_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "booking_requests_code_unique" UNIQUE ("booking_code")
);

-- 3. Extend Seller Applications
ALTER TABLE "Seller_Applications" 
    ADD COLUMN IF NOT EXISTS "type" TEXT DEFAULT 'shop',
    ADD COLUMN IF NOT EXISTS "service_kind" TEXT,
    ADD COLUMN IF NOT EXISTS "guide_languages" JSONB DEFAULT '[]'::jsonb,
    ADD COLUMN IF NOT EXISTS "guide_card_number" TEXT,
    ADD COLUMN IF NOT EXISTS "guide_card_type" TEXT,
    ADD COLUMN IF NOT EXISTS "guide_areas" JSONB DEFAULT '[]'::jsonb,
    ADD COLUMN IF NOT EXISTS "guide_specialties" JSONB DEFAULT '[]'::jsonb,
    ADD COLUMN IF NOT EXISTS "experience_years" INTEGER DEFAULT 1,
    ADD COLUMN IF NOT EXISTS "daily_rate" DECIMAL(12,2) DEFAULT 0,
    ADD COLUMN IF NOT EXISTS "half_day_rate" DECIMAL(12,2) DEFAULT 0,
    ADD COLUMN IF NOT EXISTS "bio" TEXT,
    ADD COLUMN IF NOT EXISTS "business_address" TEXT,
    ADD COLUMN IF NOT EXISTS "step" INTEGER DEFAULT 4;

-- 4. Tour Guide Profiles, Availabilities & Bookings
CREATE TABLE IF NOT EXISTS "guide_profiles" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "user_id" UUID NOT NULL,
    "full_name" TEXT NOT NULL,
    "slug" TEXT NOT NULL,
    "avatar_url" TEXT,
    "phone" TEXT NOT NULL,
    "email" TEXT,
    "card_number" TEXT,
    "card_type" TEXT,
    "languages" JSONB NOT NULL DEFAULT '["vi"]'::jsonb,
    "areas" JSONB NOT NULL DEFAULT '[]'::jsonb,
    "specialties" JSONB NOT NULL DEFAULT '[]'::jsonb,
    "bio" TEXT,
    "experience_years" INTEGER NOT NULL DEFAULT 1,
    "daily_rate" DECIMAL(12,2) NOT NULL DEFAULT 0,
    "half_day_rate" DECIMAL(12,2) NOT NULL DEFAULT 0,
    "rating_avg" DECIMAL(3,2) NOT NULL DEFAULT 5.00,
    "reviews_count" INTEGER NOT NULL DEFAULT 0,
    "is_verified" BOOLEAN NOT NULL DEFAULT false,
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "guide_profiles_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "guide_profiles_user_id_unique" UNIQUE ("user_id"),
    CONSTRAINT "guide_profiles_slug_unique" UNIQUE ("slug")
);

CREATE TABLE IF NOT EXISTS "guide_availabilities" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "guide_id" UUID NOT NULL,
    "date" DATE NOT NULL,
    "morning_busy" BOOLEAN NOT NULL DEFAULT false,
    "afternoon_busy" BOOLEAN NOT NULL DEFAULT false,
    "all_day_busy" BOOLEAN NOT NULL DEFAULT false,
    "notes" TEXT,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "guide_availabilities_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "guide_availabilities_unique" UNIQUE ("guide_id", "date")
);

CREATE TABLE IF NOT EXISTS "guide_bookings" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "booking_code" TEXT NOT NULL,
    "guide_id" UUID NOT NULL,
    "user_id" UUID NOT NULL,
    "customer_name" TEXT NOT NULL,
    "customer_phone" TEXT NOT NULL,
    "customer_email" TEXT,
    "tour_date" DATE NOT NULL,
    "end_date" DATE,
    "session" TEXT NOT NULL DEFAULT 'all_day',
    "itinerary_route" TEXT,
    "group_size" INTEGER NOT NULL DEFAULT 1,
    "notes" TEXT,
    "total_price" DECIMAL(12,2) NOT NULL DEFAULT 0,
    "status" TEXT NOT NULL DEFAULT 'pending',
    "rejection_reason" TEXT,
    "cancellation_reason" TEXT,
    "cancelled_by" TEXT,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "guide_bookings_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "guide_bookings_code_unique" UNIQUE ("booking_code")
);

-- 5. Reviews for Guides & Services
CREATE TABLE IF NOT EXISTS "guide_reviews" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "booking_id" UUID,
    "guide_id" UUID NOT NULL,
    "user_id" UUID NOT NULL,
    "rating" INTEGER NOT NULL CHECK ("rating" >= 1 AND "rating" <= 5),
    "comment" TEXT,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "guide_reviews_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "guide_reviews_booking_unique" UNIQUE ("booking_id")
);

CREATE TABLE IF NOT EXISTS "service_reviews" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "provider_id" UUID NOT NULL,
    "user_id" UUID NOT NULL,
    "booking_id" UUID,
    "rating" INTEGER NOT NULL CHECK ("rating" >= 1 AND "rating" <= 5),
    "comment" TEXT,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "service_reviews_pkey" PRIMARY KEY ("id")
);

-- 6. Notifications for in-app alerts
CREATE TABLE IF NOT EXISTS "notifications" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "user_id" UUID NOT NULL,
    "title" TEXT NOT NULL,
    "content" TEXT NOT NULL,
    "type" TEXT NOT NULL,
    "link" TEXT,
    "is_read" BOOLEAN NOT NULL DEFAULT false,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "notifications_pkey" PRIMARY KEY ("id")
);

-- 7. Indexes
CREATE INDEX IF NOT EXISTS "service_providers_kind_idx" ON "service_providers"("kind");
CREATE INDEX IF NOT EXISTS "service_providers_district_idx" ON "service_providers"("district");
CREATE INDEX IF NOT EXISTS "service_providers_is_active_idx" ON "service_providers"("is_active");
CREATE INDEX IF NOT EXISTS "booking_requests_provider_id_idx" ON "booking_requests"("provider_id");
CREATE INDEX IF NOT EXISTS "booking_requests_user_id_idx" ON "booking_requests"("user_id");
CREATE INDEX IF NOT EXISTS "guide_profiles_is_active_idx" ON "guide_profiles"("is_active");
CREATE INDEX IF NOT EXISTS "guide_availabilities_guide_id_date_idx" ON "guide_availabilities"("guide_id", "date");
CREATE INDEX IF NOT EXISTS "guide_bookings_guide_id_tour_date_idx" ON "guide_bookings"("guide_id", "tour_date");
CREATE INDEX IF NOT EXISTS "guide_bookings_user_id_idx" ON "guide_bookings"("user_id");
CREATE INDEX IF NOT EXISTS "notifications_user_id_is_read_idx" ON "notifications"("user_id", "is_read");

-- 8. Foreign Keys
ALTER TABLE "service_providers" DROP CONSTRAINT IF EXISTS "service_providers_owner_id_fkey";
ALTER TABLE "service_providers" ADD CONSTRAINT "service_providers_owner_id_fkey" FOREIGN KEY ("owner_id") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

ALTER TABLE "service_providers" DROP CONSTRAINT IF EXISTS "service_providers_attraction_fkey";
ALTER TABLE "service_providers" ADD CONSTRAINT "service_providers_attraction_fkey" FOREIGN KEY ("related_attraction_id") REFERENCES "Tourist_Attraction"("id") ON DELETE SET NULL ON UPDATE CASCADE;

ALTER TABLE "service_provider_translations" DROP CONSTRAINT IF EXISTS "service_provider_translations_provider_fkey";
ALTER TABLE "service_provider_translations" ADD CONSTRAINT "service_provider_translations_provider_fkey" FOREIGN KEY ("provider_id") REFERENCES "service_providers"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "booking_requests" DROP CONSTRAINT IF EXISTS "booking_requests_provider_fkey";
ALTER TABLE "booking_requests" ADD CONSTRAINT "booking_requests_provider_fkey" FOREIGN KEY ("provider_id") REFERENCES "service_providers"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "booking_requests" DROP CONSTRAINT IF EXISTS "booking_requests_user_fkey";
ALTER TABLE "booking_requests" ADD CONSTRAINT "booking_requests_user_fkey" FOREIGN KEY ("user_id") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

ALTER TABLE "guide_profiles" DROP CONSTRAINT IF EXISTS "guide_profiles_user_fkey";
ALTER TABLE "guide_profiles" ADD CONSTRAINT "guide_profiles_user_fkey" FOREIGN KEY ("user_id") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "guide_availabilities" DROP CONSTRAINT IF EXISTS "guide_availabilities_guide_fkey";
ALTER TABLE "guide_availabilities" ADD CONSTRAINT "guide_availabilities_guide_fkey" FOREIGN KEY ("guide_id") REFERENCES "guide_profiles"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "guide_bookings" DROP CONSTRAINT IF EXISTS "guide_bookings_guide_fkey";
ALTER TABLE "guide_bookings" ADD CONSTRAINT "guide_bookings_guide_fkey" FOREIGN KEY ("guide_id") REFERENCES "guide_profiles"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "guide_bookings" DROP CONSTRAINT IF EXISTS "guide_bookings_user_fkey";
ALTER TABLE "guide_bookings" ADD CONSTRAINT "guide_bookings_user_fkey" FOREIGN KEY ("user_id") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "guide_reviews" DROP CONSTRAINT IF EXISTS "guide_reviews_guide_fkey";
ALTER TABLE "guide_reviews" ADD CONSTRAINT "guide_reviews_guide_fkey" FOREIGN KEY ("guide_id") REFERENCES "guide_profiles"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "guide_reviews" DROP CONSTRAINT IF EXISTS "guide_reviews_user_fkey";
ALTER TABLE "guide_reviews" ADD CONSTRAINT "guide_reviews_user_fkey" FOREIGN KEY ("user_id") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "service_reviews" DROP CONSTRAINT IF EXISTS "service_reviews_provider_fkey";
ALTER TABLE "service_reviews" ADD CONSTRAINT "service_reviews_provider_fkey" FOREIGN KEY ("provider_id") REFERENCES "service_providers"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "service_reviews" DROP CONSTRAINT IF EXISTS "service_reviews_user_fkey";
ALTER TABLE "service_reviews" ADD CONSTRAINT "service_reviews_user_fkey" FOREIGN KEY ("user_id") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "notifications" DROP CONSTRAINT IF EXISTS "notifications_user_fkey";
ALTER TABLE "notifications" ADD CONSTRAINT "notifications_user_fkey" FOREIGN KEY ("user_id") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
