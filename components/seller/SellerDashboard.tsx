'use client';

import Image from 'next/image';
import { Link } from '@/i18n/navigation';
import { BarChart3, Eye, Package, Star, TrendingUp, Users, ArrowUpRight, Plus } from 'lucide-react';
import { Button } from '@/components/ui/button';

interface DashboardData {
  shop: {
    id: string;
    name: string;
    views: number;
    rating: number;
    totalReviews: number;
    featuredProductsCount: number;
    joinedDate: string;
  };
  products: {
    total: number;
    active: number;
    featured: number;
    outOfStock: number;
    totalViews: number;
  };
  topProducts: Array<{
    id: string;
    name: string;
    image: string;
    views: number;
    price: number;
    isFeatured: boolean;
  }>;
  recentReviews: Array<{
    id: string;
    rating: number;
    comment: string | null;
    createdAt: string;
    user: { username: string; avatar: string | null };
  }>;
  recentOrders: any[];
}

// Khai báo ngoài component để không bị tạo lại mỗi lần render
const StatCard = ({ icon: Icon, label, value, change, color }: any) => (
  <div className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
    <div className="flex items-start justify-between">
      <div>
        <p className="text-sm font-medium text-slate-500">{label}</p>
        <p className="mt-2 text-3xl font-bold text-slate-900">{value}</p>
        {change && (
          <p className="mt-2 flex items-center gap-1 text-sm text-emerald-600">
            <ArrowUpRight className="size-4" />
            {change}
          </p>
        )}
      </div>
      <div className={`rounded-xl p-3 ${color}`}>
        <Icon className="size-6 text-white" />
      </div>
    </div>
  </div>
);

