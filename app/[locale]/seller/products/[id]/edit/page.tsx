import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { ProductEditorForm } from '@/components/seller/ProductEditorForm';
import { checkSeller } from '@/lib/seller/auth';
import { findOwnProduct } from '@/lib/seller/products';
import { getUnitOptions } from '@/lib/seller/units';

export const metadata: Metadata = {
  title: 'Sửa sản phẩm',
  robots: { index: false },
};

export default async function EditProductPage({ params }: { params: Promise<{ locale: string; id: string }> }) {
  const { locale, id } = await params;
  const { shop } = await checkSeller();
  if (!shop) notFound();

  const [product, units] = await Promise.all([findOwnProduct(shop.id, id), getUnitOptions(locale)]);
  if (!product) notFound();

  const vi = product.translations.find((t) => t.language_code === 'vi') ?? product.translations[0];
  const listImage = Array.isArray(product.list_image) ? (product.list_image as unknown[]).filter((u): u is string => typeof u === 'string') : [];
  const gallery = Array.from(new Set([product.image, ...listImage].filter(Boolean)));

  return (
    <ProductEditorForm
      mode="edit"
      productId={product.id}
      units={units}
      initial={{
        name: vi?.name ?? '',
        description: vi?.description ?? '',
        price: String(Number(product.price)),
        unit_id: product.unit_id ?? '',
        image: product.image,
        gallery,
        status: product.status === 'inactive' ? 'inactive' : 'active',
        is_featured: !!product.is_featured,
      }}
    />
  );
}
