import { compactLd } from '@/lib/seo';

// Nhúng dữ liệu có cấu trúc (schema.org) vào trang. Escape "<" để nội dung không thể đóng thẻ <script>.
export function JsonLd({ data }: { data: object | object[] }) {
  const json = JSON.stringify(compactLd(data)).replace(/</g, '\\u003c');
  return <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: json }} />;
}
