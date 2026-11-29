-- Nhiều giọng thuyết minh cho mỗi hiện vật
ALTER TABLE "Exhibit_Item" ADD COLUMN IF NOT EXISTS "audios" JSONB NOT NULL DEFAULT '[]';

-- Chuyển giọng cũ (cột audio_url) sang mảng audios, coi là giọng tiếng Việt
UPDATE "Exhibit_Item"
SET "audios" = jsonb_build_array(
  jsonb_build_object(
    'id', gen_random_uuid()::text,
    'language_code', 'vi',
    'voice_code', "voice_code",
    'voice_name', "voice_name",
    'audio_url', "audio_url",
    'audio_duration', "audio_duration"
  )
)
WHERE "audio_url" IS NOT NULL AND "audio_url" <> '' AND "audios" = '[]'::jsonb;
