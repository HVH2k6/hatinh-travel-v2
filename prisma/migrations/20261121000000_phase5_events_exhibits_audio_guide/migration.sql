-- =============================================
-- Migration: Phase 5 (Events, Audio Guide, Exhibit Spaces & Showcase Items)
-- =============================================

-- 1. Create Event & Event_Translation
CREATE TABLE IF NOT EXISTS "Event" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "attraction_id" UUID,
    "slug" TEXT NOT NULL,
    "image_url" TEXT,
    "solar_date" DATE,
    "solar_end_date" DATE,
    "lunar_day" INTEGER,
    "lunar_month" INTEGER,
    "lunar_year" INTEGER,
    "is_annual" BOOLEAN NOT NULL DEFAULT true,
    "best_months" INTEGER[] DEFAULT ARRAY[]::INTEGER[],
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Event_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "Event_slug_key" UNIQUE ("slug")
);

CREATE TABLE IF NOT EXISTS "Event_Translation" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "event_id" UUID NOT NULL,
    "language_code" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "description" TEXT,
    "content" TEXT,
    "location_name" TEXT,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Event_Translation_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "Event_Translation_event_id_language_code_key" UNIQUE ("event_id", "language_code")
);

-- 2. Create Audio_Guide
CREATE TABLE IF NOT EXISTS "Audio_Guide" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "attraction_id" UUID NOT NULL,
    "language_code" TEXT NOT NULL DEFAULT 'vi',
    "title" TEXT NOT NULL,
    "content_text" TEXT NOT NULL,
    "audio_url" TEXT,
    "voice_code" TEXT,
    "voice_name" TEXT,
    "duration" INTEGER,
    "position" INTEGER NOT NULL DEFAULT 0,
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Audio_Guide_pkey" PRIMARY KEY ("id")
);

-- 3. Create Exhibit_Space & Exhibit_Space_Translation
CREATE TABLE IF NOT EXISTS "Exhibit_Space" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "attraction_id" UUID NOT NULL,
    "slug" TEXT NOT NULL,
    "cover_image" TEXT,
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Exhibit_Space_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "Exhibit_Space_slug_key" UNIQUE ("slug")
);

CREATE TABLE IF NOT EXISTS "Exhibit_Space_Translation" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "space_id" UUID NOT NULL,
    "language_code" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "description" TEXT,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Exhibit_Space_Translation_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "Exhibit_Space_Translation_space_id_language_code_key" UNIQUE ("space_id", "language_code")
);

-- 4. Create Exhibit_Zone & Exhibit_Zone_Translation
CREATE TABLE IF NOT EXISTS "Exhibit_Zone" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "space_id" UUID NOT NULL,
    "position" INTEGER NOT NULL DEFAULT 0,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Exhibit_Zone_pkey" PRIMARY KEY ("id")
);

CREATE TABLE IF NOT EXISTS "Exhibit_Zone_Translation" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "zone_id" UUID NOT NULL,
    "language_code" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "description" TEXT,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Exhibit_Zone_Translation_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "Exhibit_Zone_Translation_zone_id_language_code_key" UNIQUE ("zone_id", "language_code")
);

-- 5. Create Exhibit_Item & Exhibit_Item_Translation
CREATE TABLE IF NOT EXISTS "Exhibit_Item" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "space_id" UUID NOT NULL,
    "zone_id" UUID,
    "code" TEXT NOT NULL,
    "image_url" TEXT NOT NULL,
    "gallery_urls" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "period" TEXT,
    "material" TEXT,
    "audio_url" TEXT,
    "voice_code" TEXT,
    "voice_name" TEXT,
    "audio_duration" INTEGER,
    "position" INTEGER NOT NULL DEFAULT 0,
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Exhibit_Item_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "Exhibit_Item_code_key" UNIQUE ("code")
);

CREATE TABLE IF NOT EXISTS "Exhibit_Item_Translation" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "item_id" UUID NOT NULL,
    "language_code" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "summary" TEXT,
    "content_text" TEXT NOT NULL,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Exhibit_Item_Translation_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "Exhibit_Item_Translation_item_id_language_code_key" UNIQUE ("item_id", "language_code")
);

-- 6. Foreign Keys
ALTER TABLE "Event" ADD CONSTRAINT "Event_attraction_id_fkey" FOREIGN KEY ("attraction_id") REFERENCES "Tourist_Attraction"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "Event_Translation" ADD CONSTRAINT "Event_Translation_event_id_fkey" FOREIGN KEY ("event_id") REFERENCES "Event"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "Event_Translation" ADD CONSTRAINT "Event_Translation_language_code_fkey" FOREIGN KEY ("language_code") REFERENCES "Language"("code") ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE "Audio_Guide" ADD CONSTRAINT "Audio_Guide_attraction_id_fkey" FOREIGN KEY ("attraction_id") REFERENCES "Tourist_Attraction"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "Exhibit_Space" ADD CONSTRAINT "Exhibit_Space_attraction_id_fkey" FOREIGN KEY ("attraction_id") REFERENCES "Tourist_Attraction"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "Exhibit_Space_Translation" ADD CONSTRAINT "Exhibit_Space_Translation_space_id_fkey" FOREIGN KEY ("space_id") REFERENCES "Exhibit_Space"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "Exhibit_Space_Translation" ADD CONSTRAINT "Exhibit_Space_Translation_language_code_fkey" FOREIGN KEY ("language_code") REFERENCES "Language"("code") ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE "Exhibit_Zone" ADD CONSTRAINT "Exhibit_Zone_space_id_fkey" FOREIGN KEY ("space_id") REFERENCES "Exhibit_Space"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "Exhibit_Zone_Translation" ADD CONSTRAINT "Exhibit_Zone_Translation_zone_id_fkey" FOREIGN KEY ("zone_id") REFERENCES "Exhibit_Zone"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "Exhibit_Zone_Translation" ADD CONSTRAINT "Exhibit_Zone_Translation_language_code_fkey" FOREIGN KEY ("language_code") REFERENCES "Language"("code") ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE "Exhibit_Item" ADD CONSTRAINT "Exhibit_Item_space_id_fkey" FOREIGN KEY ("space_id") REFERENCES "Exhibit_Space"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "Exhibit_Item" ADD CONSTRAINT "Exhibit_Item_zone_id_fkey" FOREIGN KEY ("zone_id") REFERENCES "Exhibit_Zone"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "Exhibit_Item_Translation" ADD CONSTRAINT "Exhibit_Item_Translation_item_id_fkey" FOREIGN KEY ("item_id") REFERENCES "Exhibit_Item"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "Exhibit_Item_Translation" ADD CONSTRAINT "Exhibit_Item_Translation_language_code_fkey" FOREIGN KEY ("language_code") REFERENCES "Language"("code") ON DELETE RESTRICT ON UPDATE CASCADE;
