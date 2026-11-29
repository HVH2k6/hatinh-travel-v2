-- =============================================
-- Migration: Phase 6 (Itineraries & Itinerary Items)
-- =============================================

CREATE TABLE IF NOT EXISTS "itineraries" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "user_id" UUID,
    "title" TEXT NOT NULL,
    "slug" TEXT NOT NULL,
    "description" TEXT,
    "start_date" DATE,
    "end_date" DATE,
    "total_days" INTEGER NOT NULL DEFAULT 1,
    "adults_count" INTEGER NOT NULL DEFAULT 1,
    "children_count" INTEGER NOT NULL DEFAULT 0,
    "estimated_budget" DECIMAL(12,2) DEFAULT 0,
    "actual_cost" DECIMAL(12,2) DEFAULT 0,
    "is_public" BOOLEAN NOT NULL DEFAULT true,
    "is_featured" BOOLEAN NOT NULL DEFAULT false,
    "share_token" TEXT NOT NULL DEFAULT gen_random_uuid()::text,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "itineraries_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "itineraries_slug_key" UNIQUE ("slug"),
    CONSTRAINT "itineraries_share_token_key" UNIQUE ("share_token")
);

CREATE TABLE IF NOT EXISTS "itinerary_items" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "itinerary_id" UUID NOT NULL,
    "day_number" INTEGER NOT NULL DEFAULT 1,
    "order_index" INTEGER NOT NULL DEFAULT 0,
    "attraction_id" UUID,
    "custom_title" TEXT,
    "custom_location" TEXT,
    "notes" TEXT,
    "start_time" TEXT,
    "end_time" TEXT,
    "estimated_cost" DECIMAL(12,2) DEFAULT 0,
    "lat" DOUBLE PRECISION,
    "lng" DOUBLE PRECISION,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "itinerary_items_pkey" PRIMARY KEY ("id")
);

CREATE INDEX IF NOT EXISTS "itineraries_user_id_idx" ON "itineraries"("user_id");
CREATE INDEX IF NOT EXISTS "itineraries_is_public_is_featured_idx" ON "itineraries"("is_public", "is_featured");
CREATE INDEX IF NOT EXISTS "itinerary_items_itinerary_id_day_number_order_index_idx" ON "itinerary_items"("itinerary_id", "day_number", "order_index");

ALTER TABLE "itineraries" DROP CONSTRAINT IF EXISTS "itineraries_user_id_fkey";
ALTER TABLE "itineraries" ADD CONSTRAINT "itineraries_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

ALTER TABLE "itinerary_items" DROP CONSTRAINT IF EXISTS "itinerary_items_itinerary_id_fkey";
ALTER TABLE "itinerary_items" ADD CONSTRAINT "itinerary_items_itinerary_id_fkey" FOREIGN KEY ("itinerary_id") REFERENCES "itineraries"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "itinerary_items" DROP CONSTRAINT IF EXISTS "itinerary_items_attraction_id_fkey";
ALTER TABLE "itinerary_items" ADD CONSTRAINT "itinerary_items_attraction_id_fkey" FOREIGN KEY ("attraction_id") REFERENCES "Tourist_Attraction"("id") ON DELETE SET NULL ON UPDATE CASCADE;