export function SellerDashboard({ data }: { data: DashboardData }) {
  return (
    <div className="space-y-6">
      {/* Welcome */}
      <div className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 className="text-2xl font-bold text-slate-900">Xin chào, {data.shop.name}! 👋</h2>
            <p className="mt-1 text-slate-500">Đây là tổng quan hoạt động cửa hàng của bạn</p>
          </div>
          <Link href="/seller/products/new">
            <Button className="bg-orange-600 hover:bg-orange-700">
              <Plus className="mr-2 size-4" />
              Thêm sản phẩm
            </Button>
          </Link>
        </div>
      </div>

      {/* Stats Grid */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard icon={Eye} label="Lượt xem cửa hàng" value={data.shop.views.toLocaleString()} color="bg-blue-600" />
        <StatCard icon={Package} label="Sản phẩm đang bán" value={data.products.active} color="bg-emerald-600" />
        <StatCard icon={Star} label="Đánh giá trung bình" value={data.shop.rating.toFixed(1)} color="bg-amber-600" />
        <StatCard icon={TrendingUp} label="Sản phẩm nổi bật" value={data.products.featured} color="bg-orange-600" />
      </div>

      {/* Products Overview */}
      <div className="grid gap-4 lg:grid-cols-2">
        {/* Product Stats */}
        <div className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
          <div className="mb-4 flex items-center justify-between">
            <h3 className="text-lg font-bold text-slate-900">Thống kê sản phẩm</h3>
            <Link href="/seller/products" className="text-sm font-medium text-orange-600 hover:underline">
              Xem tất cả
            </Link>
          </div>
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-sm text-slate-600">Tổng sản phẩm</span>
              <span className="font-semibold text-slate-900">{data.products.total}</span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-sm text-slate-600">Đang hoạt động</span>
              <span className="font-semibold text-emerald-600">{data.products.active}</span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-sm text-slate-600">Tạm ẩn</span>
              <span className="font-semibold text-red-600">{data.products.outOfStock}</span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-sm text-slate-600">Tổng lượt xem</span>
              <span className="font-semibold text-slate-900">{data.products.totalViews.toLocaleString()}</span>
            </div>
          </div>
        </div>

        {/* Quick Actions */}
        <div className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
          <h3 className="mb-4 text-lg font-bold text-slate-900">Thao tác nhanh</h3>
          <div className="grid gap-3">
            <Link href="/seller/products/new">
              <Button variant="outline" className="w-full justify-start">
                <Plus className="mr-2 size-4" />
                Thêm sản phẩm mới
              </Button>
            </Link>
            <Link href="/seller/products">
              <Button variant="outline" className="w-full justify-start">
                <Star className="mr-2 size-4" />
                Quản lý nổi bật
              </Button>
            </Link>
            <Link href="/seller/settings">
              <Button variant="outline" className="w-full justify-start">
                <Package className="mr-2 size-4" />
                Cập nhật chính sách
              </Button>
            </Link>
          </div>
        </div>
      </div>

      {/* Top Products */}
      <div className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
        <div className="mb-4 flex items-center justify-between">
          <h3 className="text-lg font-bold text-slate-900">Sản phẩm xem nhiều nhất</h3>
          <Link href="/seller/products" className="text-sm font-medium text-orange-600 hover:underline">
            Xem tất cả
          </Link>
        </div>
        <div className="space-y-3">
          {data.topProducts.length === 0 ? (
            <p className="py-8 text-center text-slate-500">Chưa có sản phẩm</p>
          ) : (
            data.topProducts.map((product, index) => (
              <div key={product.id} className="flex items-center gap-4 rounded-lg border border-slate-100 p-3 hover:bg-slate-50">
                <span className="text-2xl font-bold text-slate-400">#{index + 1}</span>
                <div className="relative size-16 shrink-0 overflow-hidden rounded-lg bg-slate-100">
                  <Image src={product.image} alt={product.name} fill className="object-cover" unoptimized />
                </div>
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-2">
                    <p className="font-semibold text-slate-900 line-clamp-1">{product.name}</p>
                    {product.isFeatured && (
                      <span className="rounded-full bg-orange-100 px-2 py-0.5 text-xs font-bold text-orange-700">Nổi bật</span>
                    )}
                  </div>
                  <p className="text-sm font-medium text-orange-600">{product.price.toLocaleString('vi-VN')}đ</p>
                </div>
                <div className="flex items-center gap-1 text-slate-600">
                  <Eye className="size-4" />
                  <span className="font-medium">{product.views}</span>
                </div>
              </div>
            ))
          )}
        </div>
      </div>

      {/* Recent Reviews */}
      <div className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
        <div className="mb-4 flex items-center justify-between">
          <h3 className="text-lg font-bold text-slate-900">Đánh giá gần đây</h3>
          <span className="text-sm text-slate-500">{data.shop.totalReviews} đánh giá</span>
        </div>
        <div className="space-y-4">
          {data.recentReviews.length === 0 ? (
            <p className="py-8 text-center text-slate-500">Chưa có đánh giá nào</p>
          ) : (
            data.recentReviews.map((review) => (
              <div key={review.id} className="rounded-lg border border-slate-100 p-4">
                <div className="flex items-start gap-3">
                  <div className="size-10 shrink-0 overflow-hidden rounded-full bg-slate-100">
                    {review.user.avatar ? (
                      <Image src={review.user.avatar} alt={review.user.username} width={40} height={40} className="object-cover" unoptimized />
                    ) : (
                      <div className="flex size-full items-center justify-center text-slate-400">
                        <Users className="size-5" />
                      </div>
                    )}
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center justify-between">
                      <p className="font-semibold text-slate-900">{review.user.username}</p>
                      <span className="text-xs text-slate-400">{new Date(review.createdAt).toLocaleDateString('vi-VN')}</span>
                    </div>
                    <div className="mt-1 flex items-center gap-0.5">
                      {Array.from({ length: 5 }).map((_, i) => (
                        <Star key={i} className={`size-4 ${i < review.rating ? 'fill-amber-400 text-amber-400' : 'text-slate-300'}`} />
                      ))}
                    </div>
                    {review.comment && <p className="mt-2 text-sm text-slate-600">{review.comment}</p>}
                  </div>
                </div>
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
}
