'use client';

import { useState } from 'react';
import { Heart, Loader2 } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { usePathname, useRouter } from '@/i18n/navigation';
import { useAuth } from '@/providers/auth-provider';
import { useFavorites } from '@/providers/favorites-provider';
import type { FavoriteType } from '@/lib/favorites';
import { cn } from '@/lib/utils';

interface SaveButtonProps {
  type: FavoriteType;
  id: string;
  // icon: nút tròn trên ảnh card · overlay: trên nền tối · default: nút viền có chữ
  variant?: 'icon' | 'overlay' | 'default';
  className?: string;
}

export function SaveButton({ type, id, variant = 'default', className }: SaveButtonProps) {
  const t = useTranslations('favorites');
  const { user, isLoading: authLoading } = useAuth();
  const { isSaved, toggle } = useFavorites();
  const router = useRouter();
  const pathname = usePathname();
  const [pending, setPending] = useState(false);
  const [error, setError] = useState(false);

  const saved = isSaved(type, id);
  const label = saved ? t('unsave') : t('save');

  const onClick = async (event: React.MouseEvent) => {
    // Nút nằm trên card có link phủ toàn bộ → không để click lan ra link
    event.preventDefault();
    event.stopPropagation();
    if (authLoading || pending) return;
    if (!user) {
      router.push(`/auth/login?next=${encodeURIComponent(pathname)}`);
      return;
    }
    setPending(true);
    setError(false);
    try {
      await toggle(type, id);
    } catch {
      setError(true);
    } finally {
      setPending(false);
    }
  };

  const Icon = pending ? Loader2 : Heart;
  const icon = (
    <Icon
      className={cn('size-[18px]', pending && 'animate-spin', saved && !pending && 'fill-orange-700 text-orange-700')}
      aria-hidden="true"
    />
  );

  if (variant === 'icon' || variant === 'overlay') {
    return (
      <button
        type="button"
        onClick={onClick}
        aria-pressed={saved}
        aria-label={error ? t('error') : label}
        title={error ? t('error') : label}
        className={cn(
          'flex size-10 items-center justify-center rounded-full transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-orange-700/50',
          variant === 'icon'
            ? 'bg-white/95 text-slate-900 shadow-sm hover:bg-white'
            : 'border border-white/30 bg-white/10 text-white backdrop-blur hover:bg-white/20',
          error && 'ring-2 ring-red-500',
          className
        )}
      >
        {icon}
      </button>
    );
  }

  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={saved}
      className={cn(
        'flex h-10 items-center gap-2 rounded-md border px-4 text-sm font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-orange-700/40',
        saved ? 'border-orange-200 bg-orange-50 text-orange-800' : 'border-slate-200 bg-white text-slate-900 hover:bg-slate-50',
        className
      )}
    >
      {icon}
      {error ? t('error') : saved ? t('saved') : t('save_short')}
    </button>
  );
}
