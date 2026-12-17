'use client';

import { Store } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { Link } from '@/i18n/navigation';
import { useAuth } from '@/providers/auth-provider';

/** Lối vào quản lý gian hàng trên trang Chợ: người bán → /seller, người khác → đăng ký mở gian hàng */
export function MarketSellerCta() {
  const t = useTranslations('market_cta');
  const { user, isLoading } = useAuth();
  if (isLoading) return null;

  const isSeller = user?.shop?.status === 'active';
  return (
    <div className="mb-6 flex flex-col gap-3 rounded-xl border border-orange-200 bg-orange-50 p-4 sm:flex-row sm:items-center sm:justify-between">
      <div className="flex items-center gap-3">
        <span className="flex size-10 shrink-0 items-center justify-center rounded-full bg-white text-orange-600 shadow-sm">
          <Store className="size-5" aria-hidden="true" />
        </span>
        <p className="text-sm text-slate-700">{isSeller ? t('manage_hint') : t('open_hint')}</p>
      </div>
      <Link
        href={isSeller ? '/seller' : user ? '/market/register' : '/auth/login?next=/market/register'}
        className="inline-flex h-10 shrink-0 items-center justify-center rounded-md bg-orange-600 px-4 text-sm font-semibold text-white transition-colors hover:bg-orange-700"
      >
        {isSeller ? t('manage') : t('open')}
      </Link>
    </div>
  );
}
