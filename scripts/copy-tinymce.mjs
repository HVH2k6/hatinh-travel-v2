// Chép TinyMCE (bản tự host, giấy phép GPL) vào public/tinymce để trình soạn thảo tải được skins, icons, plugin.
// Chạy tự động sau `npm install` (postinstall). Thư mục đích được tạo lại mỗi lần.
import { cpSync, existsSync, rmSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const src = join(root, 'node_modules', 'tinymce');
const dest = join(root, 'public', 'tinymce');

if (!existsSync(src)) {
  console.warn('[copy-tinymce] Không tìm thấy node_modules/tinymce, bỏ qua.');
  process.exit(0);
}

rmSync(dest, { recursive: true, force: true });
cpSync(src, dest, {
  recursive: true,
  // Bỏ mã nguồn chưa nén / tài liệu, chỉ giữ file trình duyệt cần
  filter: (p) => !/[\\/](README\.md|CHANGELOG\.md|license\.md|package\.json|bower\.json|composer\.json)$/i.test(p) && !/\.d\.ts$/.test(p),
});
console.log('[copy-tinymce] Đã chép TinyMCE vào public/tinymce');
