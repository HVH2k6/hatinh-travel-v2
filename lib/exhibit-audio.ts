/**
 * Nhiều giọng thuyết minh cho một hiện vật.
 * Lưu ở cột JSON `Exhibit_Item.audios`; các cột cũ (audio_url, voice_code, voice_name,
 * audio_duration) được giữ đồng bộ với giọng chính để code cũ vẫn chạy.
 *
 * File này không import gì phía server nên dùng được cả ở client.
 */

export interface ExhibitAudio {
  id: string;
  language_code: string;
  voice_code: string | null;
  voice_name: string | null;
  audio_url: string;
  audio_duration: number | null;
}

interface LegacyAudioFields {
  audio_url?: string | null;
  voice_code?: string | null;
  voice_name?: string | null;
  audio_duration?: number | null;
}

const MAX_AUDIOS = 20;

function str(v: unknown, max = 500): string | null {
  if (typeof v !== 'string') return null;
  const s = v.trim();
  return s ? s.slice(0, max) : null;
}

function randomId() {
  return typeof crypto !== 'undefined' && 'randomUUID' in crypto
    ? crypto.randomUUID()
    : Math.random().toString(36).slice(2);
}

/** Làm sạch dữ liệu từ request/DB thành mảng ExhibitAudio hợp lệ (bỏ mục không có audio_url). */
export function sanitizeAudios(input: unknown): ExhibitAudio[] {
  if (!Array.isArray(input)) return [];
  const out: ExhibitAudio[] = [];
  const seen = new Set<string>();
  for (const raw of input) {
    if (!raw || typeof raw !== 'object') continue;
    const r = raw as Record<string, unknown>;
    const audio_url = str(r.audio_url, 2000);
    if (!audio_url || !/^https?:\/\//i.test(audio_url)) continue;
    let id = str(r.id, 64) || randomId();
    if (seen.has(id)) id = randomId();
    seen.add(id);
    const duration = Number(r.audio_duration);
    out.push({
      id,
      language_code: (str(r.language_code, 10) || 'vi').toLowerCase(),
      voice_code: str(r.voice_code, 120),
      voice_name: str(r.voice_name, 200),
      audio_url,
      audio_duration: Number.isFinite(duration) && duration > 0 ? Math.round(duration) : null,
    });
    if (out.length >= MAX_AUDIOS) break;
  }
  return out;
}

/** Danh sách giọng của hiện vật; nếu cột `audios` trống thì dựng từ các cột cũ. */
export function readItemAudios(item: LegacyAudioFields & { audios?: unknown }): ExhibitAudio[] {
  const list = sanitizeAudios(item.audios);
  if (list.length > 0) return list;
  if (item.audio_url) {
    return [
      {
        id: 'legacy',
        language_code: 'vi',
        voice_code: item.voice_code ?? null,
        voice_name: item.voice_name ?? null,
        audio_url: item.audio_url,
        audio_duration: item.audio_duration ?? null,
      },
    ];
  }
  return [];
}

/** Giá trị cho các cột cũ, lấy từ giọng tiếng Việt đầu tiên (hoặc giọng đầu tiên). */
export function legacyFieldsFromAudios(audios: ExhibitAudio[]) {
  const primary = audios.find((a) => a.language_code === 'vi') || audios[0];
  return {
    audio_url: primary?.audio_url ?? null,
    voice_code: primary?.voice_code ?? null,
    voice_name: primary?.voice_name ?? null,
    audio_duration: primary?.audio_duration ?? null,
  };
}

/**
 * Giọng phù hợp với ngôn ngữ người dùng:
 * - vi: các giọng tiếng Việt
 * - ngôn ngữ khác: giọng đúng ngôn ngữ đó, nếu không có thì giọng tiếng Anh,
 *   nếu vẫn không có thì giọng tiếng Việt (để khách vẫn nghe được thuyết minh)
 */
export function audiosForLocale(audios: ExhibitAudio[], locale: string): ExhibitAudio[] {
  const lang = locale.toLowerCase();
  for (const code of [lang, 'en', 'vi']) {
    const list = audios.filter((a) => a.language_code === code);
    if (list.length > 0) return list;
  }
  return [];
}
