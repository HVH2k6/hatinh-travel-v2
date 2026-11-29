/**
 * Service tích hợp Vbee AIVoice API (https://vbee.vn)
 * Hỗ trợ chuyển văn bản thuyết minh di tích / hiện vật thành giọng nói tự nhiên
 */

export interface VbeeVoice {
  code: string;
  name: string;
  gender: 'female' | 'male';
  language: string;
  region?: 'Bắc' | 'Trung' | 'Nam';
  description?: string;
}

// Danh sách các giọng đọc tiêu biểu đã được kiểm chứng hoạt động trên Vbee AIVoice
export const VBEE_VOICES: VbeeVoice[] = [
  // Miền Trung (Đặc biệt phù hợp thuyết minh di tích Hà Tĩnh / Miền Trung)
  {
    code: 'hue_male_duyphuong_full_48k-fhg',
    language: 'vi',
    name: 'Duy Phương',
    gender: 'male',
    region: 'Trung',
    description: 'Nam Huế/Miền Trung - Đậm chất văn hoá, cổ kính, rất hợp di tích',
  },
  {
    code: 'hue_female_huonggiang_full_48k-fhg',
    language: 'vi',
    name: 'Hương Giang',
    gender: 'female',
    region: 'Trung',
    description: 'Nữ Huế/Miền Trung - Dịu dàng, da diết',
  },

  // Miền Bắc
  {
    code: 'hn_female_ngochuyen_full_48k-fhg',
    language: 'vi',
    name: 'Ngọc Huyền',
    gender: 'female',
    region: 'Bắc',
    description: 'Nữ Hà Nội - Truyền cảm, chuẩn phát thanh',
  },
  {
    code: 'hn_male_manhdung_full_24k-st',
    language: 'vi',
    name: 'Mạnh Dũng',
    gender: 'male',
    region: 'Bắc',
    description: 'Nam Hà Nội - Trầm ấm, trang trọng',
  },

  // Miền Nam
  {
    code: 'sg_female_thaotrinh_full_48k-fhg',
    language: 'vi',
    name: 'Thảo Trinh',
    gender: 'female',
    region: 'Nam',
    description: 'Nữ Sài Gòn - Ngọt ngào, truyền cảm',
  },
  {
    code: 'sg_male_minhhoang_full_48k-fhg',
    language: 'vi',
    name: 'Minh Hoàng',
    gender: 'male',
    region: 'Nam',
    description: 'Nam Sài Gòn - Rõ ràng, dứt khoát',
  },

  // Tiếng Anh
  { code: 'bm_lewis', language: 'en', name: 'Lewis', gender: 'male', description: 'American English (Echo)' },
  { code: 'af_heart', language: 'en', name: 'Heart', gender: 'female', description: 'American English (Heart)' },
];

export interface GenerateVoiceOptions {
  text: string;
  voiceCode?: string;
  speed?: number; // 0.8 đến 1.2, mặc định 1.0
  format?: 'mp3' | 'wav';
}

export interface GenerateVoiceResult {
  success: boolean;
  audioUrl?: string;
  requestId?: string;
  duration?: number;
  error?: string;
}

/**
 * Tạo file âm thanh thuyết minh từ văn bản sử dụng Vbee TTS API v1
 */
export async function generateVbeeAudio(options: GenerateVoiceOptions): Promise<GenerateVoiceResult> {
  const rawAppId = process.env.VBEE_APP_ID || '';
  const rawToken = process.env.VBEE_TOKEN || '';

  const appId = rawAppId.trim().replace(/^["']|["']$/g, '');
  const token = rawToken.trim().replace(/^["']|["']$/g, '');

  if (!appId || !token) {
    return {
      success: false,
      error: 'Chưa cấu hình VBEE_APP_ID hoặc VBEE_TOKEN trong biến môi trường (.env)',
    };
  }

  const {
    text,
    voiceCode = 'hue_male_duyphuong_full_48k-fhg',
    speed = 1.0,
    format = 'mp3',
  } = options;

  if (!text || text.trim().length === 0) {
    return { success: false, error: 'Nội dung văn bản không được để trống' };
  }

  try {
    const callbackUrl =
      process.env.VBEE_CALLBACK_URL ||
      (process.env.NEXT_PUBLIC_SITE_URL ? `${process.env.NEXT_PUBLIC_SITE_URL}/api/webhooks/vbee` : 'https://example.com/api/webhooks/vbee');

    // Gọi API Vbee v1 tạo yêu cầu chuyển văn bản thành giọng nói (mode async)
    const response = await fetch('https://api.vbee.vn/v1/tts', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
        'app-id': appId,
      },
      body: JSON.stringify({
        text: text.trim(),
        voiceCode: voiceCode,
        speed: typeof speed === 'number' ? speed : parseFloat(String(speed)) || 1.0,
        audioType: format,
        mode: 'async',
        webhookUrl: callbackUrl,
      }),
    });

    if (!response.ok) {
      const errBody = await response.text();
      return {
        success: false,
        error: `Lỗi kết nối Vbee API (${response.status}): ${errBody}`,
      };
    }

    const data = await response.json();
    const requestId = data.requestId || data.request_id || data.id;

    if (!requestId) {
      // Nếu Vbee trả thẳng audioLink trong response
      if (data.audioLink || data.audio_link) {
        return {
          success: true,
          audioUrl: data.audioLink || data.audio_link,
        };
      }
      return {
        success: false,
        error: 'Vbee không trả về requestId hợp lệ',
      };
    }

    // Polling kiểm tra trạng thái chuyển đổi (tối đa 30 lần, mỗi lần cách 1.5s)
    let attempts = 0;
    const maxAttempts = 30;

    while (attempts < maxAttempts) {
      await new Promise((resolve) => setTimeout(resolve, 1500));
      attempts++;

      const checkRes = await fetch(`https://api.vbee.vn/v1/tts/requests/${requestId}`, {
        headers: {
          Authorization: `Bearer ${token}`,
          'app-id': appId,
        },
      });

      if (!checkRes.ok) continue;

      const checkData = await checkRes.json();
      const status = checkData.status ? String(checkData.status).toLowerCase() : '';
      const audioUrl = checkData.audioLink || checkData.audio_link || checkData.result?.audioLink;

      // Chỉ trả về khi status hoàn tất (COMPLETED hoặc SUCCESS) để đảm bảo file audio đã render xong
      if (status === 'success' || status === 'completed') {
        if (audioUrl) {
          return {
            success: true,
            audioUrl,
            requestId,
            duration: checkData.duration || checkData.result?.duration,
          };
        }
      }

      if (status === 'failed' || status === 'error') {
        return {
          success: false,
          error: checkData.message || 'Xử lý âm thanh tại Vbee thất bại',
        };
      }
    }

    return {
      success: false,
      error: 'Quá thời gian chờ xử lý âm thanh từ Vbee (Timeout)',
    };
  } catch (error: any) {
    console.error('Vbee TTS Error:', error);
    return {
      success: false,
      error: error?.message || 'Lỗi hệ thống khi gọi Vbee TTS',
    };
  }
}
