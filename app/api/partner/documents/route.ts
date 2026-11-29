import { NextResponse } from 'next/server';
import { randomUUID } from 'crypto';
import prisma from '@/lib/prisma';
import { checkAdmin, checkUser, getAccessToken } from '@/lib/auth';
import {
  PARTNER_DOCS_BUCKET,
  PARTNER_DOC_MAX_BYTES,
  PARTNER_DOC_TYPES,
  serviceStorageClient,
  storageClientForUser,
  documentViewUrl,
} from '@/lib/partner-documents';

// POST (multipart, field "file"): tải lên một giấy tờ đối tác → trả về { path, name, type, size }
// Mọi tệp (ảnh & PDF) lưu ở bucket Supabase (PARTNER_DOCS_BUCKET) `<userId>/<uuid>.<ext>`.
export async function POST(request: Request) {
  const userId = await checkUser();
  if (!userId) {
    return NextResponse.json({ success: false, message: 'Vui lòng đăng nhập' }, { status: 401 });
  }

  const form = await request.formData().catch(() => null);
  const file = form?.get('file');
  if (!(file instanceof File)) {
    return NextResponse.json({ success: false, code: 'no_file', message: 'Không nhận được tập tin' }, { status: 400 });
  }

  const ext = PARTNER_DOC_TYPES[file.type];
  if (!ext) {
    return NextResponse.json({ success: false, code: 'bad_type', message: 'Chỉ hỗ trợ JPG, PNG, WEBP hoặc PDF' }, { status: 415 });
  }
  if (file.size > PARTNER_DOC_MAX_BYTES) {
    return NextResponse.json({ success: false, code: 'too_large', message: 'Tập tin vượt quá 10MB' }, { status: 413 });
  }

  const name = file.name.slice(0, 120);

  // Có service role key → upload phía server (user đã được xác thực ở trên, path do server tạo) nên không
  // phụ thuộc chính sách RLS. Không có → dùng token của user, cần chạy supabase/storage-partner-documents.sql.
  const supabase = serviceStorageClient() ?? storageClientForUser(await getAccessToken());
  if (!supabase) {
    return NextResponse.json({ success: false, code: 'storage', message: 'Chưa cấu hình lưu trữ' }, { status: 500 });
  }

  const path = `${userId}/${randomUUID()}.${ext}`;
  const bytes = Buffer.from(await file.arrayBuffer());
  const { error } = await supabase.storage.from(PARTNER_DOCS_BUCKET).upload(path, bytes, {
    contentType: file.type,
    upsert: false,
  });

  if (error) {
    const reason = /row-level security/i.test(error.message)
      ? `bucket "${PARTNER_DOCS_BUCKET}" chưa có policy cho phép upload — chạy supabase/storage-partner-documents.sql hoặc đặt SUPABASE_SERVICE_ROLE_KEY`
      : /bucket not found/i.test(error.message)
        ? `không tìm thấy bucket "${PARTNER_DOCS_BUCKET}"`
        : error.message;
    console.error(`[PartnerDocs] Upload lỗi: ${reason}`, error);
    return NextResponse.json({ success: false, code: 'storage', message: 'Không thể lưu tập tin, vui lòng thử lại' }, { status: 500 });
  }

  return NextResponse.json({
    success: true,
    data: { path, name, type: file.type, size: file.size },
  });
}

// GET ?path=...: chuyển hướng tới link xem giấy tờ — chỉ chủ hồ sơ hoặc admin
export async function GET(request: Request) {
  const userId = await checkUser();
  if (!userId) {
    return NextResponse.json({ success: false, message: 'Vui lòng đăng nhập' }, { status: 401 });
  }

  const path = new URL(request.url).searchParams.get('path') || '';
  const ownerId = path.split('/')[0];
  const isOwner = ownerId === userId;
  if (!isOwner && !(await checkAdmin())) {
    return NextResponse.json({ success: false, message: 'Không có quyền' }, { status: 403 });
  }

  // Đường dẫn phải thực sự thuộc một hồ sơ đã nộp (không cho dò file tuỳ ý trong bucket)
  const linked = await prisma.seller_Application.findFirst({
    where: { user_id: ownerId, documents: { array_contains: [{ path }] } },
    select: { id: true },
  });
  if (!linked && !isOwner) {
    return NextResponse.json({ success: false, message: 'Không tìm thấy' }, { status: 404 });
  }

  // Ảnh TikTok cũ → CDN (đã kiểm tra host); tệp Supabase → link public cố định của bucket
  const url = documentViewUrl(path);
  if (!url) {
    return NextResponse.json({ success: false, message: 'Không tìm thấy' }, { status: 404 });
  }
  return NextResponse.redirect(url);
}
