import { createClient } from '@supabase/supabase-js';
import type { ExhibitAudio } from '@/lib/exhibit-audio';

function getSupabaseClient() {
  const supabaseUrl = (process.env.NEXT_PUBLIC_SUPABASE_URL || '').trim().replace(/^["']|["']$/g, '');
  const supabaseKey = (
    process.env.SUPABASE_SERVICE_ROLE_KEY ||
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ||
    ''
  ).trim().replace(/^["']|["']$/g, '');

  if (!supabaseUrl || !supabaseKey) {
    return null;
  }
  return createClient(supabaseUrl, supabaseKey);
}

/**
 * Tải file âm thanh từ Vbee (hoặc URL ngoài) và lưu vĩnh viễn trên Supabase Storage (bucket 'audios')
 * @param sourceAudioUrl URL file MP3 từ Vbee
 * @param prefix Tiền tố tên file (ví dụ: 'exhibit', 'audioguide')
 * @returns Permanent Public URL từ Supabase Storage
 */
export async function persistAudioToSupabase(
  sourceAudioUrl: string,
  prefix: string = 'vbee-voice'
): Promise<string> {
  if (!sourceAudioUrl) return '';

  // Nếu file đã thuộc Supabase Storage thì không cần upload lại
  if (sourceAudioUrl.includes('supabase.co/storage/v1/object/public/audios/')) {
    return sourceAudioUrl;
  }

  try {
    // 1. Tải dữ liệu file MP3 từ Vbee
    const response = await fetch(sourceAudioUrl);
    if (!response.ok) {
      console.warn(`[AudioStorage] Không thể tải file từ Vbee (${response.status}), fallback sang link gốc.`);
      return sourceAudioUrl;
    }

    const arrayBuffer = await response.arrayBuffer();
    const buffer = Buffer.from(arrayBuffer);

    // 2. Tạo tên file duy nhất theo timestamp
    const cleanPrefix = prefix.replace(/[^a-zA-Z0-9_-]/g, '-').toLowerCase();
    const fileName = `${cleanPrefix}-${Date.now()}.mp3`;

    const supabase = getSupabaseClient();
    if (!supabase) {
      console.warn('[AudioStorage] Chưa cấu hình Supabase URL hoặc Key, giữ URL gốc Vbee');
      return sourceAudioUrl;
    }

    // 3. Upload lên bucket 'audios'
    const { data, error } = await supabase.storage
      .from('audios')
      .upload(fileName, buffer, {
        contentType: 'audio/mpeg',
        upsert: true,
      });

    if (error) {
      console.error('[AudioStorage] Lỗi khi upload lên Supabase Storage:', error);
      return sourceAudioUrl;
    }

    // 4. Lấy URL công khai vĩnh viễn
    const { data: publicData } = supabase.storage
      .from('audios')
      .getPublicUrl(fileName);

    console.log(`[AudioStorage] Lưu thành công trên Supabase: ${publicData.publicUrl}`);
    return publicData.publicUrl;
  } catch (err: any) {
    console.error('[AudioStorage] Exception khi lưu file âm thanh:', err);
    return sourceAudioUrl;
  }
}

/** Lưu các file âm thanh ngoài (Vbee...) lên Supabase, giữ nguyên các file đã ở Supabase. */
export async function persistAudios(audios: ExhibitAudio[], prefix: string): Promise<ExhibitAudio[]> {
  return Promise.all(
    audios.map(async (a) =>
      a.audio_url.includes('supabase.co')
        ? a
        : { ...a, audio_url: await persistAudioToSupabase(a.audio_url, `exhibit-${prefix}-${a.language_code}`) },
    ),
  );
}
