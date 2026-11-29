'use client';

import { useEffect, useState } from 'react';
import Image from 'next/image';
import { useLocale } from 'next-intl';
import { MapPin, Phone, Star, Store, Loader2 } from 'lucide-react';
import { Link } from '@/i18n/navigation';
import { Button } from '@/components/ui/button';

interface Product {
  id: string;
  name: string;
  slug: string;
  price: number;
  image: string;
  unit: string;
  shop: {
    id: string;
    name: string;
    slug: string;
    logo_url: string | null;
    phone_number: string | null;
    zalo_link: string | null;
    rating: number;
    location: {
      ward_name: string;
      district: string;
    };
  };
}

interface WhereToBuySectionProps {
  specialtyId: string;
  specialtyName: string;
}

export function WhereToBuySection({ specialtyId, specialtyName }: WhereToBuySectionProps) {
  const locale = useLocale();
  const [products, setProducts] = useState<Product[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const fetchProducts = async () => {
      try {
        const res = await fetch(`/api/local-specialties/${specialtyId}/products?lang=${locale}&limit=6`);
        const data = await res.json();
        if (data.success) {
          setProducts(data.data);
        }
      } catch (error) {
        console.error('Error fetching products:', error);
      } finally {
        setLoading(false);
      }
    };

    fetchProducts();
  }, [specialtyId, locale]);

  if (loading) {
    return (
      <div className="flex items-center justify-center py-12">
        <Loader2 className="size-6 animate-spin text-orange-600" />
      </div>
    );
  }

  if (products.length === 0) {
    return (
      <div className="rounded-xl border border-slate-200 bg-slate-50 p-8 text-center">
        <Store className="mx-auto size-12 text-slate-400" />
        <p className="mt-3 text-slate-600">Chưa có cửa hàng nào bán sản phẩm này</p>
      </div>
    );
  }

  const handleContact = (shop: Product['shop']) => {
    if (shop.zalo_link) {
      window.open(shop.zalo_link, '_blank');
    } else if (shop.phone_number) {
      window.location.href = `tel:${shop.phone_number}`;
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <h2 className="text-2xl font-bold text-slate-900">Mua ở đâu?</h2>
        <p className="text-sm text-slate-500">{products.length} cửa hàng</p>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {products.map((product) => (
          <div key={product.id} className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm transition-shadow hover:shadow-md">
            {/* Product Image */}
            <div className="relative h-48 bg-slate-100">
              <Image src={product.image} alt={product.name} fill className="object-cover" unoptimized />
            </div>

            <div className="p-4 space-y-3">
              {/* Product Info */}
              <div>
                <h3 className="font-semibold text-slate-900 line-clamp-1">{product.name}</h3>
                <p className="text-lg font-bold text-orange-600">
                  {product.price.toLocaleString('vi-VN')}đ
                  {product.unit && <span className="text-sm text-slate-500">/{product.unit}</span>}
                </p>
              </div>

              {/* Shop Info */}
              <div className="border-t pt-3">
                <Link href={`/market/${product.shop.slug}`} className="flex items-start gap-2 group">
                  {product.shop.logo_url ? (
                    <div className="relative size-10 shrink-0 overflow-hidden rounded-lg">
                      <Image src={product.shop.logo_url} alt={product.shop.name} fill className="object-cover" unoptimized />
                    </div>
                  ) : (
                    <div className="flex size-10 shrink-0 items-center justify-center rounded-lg bg-orange-100">
                      <Store className="size-5 text-orange-600" />
                    </div>
                  )}
                  <div className="min-w-0 flex-1">
                    <p className="font-medium text-slate-900 group-hover:text-orange-600 line-clamp-1">{product.shop.name}</p>
                    <div className="flex items-center gap-2 text-xs text-slate-500">
                      {product.shop.rating > 0 && (
                        <span className="flex items-center gap-0.5">
                          <Star className="size-3 fill-amber-400 text-amber-400" />
                          {product.shop.rating.toFixed(1)}
                        </span>
                      )}
                      {product.shop.location.district && (
                        <span className="flex items-center gap-0.5">
                          <MapPin className="size-3" />
                          {product.shop.location.district}
                        </span>
                      )}
                    </div>
                  </div>
                </Link>
              </div>

              {/* Contact Button */}
              <Button
                onClick={() => handleContact(product.shop)}
                disabled={!product.shop.zalo_link && !product.shop.phone_number}
                className="w-full bg-orange-600 hover:bg-orange-700"
              >
                {product.shop.zalo_link ? (
                  <>
                    <Image src="/icons/zalo.svg" alt="Zalo" width={16} height={16} className="mr-2" />
                    Đặt qua Zalo
                  </>
                ) : (
                  <>
                    <Phone className="mr-2 size-4" />
                    Gọi cửa hàng
                  </>
                )}
              </Button>
            </div>
          </div>
        ))}
      </div>

      {products.length >= 6 && (
        <div className="text-center">
          <Link href={`/market?specialty=${specialtyId}`} className="inline-block text-sm font-medium text-orange-600 hover:underline">
            Xem thêm cửa hàng bán {specialtyName} →
          </Link>
        </div>
      )}
    </div>
  );
}
