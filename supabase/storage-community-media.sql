-- Ảnh / video bài viết cộng đồng (Phase 9) trong bucket "images" (công khai).
-- Chạy trong Supabase SQL Editor (chạy lại nhiều lần không lỗi). Đường dẫn: community/<auth.uid()>/<uuid>.<ext>
-- Tên bucket phải trùng COMMUNITY_MEDIA_BUCKET trong .env (mặc định "images").
-- Video tối đa = file_size_limit của bucket (bucket "images" hiện là 10MB) và COMMUNITY_VIDEO_MAX_MB.

drop policy if exists "community media: owner insert" on storage.objects;
drop policy if exists "community media: owner delete" on storage.objects;

-- Người dùng đã đăng nhập chỉ tải lên / xoá file trong thư mục community/<uid>/ của mình.
-- Bucket công khai nên xem ảnh không cần policy select.
create policy "community media: owner insert"
  on storage.objects for insert to authenticated
  with check (
    bucket_id = 'images'
    and (storage.foldername(name))[1] = 'community'
    and (storage.foldername(name))[2] = auth.uid()::text
  );

create policy "community media: owner delete"
  on storage.objects for delete to authenticated
  using (
    bucket_id = 'images'
    and (storage.foldername(name))[1] = 'community'
    and (storage.foldername(name))[2] = auth.uid()::text
  );
