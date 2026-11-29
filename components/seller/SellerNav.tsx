'use client';

import { BarChart3, Package, Settings, ShoppingBag, Store } from 'lucide-react';
import { Link, usePathname } from '@/i18n/navigation';
import { cn } from '@/lib/utils';

export function SellerNav() {
  const pathname = usePathname();

  const items = [
    { href: '/seller', label: 'Tổng quan', icon: BarChart3, exact: true },
    { href: '/seller/products', label: 'Sản phẩm', icon: Package },
    { href: '/seller/orders', label: 'Đơn hàng', icon: ShoppingBag },
    { href: '/seller/shop', label: 'Cửa hàng', icon: Store },
    { href: '/seller/settings', label: 'Cài đặt', icon: Settings },
  ];

  const isActive = (href: string, exact: boolean = false) => {
    if (exact) return pathname === href;
    return pathname.startsWith(href);
  };

  return (
    <nav className="space-y-1 rounded-xl border border-slate-200 bg-white p-2">
      {items.map(({ href, label, icon: Icon, exact }) => (
        <Link
          key={href}
          href={href}
          className={cn(
            'flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition-colors',
            isActive(href, exact)
              ? 'bg-orange-50 text-orange-700'
              : 'text-slate-600 hover:bg-slate-50 hover:text-slate-900',
          )}
        >
          <Icon className="size-5" aria-hidden="true" />
          {label}
        </Link>
      ))}
    </nav>
  );
}
