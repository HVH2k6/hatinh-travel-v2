'use client';

import { useEffect, useState } from 'react';
import { useLocale } from 'next-intl';
import { Search, SlidersHorizontal, Loader2 } from 'lucide-react';
import { Input } from '@/components/ui/input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import ProductList from '../product/product-list';
import { IGetShopProductsResponse } from '@/interface/IProduct';

interface ShopProductsProps {
  shopSlug: string;
  initialProducts: IGetShopProductsResponse;
}

export function ShopProducts({ shopSlug, initialProducts }: ShopProductsProps) {
  const locale = useLocale();
  const [products, setProducts] = useState(initialProducts);
  const [loading, setLoading] = useState(false);
  const [search, setSearch] = useState('');
  const [sortBy, setSortBy] = useState('newest');
  const [page, setPage] = useState(1);

  // Debounced search
  useEffect(() => {
    const timer = setTimeout(() => {
      if (search !== '' || sortBy !== 'newest') {
        fetchProducts(1, search, sortBy);
      }
    }, 500);

    return () => clearTimeout(timer);
  }, [search, sortBy]);

  const fetchProducts = async (pageNum: number, searchQuery: string, sort: string) => {
    setLoading(true);
    try {
      const params = new URLSearchParams({
        lang: locale,
        page: String(pageNum),
        limit: '12',
        ...(searchQuery && { search: searchQuery }),
        ...(sort && { sort }),
      });

      const res = await fetch(`/api/shops/${shopSlug}/products?${params}`);
      const data = await res.json();

      if (data.success) {
        setProducts(data);
        setPage(pageNum);
      }
    } catch (error) {
      console.error('Error fetching products:', error);
    } finally {
      setLoading(false);
    }
  };

  const handlePageChange = (newPage: number) => {
    fetchProducts(newPage, search, sortBy);
    window.scrollTo({ top: 400, behavior: 'smooth' });
  };

  const sortOptions = [
    { value: 'newest', label: 'Mới nhất' },
    { value: 'oldest', label: 'Cũ nhất' },
    { value: 'price_asc', label: 'Giá thấp → cao' },
    { value: 'price_desc', label: 'Giá cao → thấp' },
    { value: 'popular', label: 'Phổ biến nhất' },
    { value: 'featured', label: 'Nổi bật' },
  ];

  return (
    <div className="space-y-6">
      {/* Search & Sort Bar */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        {/* Search */}
        <div className="relative flex-1 max-w-md">
          <Search className="absolute left-3 top-1/2 size-4 -translate-y-1/2 text-slate-400" />
          <Input
            type="text"
            placeholder="Tìm kiếm sản phẩm..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="pl-10"
          />
        </div>

        {/* Sort */}
        <div className="flex items-center gap-2">
          <SlidersHorizontal className="size-4 text-slate-500" />
          <Select value={sortBy} onValueChange={setSortBy}>
            <SelectTrigger className="w-48">
              <SelectValue placeholder="Sắp xếp" />
            </SelectTrigger>
            <SelectContent>
              {sortOptions.map((option) => (
                <SelectItem key={option.value} value={option.value}>
                  {option.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      </div>

      {/* Results count */}
      <div className="flex items-center justify-between text-sm text-slate-600">
        <p>
          Hiển thị <span className="font-semibold">{products.data?.from || 0}</span> -{' '}
          <span className="font-semibold">{products.data?.to || 0}</span> trong tổng số{' '}
          <span className="font-semibold">{products.data?.total || 0}</span> sản phẩm
        </p>
      </div>

      {/* Loading overlay */}
      {loading && (
        <div className="flex items-center justify-center py-12">
          <Loader2 className="size-6 animate-spin text-orange-600" />
        </div>
      )}

      {/* Products Grid */}
      {!loading && <ProductList products={products.data?.data || []} />}

      {/* Pagination */}
      {products.data && products.data.last_page > 1 && (
        <div className="flex items-center justify-center gap-2 pt-6">
          <button
            onClick={() => handlePageChange(page - 1)}
            disabled={page === 1 || loading}
            className="rounded-lg border border-slate-200 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-50 disabled:cursor-not-allowed"
          >
            Trước
          </button>

          {/* Page numbers */}
          <div className="flex items-center gap-1">
            {Array.from({ length: Math.min(5, products.data.last_page) }, (_, i) => {
              const pageNum = i + 1;
              return (
                <button
                  key={pageNum}
                  onClick={() => handlePageChange(pageNum)}
                  disabled={loading}
                  className={`size-10 rounded-lg text-sm font-medium transition-colors ${
                    page === pageNum
                      ? 'bg-orange-600 text-white'
                      : 'border border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                  } disabled:opacity-50 disabled:cursor-not-allowed`}
                >
                  {pageNum}
                </button>
              );
            })}
            {products.data.last_page > 5 && <span className="px-2 text-slate-400">...</span>}
          </div>

          <button
            onClick={() => handlePageChange(page + 1)}
            disabled={page === products.data.last_page || loading}
            className="rounded-lg border border-slate-200 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-50 disabled:cursor-not-allowed"
          >
            Sau
          </button>
        </div>
      )}

      {/* Empty state */}
      {!loading && (!products.data?.data || products.data.data.length === 0) && (
        <div className="rounded-xl border border-slate-200 bg-slate-50 p-12 text-center">
          <p className="text-slate-600">
            {search ? `Không tìm thấy sản phẩm nào với từ khóa "${search}"` : 'Chưa có sản phẩm nào'}
          </p>
        </div>
      )}
    </div>
  );
}
