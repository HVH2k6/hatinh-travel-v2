import { getRequestConfig } from 'next-intl/server';
import { routing } from './navigation';

type Messages = Record<string, unknown>;

// Gộp sâu: khoá có ở `override` thắng, khoá thiếu lấy từ `base`
function deepMerge(base: Messages, override: Messages): Messages {
  const result: Messages = { ...base };
  for (const [key, value] of Object.entries(override)) {
    const baseValue = result[key];
    result[key] =
      value && typeof value === 'object' && !Array.isArray(value) && baseValue && typeof baseValue === 'object'
        ? deepMerge(baseValue as Messages, value as Messages)
        : value;
  }
  return result;
}

async function loadMessages(locale: string): Promise<Messages> {
  return (await import(`@/messages/${locale}.json`)).default;
}

export default getRequestConfig(async ({ requestLocale }) => {
  let locale = await requestLocale;

  // Đảm bảo locale hợp lệ, nếu không thì dùng mặc định
  if (!locale || !routing.locales.includes(locale as any)) {
    locale = routing.defaultLocale;
  }

  // Bản dịch thiếu khoá: ngoại ngữ dự phòng sang tiếng Anh, rồi tiếng Việt
  const vi = await loadMessages('vi');
  let messages = vi;
  if (locale !== 'vi') {
    messages = deepMerge(vi, await loadMessages('en'));
    if (locale !== 'en') messages = deepMerge(messages, await loadMessages(locale));
  }

  return { locale, messages };
});
