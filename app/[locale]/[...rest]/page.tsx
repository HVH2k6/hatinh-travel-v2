import { notFound } from 'next/navigation';

// Mọi đường dẫn không khớp trong /[locale] → hiển thị not-found.tsx có header / footer
export default function CatchAllPage() {
  notFound();
}
