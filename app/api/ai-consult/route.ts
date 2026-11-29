import { NextResponse } from 'next/server';
import OpenAI from 'openai';
import prisma from '@/lib/prisma';
import { getWeatherForecast } from '@/lib/weather';
import { getClientIp, rateLimit } from '@/lib/rate-limit';
import { checkUser } from '@/lib/auth';
import { verifyTurnstile } from '@/lib/turnstile';
import { matchesUnaccent, removeAccents } from '@/lib/unaccent';

const MAX_MESSAGE_LENGTH = 1500;

function formatWeather(weatherData: any, locale: string = 'vi') {
  if (!weatherData || !weatherData.daily) {
    return locale === 'en' ? 'Weather data is currently unavailable.' : 'Không có dữ liệu thời tiết.';
  }

  const daily = weatherData.daily;
  let weatherStr = '';

  for (let i = 0; i < Math.min(3, daily.time.length); i++) {
    const date = daily.time[i];
    const maxTemp = daily.temperature_2m_max[i];
    const minTemp = daily.temperature_2m_min[i];
    const rain = daily.precipitation_sum[i];
    const code = daily.weathercode[i];

    let condition = 'Có mây';
    if (code === 0) condition = locale === 'en' ? 'Clear sky' : 'Trời trong xanh';
    else if (code >= 1 && code <= 3) condition = locale === 'en' ? 'Partly cloudy' : 'Có mây';
    else if (code >= 45 && code <= 48) condition = locale === 'en' ? 'Foggy' : 'Có sương mù';
    else if (code >= 51 && code <= 67) condition = locale === 'en' ? 'Rainy' : 'Trời mưa';
    else if (code >= 80 && code <= 82) condition = locale === 'en' ? 'Heavy rain showers' : 'Mưa rào lớn';
    else if (code >= 95) condition = locale === 'en' ? 'Thunderstorm' : 'Có sấm chớp, mưa bão';

    weatherStr += `- ${locale === 'en' ? 'Date' : 'Ngày'} ${date}: ${condition}, ${minTemp}°C - ${maxTemp}°C, ${locale === 'en' ? 'Rainfall' : 'Lượng mưa'}: ${rain}mm\n`;
  }
  return weatherStr;
}

