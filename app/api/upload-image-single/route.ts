import { NextResponse } from 'next/server';
import { uploadImageToTiktok } from '@/lib/tiktok-upload';

export async function POST(request: Request) {
  try {
    const formData = await request.formData();
    const file = formData.get('image');

    if (!(file instanceof File)) {
      return NextResponse.json({ success: false, message: 'Không nhận được file gửi lên.' }, { status: 400 });
    }

    const result = await uploadImageToTiktok(file, file.name);
    if (!result.success) {
      return NextResponse.json(
        { success: false, message: result.message, ...(result.debug ? { debug: result.debug } : {}) },
        { status: result.status },
      );
    }

    return NextResponse.json({
      success: true,
      fileName: file.name,
      tsFileName: file.name.replace('.png', '.ts'),
      url: result.url,
    });
  } catch (error: any) {
    return NextResponse.json({ success: false, message: `Lỗi hệ thống: ${error.message}` }, { status: 500 });
  }
}
