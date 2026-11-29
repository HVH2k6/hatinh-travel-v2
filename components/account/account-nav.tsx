'use client';

import { Building2, CalendarCheck, FileText, Gift, Heart, KeyRound, LogOut, MessageSquareText, ShoppingBag, Store, UserRound } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { Link, usePathname } from '@/i18n/navigation';
import { useAuth } from '@/providers/auth-provider';
import { cn } from '@/lib/utils';

export function AccountNav({ showServices = false, showSeller = false }: { showServices?: boolean; showSeller?: boolean }) {
  const t = useTranslations('account');
  const pathname = usePathname();
  const { logout } = useAuth();

  const items = [
    { href: '/account', label: t('nav_profile'), icon: UserRound },
    { href: '/account/posts', label: t('nav_posts'), icon: FileText },
    { href: '/account/bookings', label: t('nav_bookings'), icon: CalendarCheck },
    ...(showServices ? [{ href: '/account/services', label: t('nav_services'), icon: Building2 }] : []),
    ...(showSeller ? [{ href: '/seller', label: 'Cửa hàng của tôi', icon: ShoppingBag }] : []),
    { href: '/account/saved', label: t('nav_saved'), icon: Heart },
    { href: '/account/rewards', label: t('nav_rewards'), icon: Gift },
    { href: '/account/reviews', label: t('nav_reviews'), icon: MessageSquareText },
    { href: '/account/partner', label: t('nav_partner'), icon: Store },
    { href: '/account/security', label: t('nav_security'), icon: KeyRound },
  ];

  const itemClass = 'flex h-10 shrink-0 items-center gap-2.5 rounded-md px-3 text-sm font-medium transition-colors';

  return (
    // Điện thoại: thanh ngang cuộn được · máy tính: cột dọc
    <nav aria-label={t('title')} className="flex gap-1 overflow-x-auto rounded-xl border border-slate-200 bg-white p-2 lg:flex-col lg:overflow-visible">
      {items.map(({ href, label, icon: Icon }) => {
        // Trang con (vd. /account/services/[id]) vẫn làm sáng mục cha
        const active = pathname === href || (href !== '/account' && pathname.startsWith(`${href}/`));
        return (
          <Link
            key={href}
            href={href}
            aria-current={active ? 'page' : undefined}
            className={cn(itemClass, active ? 'bg-slate-100 text-slate-900' : 'text-slate-600 hover:bg-slate-50 hover:text-slate-900')}
          >
            <Icon className="size-4" aria-hidden="true" />
            {label}
          </Link>
        );
      })}
      <button type="button" onClick={logout} className={cn(itemClass, 'text-red-600 hover:bg-red-50 lg:mt-1 lg:border-t lg:border-slate-100')}>
        <LogOut className="size-4" aria-hidden="true" />
        {t('logout')}
      </button>
    </nav>
  );
}