export async function POST(request: Request) {
  try {
    const userId = await checkUser();
    const limit = userId
      ? rateLimit(`ai:user:${userId}`, 30, 10 * 60 * 1000)
      : rateLimit(`ai:ip:${getClientIp(request)}`, 15, 10 * 60 * 1000);

    if (!limit.ok) {
      return NextResponse.json(
        { success: false, message: `Bạn hỏi hơi nhanh, vui lòng thử lại sau ${limit.retryAfter} giây.` },
        { status: 429, headers: { 'Retry-After': String(limit.retryAfter) } }
      );
    }

    const body = await request.json();
    const {
      message,
      messages: chatHistory = [],
      locale = 'vi',
      turnstileToken,
    } = body;

    // Lấy câu hỏi mới nhất từ message đơn lẻ hoặc từ phần tử cuối của chatHistory
    const latestMessage =
      (typeof message === 'string' && message.trim()) ||
      chatHistory.filter((m: any) => m.role === 'user').pop()?.content ||
      '';

    if (turnstileToken && !(await verifyTurnstile(turnstileToken, getClientIp(request)))) {
      return NextResponse.json(
        { success: false, code: 'captcha_failed', message: 'Không xác minh được bạn là người thật, vui lòng thử lại.' },
        { status: 403 }
      );
    }

    if (!latestMessage) {
      return NextResponse.json({ success: false, message: 'Nội dung câu hỏi không được để trống' }, { status: 400 });
    }

    if (latestMessage.length > MAX_MESSAGE_LENGTH) {
      return NextResponse.json(
        { success: false, message: `Câu hỏi tối đa ${MAX_MESSAGE_LENGTH} ký tự` },
        { status: 400 }
      );
    }

    // 1. Lấy thông tin thời tiết
    const weatherData = await getWeatherForecast();
    const weatherContext = formatWeather(weatherData, locale);

    // 2. Dynamic Retrieval: Lấy danh sách địa điểm phù hợp theo câu hỏi
    const [allAttractions, allSpecialties, allEvents] = await Promise.all([
      prisma.tourist_Attraction.findMany({
        where: { is_active: true },
        include: {
          translations: {
            where: { language_code: { in: [locale, 'vi'] } },
          },
        },
      }),
      prisma.local_Specialty.findMany({
        where: { status: 'active' },
        include: {
          translations: {
            where: { language_code: { in: [locale, 'vi'] } },
          },
        },
      }),
      prisma.event.findMany({
        where: { is_active: true },
        include: {
          translations: {
            where: { language_code: { in: [locale, 'vi'] } },
          },
        },
      }),
    ]);

    // Chuẩn hóa và tính điểm liên quan với câu hỏi
    const scoredAttractions = allAttractions
      .map((a) => {
        const trans = a.translations.find((t) => t.language_code === locale) || a.translations[0];
        const name = trans?.name || '';
        const desc = trans?.description || '';
        let score = 0;
        if (matchesUnaccent(name, latestMessage)) score += 50;
        if (matchesUnaccent(desc, latestMessage)) score += 20;

        // Ưu tiên theo loại hình nếu câu hỏi nhắc tới
        const cleanMsg = removeAccents(latestMessage);
        if (cleanMsg.includes('bien') && matchesUnaccent(name, 'bien')) score += 30;
        if (cleanMsg.includes('chua') && matchesUnaccent(name, 'chua')) score += 30;
        if (cleanMsg.includes('di tich') && (matchesUnaccent(name, 'den') || matchesUnaccent(name, 'khu di tich'))) score += 30;
        if (cleanMsg.includes('nghi duong') && matchesUnaccent(name, 'resort')) score += 30;

        return {
          id: a.id,
          name,
          slug: trans?.slug || a.id,
          image: a.image || '',
          min_price: Number(a.min_price) || 0,
          max_price: Number(a.max_price) || 0,
          desc: desc.substring(0, 180),
          views: a.view_count || 0,
          type: 'attraction',
          link: `/tourist-attractions/${trans?.slug || a.id}`,
          score,
        };
      })
      .sort((a, b) => b.score - a.score || b.views - a.views)
      .slice(0, 6);

    const scoredSpecialties = allSpecialties
      .map((s) => {
        const trans = s.translations.find((t) => t.language_code === locale) || s.translations[0];
        const name = trans?.name || '';
        let score = 0;
        if (matchesUnaccent(name, latestMessage)) score += 50;
        const cleanMsg = removeAccents(latestMessage);
        if (cleanMsg.includes('an') || cleanMsg.includes('am thuc') || cleanMsg.includes('dac san') || cleanMsg.includes('mon')) score += 20;
        return {
          id: s.id,
          name,
          slug: trans?.slug || s.id,
          image: s.image || '',
          price: Number(s.price) || 0,
          type: 'specialty',
          link: `/local-specialty/${trans?.slug || s.id}`,
          score,
        };
      })
      .sort((a, b) => b.score - a.score || b.price - a.price)
      .slice(0, 4);

    // Chuẩn bị ngữ cảnh DB cho LLM
    let dbContext = 'CÁC ĐỊA ĐIỂM DU LỊCH PHÙ HỢP:\n';
    scoredAttractions.forEach((a) => {
      dbContext += `- ${a.name} (Link: ${a.link}): Giá từ ${a.min_price.toLocaleString('vi-VN')}đ đến ${a.max_price.toLocaleString('vi-VN')}đ. Mô tả: ${a.desc}\n`;
    });

    dbContext += '\nĐẶC SẢN NỔI BẬT:\n';
    scoredSpecialties.forEach((s) => {
      dbContext += `- ${s.name} (Link: ${s.link}): Giá khoảng ${s.price.toLocaleString('vi-VN')}đ\n`;
    });

    // Xác định xem người dùng có yêu cầu lập lịch trình hay không
    const cleanLowerMsg = removeAccents(latestMessage);
    const isAskingItinerary =
      cleanLowerMsg.includes('lich trinh') ||
      cleanLowerMsg.includes('ke hoach') ||
      cleanLowerMsg.includes('tour') ||
      cleanLowerMsg.includes('itinerary') ||
      cleanLowerMsg.includes('schedule') ||
      cleanLowerMsg.includes('ngay 1') ||
      cleanLowerMsg.includes('2 ngay') ||
      cleanLowerMsg.includes('3 ngay');

    // Xác định ngôn ngữ phản hồi
    const langInstruction =
      locale === 'en'
        ? 'You MUST reply in fluent English. Format links as markdown [Place Name](/tourist-attractions/slug).'
        : locale === 'ko'
        ? 'You MUST reply in Korean.'
        : locale === 'ja'
        ? 'You MUST reply in Japanese.'
        : 'Bạn hãy trả lời bằng tiếng Việt thân thiện, nhiệt tình. Hãy chèn link markdown cho các địa điểm đề xuất như [Tên địa điểm](link).';

    const systemPrompt = `Bạn là Trợ lý AI Du lịch Hà Tĩnh thông minh, am hiểu sâu sắc về văn hoá, lịch sử và ẩm thực địa phương.
${langInstruction}

THỜI TIẾT DỰ BÁO TẠI HÀ TĨNH:
${weatherContext}

DỮ LIỆU ĐỊA ĐIỂM VÀ ĐẶC SẢN TỪ HỆ THỐNG:
${dbContext}

QUY TẮC TƯ VẤN:
1. Luôn đề xuất dựa trên thông tin thời tiết và dữ liệu địa điểm thực tế ở trên.
2. Nếu thời tiết mưa to hoặc giông bão, cảnh báo du khách và ưu tiên các hoạt động trong nhà, thăm di tích văn hoá hoặc thưởng thức ẩm thực.
3. Khi đề cập đến địa điểm, hãy tạo link markdown trực tiếp ví dụ: [Biển Thiên Cầm](/tourist-attractions/bien-thien-cam).
4. Nếu người dùng hỏi về lập lịch trình, hãy chia theo Ngày 1, Ngày 2, Buổi sáng, Buổi chiều, Buổi tối một cách khoa học và ước tính chi phí.
5. Trả lời rõ ràng, sinh động, dùng bullet points, emoji lịch sự.`;

    let reply = '';
    const recommendedPlaces = scoredAttractions.slice(0, 3).map((a) => ({
      id: a.id,
      name: a.name,
      slug: a.slug,
      image: a.image,
      type: a.type,
      link: a.link,
      price: a.min_price > 0 ? `${a.min_price.toLocaleString('vi-VN')}đ` : 'Miễn phí',
    }));

    // Chuẩn bị payload lịch trình gợi ý nếu có
    let suggestedItinerary: any = null;
    if (isAskingItinerary) {
      suggestedItinerary = {
        title: `Lịch trình khám phá Hà Tĩnh theo gợi ý AI`,
        total_days: cleanLowerMsg.includes('3 ngay') ? 3 : 2,
        places: scoredAttractions.slice(0, 4).map((a, idx) => ({
          attraction_id: a.id,
          name: a.name,
          slug: a.slug,
          day_number: idx < 2 ? 1 : 2,
          order_index: idx % 2,
          link: a.link,
        })),
      };
    }

    // Nếu có cấu hình OPENAI_API_KEY, gọi OpenAI
    const apiKey = process.env.OPENAI_API_KEY?.trim();
    if (apiKey && apiKey.length > 10) {
      const openai = new OpenAI({ apiKey });

      // Lấy tối đa 6 tin nhắn hội thoại gần nhất để giữ ngữ cảnh đa lượt
      const formattedHistory = chatHistory
        .slice(-6)
        .map((m: any) => ({
          role: m.role === 'user' ? ('user' as const) : ('assistant' as const),
          content: m.content || '',
        }))
        .filter((m: any) => m.content);

      if (formattedHistory.length === 0 || formattedHistory[formattedHistory.length - 1].content !== latestMessage) {
        formattedHistory.push({ role: 'user', content: latestMessage });
      }

      const response = await openai.chat.completions.create({
        model: 'gpt-4o-mini',
        messages: [{ role: 'system', content: systemPrompt }, ...formattedHistory],
        temperature: 0.7,
        max_tokens: 900,
      });

      reply = response.choices[0]?.message?.content || '';
    } else {
      // Fallback thông minh khi chưa có API key bên ngoài: tư vấn trực tiếp từ CSDL thực tế
      if (locale === 'en') {
        reply = `Hello! Based on the local database and weather in Ha Tinh, here are top recommendations for you:\n\n` +
          scoredAttractions.slice(0, 3).map((a) => `• **[${a.name}](${a.link})**: ${a.desc}`).join('\n') +
          `\n\n🍽️ **Local Specialties to try:**\n` +
          scoredSpecialties.slice(0, 2).map((s) => `• **[${s.name}](${s.link})**: ~${s.price.toLocaleString('vi-VN')} VND`).join('\n') +
          `\n\n🌤️ **Weather note:**\n${weatherContext}`;
      } else {
        reply = `Chào bạn! Dựa trên thông tin thời tiết và dữ liệu du lịch thực tế tại Hà Tĩnh, mình xin gợi ý:\n\n` +
          scoredAttractions.slice(0, 3).map((a) => `• **[${a.name}](${a.link})**: ${a.desc} (Giá: ${a.min_price > 0 ? a.min_price.toLocaleString('vi-VN') + 'đ' : 'Miễn phí'})`).join('\n') +
          `\n\n🍲 **Đặc sản không thể bỏ qua:**\n` +
          scoredSpecialties.slice(0, 3).map((s) => `• **[${s.name}](${s.link})**: Giá khoảng ${s.price.toLocaleString('vi-VN')}đ`).join('\n') +
          (isAskingItinerary ? `\n\n💡 Bạn có thể bấm nút **"Lập lịch trình ngay"** ở bên dưới để hệ thống tự động sắp xếp các điểm này vào kế hoạch du lịch của bạn!` : '') +
          `\n\n🌤️ **Dự báo thời tiết:**\n${weatherContext}`;
      }
    }

    return NextResponse.json({
      success: true,
      data: reply,
      places: recommendedPlaces,
      suggested_itinerary: suggestedItinerary,
    });
  } catch (error: any) {
    console.error('AI Consult Error:', error);
    return NextResponse.json(
      { success: false, message: error?.message || 'Lỗi khi gọi API AI' },
      { status: 500 }
    );
  }
}
