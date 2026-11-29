import { NextResponse } from 'next/server';
import { generateVbeeAudio, VBEE_VOICES } from '@/lib/vbee';
import { checkAdmin } from '@/lib/auth';
import { persistAudioToSupabase } from '@/lib/audio-storage';

/**
 * GET: Lấy danh sách các giọng đọc hỗ trợ của Vbee
 */
export async function GET() {
  return NextResponse.json({
    success: true,
    voices: VBEE_VOICES,
  });
}

/**
 * POST: Tạo âm thanh thuyết minh từ văn bản qua Vbee TTS và lưu vĩnh viễn trên Supabase Storage
 */
export async function POST(request: Request) {
  try {
    const isAdmin = await checkAdmin();
    if (!isAdmin) {
      return NextResponse.json(
        { success: false, message: 'Bạn không có quyền thực hiện thao tác này' },
        { status: 403 }
      );
    }

    const body = await request.json();
    const { text, voiceCode, speed } = body;

    if (!text || typeof text !== 'string') {
      return NextResponse.json(
        { success: false, message: 'Nội dung văn bản (text) là bắt buộc' },
        { status: 400 }
      );
    }

    const result = await generateVbeeAudio({
      text,
      voiceCode,
      speed: Number(speed) || 1.0,
    });

    if (!result.success) {
      return NextResponse.json(
        { success: false, message: result.error || 'Tạo giọng đọc thất bại' },
        { status: 500 }
      );
    }

    // Tự động tải file MP3 từ Vbee và lưu trữ vĩnh viễn trên Supabase Storage (bucket 'audios')
    let permanentAudioUrl = result.audioUrl;
    if (result.audioUrl) {
      permanentAudioUrl = await persistAudioToSupabase(result.audioUrl, 'exhibit-voice');
    }

    return NextResponse.json({
      success: true,
      audioUrl: permanentAudioUrl,
      originalVbeeUrl: result.audioUrl,
      duration: result.duration,
      requestId: result.requestId,
    });
  } catch (error: any) {
    console.error('API Admin Vbee TTS Error:', error);
    return NextResponse.json(
      { success: false, message: error?.message || 'Lỗi máy chủ nội bộ' },
      { status: 500 }
    );
  }
}
