'use client';

import { useState } from 'react';
import Image from 'next/image';
import { BarChart3, Eye, Package, Star, TrendingUp, Users } from 'lucide-react';
import { Link } from '@/i18n/navigation';

interface SellerStatsData {
  shop: {
    id: string;
    views: number;
    rating: number;
    total_reviews: number;
    created_at: string;
  };
  products: {
    total: number;
    active: number;
    featured: number;
    total_views: number;
  };
  top_viewed_products: Array<{
    id: string;
    name: string;
    image: string;
    views: number;
    price: number;
  }>;
  recent_reviews: Array<{
    id: string;
    rating: number;
    comment: string | null;
    created_at: string;
    user: {
      username: string;
      avatar: string | null;
    };
  }>;
}

interface SellerStatsClientProps {
  initialData: SellerStatsData;
}

// Khai báo ngoài component để không bị tạo lại mỗi lần render
const StatCard = ({ icon: Icon, label, value, color }: { icon: any; label: string; value: string | number; color: string }) => (
  <div className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
    <div className="flex items-center gap-3">
      <div className={`flex size-12 items-center justify-center rounded-xl ${color}`}>
        <Icon className="size-6 text-white" />
      </div>
      <div>
        <p className="text-sm text-slate-500">{label}</p>
        <p className="text-2xl font-bold text-slate-900">{value}</p>
      </div>
    </div>
  </div>
);

export function SellerStatsClient({ initialData }: SellerStatsClientProps) {
  const [data] = useState(initialData);

  return (
    <div className="space-y-6">
      {/* Header */}
      <div>
        <h1 className="text-3xl font-bold text-slate-900">Thống kê cửa hàng</h1>
        <p className="mt-1 text-slate-500">Tổng quan hiệu suất kinh doanh của bạn</p>
      </div>

      {/* Stats Grid */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard icon={Eye} label="Lượt xem cửa hàng" value={data.shop.views.toLocaleString()} color="bg-blue-600" />
        <StatCard icon={Package} label="Sản phẩm đang bán" value={data.products.active} color="bg-emerald-600" />
        <StatCard icon={Star} label="Đánh giá trung bình" value={data.shop.rating.toFixed(1)} color="bg-amber-600" />
        <StatCard icon={TrendingUp} label="Sản phẩm nổi bật" value={data.products.featured} color="bg-orange-600" />
      </div>

      {/* Additional Stats */}
      <div className="grid gap-4 sm:grid-cols-2">
        <div className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
          <div className="flex items-center gap-2 text-slate-700">
            <BarChart3 className="size-5" />
            <span className="font-semibold">Tổng lượt xem sản phẩm</span>
          </div>
          <p className="mt-2 text-3xl font-bold text-slate-900">{data.products.total_views.toLocaleString()}</p>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
          <div className="flex items-center gap-2 text-slate-700">
            <Users className="size-5" />
            <span className="font-semibold">Số đánh giá</span>
          </div>
          <p className="mt-2 text-3xl font-bold text-slate-900">{data.shop.total_reviews}</p>
        </div>
      </div>

      {/* Top Viewed Products */}
      <div className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
        <h2 className="text-xl font-bold text-slate-900">Sản phẩm xem nhiều nhất</h2>
        <div className="mt-4 space-y-3">
          {data.top_viewed_products.length === 0 ? (
            <p className="text-center text-slate-500 py-8">Chưa có dữ liệu</p>
          ) : (
            data.top_viewed_products.map((product, index) => (
              <div key={product.id} className="flex items-center gap-4 rounded-lg border border-slate-100 p-3 hover:bg-slate-50">
                <span className="text-2xl font-bold text-slate-400">#{index + 1}</span>
                <div className="relative size-16 shrink-0 overflow-hidden rounded-lg bg-slate-100">
                  <Image src={product.image} alt={product.name} fill className="object-cover" unoptimized />
                </div>
                <div className="min-w-0 flex-1">
                  <p className="font-semibold text-slate-900 line-clamp-1">{product.name}</p>
                  <p className="text-sm text-orange-600 font-medium">{product.price.toLocaleString('vi-VN')}đ</p>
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
        <h2 className="text-xl font-bold text-slate-900">Đánh giá gần đây</h2>
        <div className="mt-4 space-y-4">
          {data.recent_reviews.length === 0 ? (
            <p className="text-center text-slate-500 py-8">Chưa có đánh giá nào</p>
          ) : (
            data.recent_reviews.map((review) => (
              <div key={review.id} className="rounded-lg border border-slate-100 p-4">
                <div className="flex items-start justify-between gap-3">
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
                      <p className="font-semibold text-slate-900">{review.user.username}</p>
                      <div className="mt-1 flex items-center gap-0.5">
                        {Array.from({ length: 5 }).map((_, i) => (
                          <Star key={i} className={`size-4 ${i < review.rating ? 'fill-amber-400 text-amber-400' : 'text-slate-300'}`} />
                        ))}
                      </div>
                      {review.comment && <p className="mt-2 text-sm text-slate-600">{review.comment}</p>}
                    </div>
                  </div>
                  <span className="shrink-0 text-xs text-slate-400">{new Date(review.created_at).toLocaleDateString('vi-VN')}</span>
                </div>
              </div>
            ))
          )}
        </div>
      </div>

      {/* Quick Actions */}
      <div className="flex gap-3">
        <Link href="/account/services" className="rounded-xl border border-slate-200 bg-white px-6 py-3 font-semibold text-slate-700 hover:bg-slate-50">
          Quản lý sản phẩm
        </Link>
        <Link href="/account/seller-stats/policies" className="rounded-xl bg-orange-600 px-6 py-3 font-semibold text-white hover:bg-orange-700">
          Cập nhật chính sách
        </Link>
      </div>
    </div>
  );
}
