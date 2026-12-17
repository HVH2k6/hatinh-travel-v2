import type { Metadata } from 'next';
import { ProductEditorForm, EMPTY_PRODUCT } from '@/components/seller/ProductEditorForm';
import { getUnitOptions } from '@/lib/seller/units';

export const metadata: Metadata = {
  title: 'Thêm sản phẩm',
  robots: { index: false },
};

// Quyền người bán đã được kiểm tra ở app/[locale]/seller/layout.tsx
export default async function NewProductPage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  const units = await getUnitOptions(locale);
  return <ProductEditorForm mode="create" initial={EMPTY_PRODUCT} units={units} />;
}
