import { NextResponse } from 'next/server';
import { isUuid } from '@/lib/favorites';
import { getRatingBreakdown, isReviewType } from '@/lib/reviews';

// Điểm trung bình + phân bố sao của một đối tượng
export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const type = searchParams.get('type');
  const id = searchParams.get('id');
  if (!isReviewType(type) || !isUuid(id)) {
    return NextResponse.json({ success: false }, { status: 400 });
  }
  return NextResponse.json({ success: true, data: await getRatingBreakdown(type, id) });
}
