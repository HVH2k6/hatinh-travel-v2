'use client';

import { Compass, Home, Search, ShoppingBag, UserRound } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { Link, usePathname } from '@/i18n/navigation';
import { useAuth } from '@/providers/auth-provider';
import { cn } from '@/lib/utils';

// Thanh điều hướng dưới màn hình, chỉ hiện trên điện thoại / máy tính bảng
export function MobileTabBar() {
  const pathname = usePathname();
  const { user } = useAuth();
  const t = useTranslations('nav');

  const tabs = [
    { href: '/', label: t('home'), icon: Home },
    { href: '/tourist-attractions', label: t('explore'), icon: Compass },
    { href: '/search', label: t('search'), icon: Search },
    { href: '/market', label: t('market'), icon: ShoppingBag },
    { href: user ? '/account' : '/auth/login', label: t('account'), icon: UserRound },
  ];

  const isActive = (href: string) =>
    href === '/' ? pathname === '/' : pathname === href || pathname?.startsWith(`${href}/`);

  return (
    <nav
      aria-label={t('quick_navigation')}
      className="fixed inset-x-0 bottom-0 z-40 grid h-16 grid-cols-5 border-t border-slate-200 bg-white pb-[env(safe-area-inset-bottom)] lg:hidden"
    >
      {tabs.map(({ href, label, icon: Icon }) => {
        const active = isActive(href);
        return (
          <Link
            key={label}
            href={href}
            aria-current={active ? 'page' : undefined}
            className={cn(
              'flex flex-col items-center justify-center gap-0.5 text-[11px] font-medium',
              active ? 'text-orange-700' : 'text-slate-600'
            )}
          >
            <Icon className="size-5" aria-hidden="true" />
            <span className="max-w-full truncate px-1">{label}</span>
          </Link>
        );
      })}
    </nav>
  );
}
