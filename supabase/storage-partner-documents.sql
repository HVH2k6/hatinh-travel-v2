-- Bucket riêng tư "docs" cho giấy tờ đăng ký đối tác (CCCD, thẻ HDV, đăng ký kinh doanh).
-- Chạy trong Supabase SQL Editor (chạy lại nhiều lần không lỗi). Đường dẫn file: <auth.uid()>/<uuid>.<ext>
-- Tên bucket phải trùng SUPABASE_PARTNER_DOCS_BUCKET trong .env (mặc định "docs").

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'docs',
  'docs',
  false,
  10485760,
  array['image/jpeg', 'image/png', 'image/webp', 'application/pdf']
)
-- Bucket đã tạo sẵn thì giữ nguyên cấu hình hiện có
on conflict (id) do nothing;

-- Xoá chính sách cũ (bản trước dùng bucket 'partner-documents') để tạo lại cho đúng bucket
drop policy if exists "partner docs: owner insert" on storage.objects;
drop policy if exists "partner docs: owner select" on storage.objects;
drop policy if exists "partner docs: owner delete" on storage.objects;

-- Người dùng đã đăng nhập chỉ tải lên / xem / xoá file trong thư mục của chính mình
create policy "partner docs: owner insert"
  on storage.objects for insert to authenticated
  with check (bucket_id = 'docs' and (storage.foldername(name))[1] = auth.uid()::text);

create policy "partner docs: owner select"
  on storage.objects for select to authenticated
  using (bucket_id = 'docs' and (storage.foldername(name))[1] = auth.uid()::text);

create policy "partner docs: owner delete"
  on storage.objects for delete to authenticated
  using (bucket_id = 'docs' and (storage.foldername(name))[1] = auth.uid()::text);

-- Admin xem giấy tờ của người khác bằng SUPABASE_SERVICE_ROLE_KEY (bỏ qua RLS),
-- không cần policy riêng cho admin.
