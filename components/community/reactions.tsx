'use client';

import { useEffect, useRef, useState, type ReactNode } from 'react';
import { useTranslations } from 'next-intl';
import { MoreHorizontal, ThumbsUp } from 'lucide-react';
import { cn } from '@/lib/utils';

/** Cảm xúc kiểu Facebook (khớp REACTIONS ở lib/community/posts.ts). */
export const REACTIONS = ['like', 'love', 'haha', 'wow', 'sad', 'angry'] as const;
export type Reaction = (typeof REACTIONS)[number];

export const REACTION_EMOJI: Record<Reaction, string> = { like: '👍', love: '❤️', haha: '😆', wow: '😮', sad: '😢', angry: '😡' };
export const REACTION_COLOR: Record<Reaction, string> = {
  like: 'text-blue-600',
  love: 'text-rose-600',
  haha: 'text-amber-500',
  wow: 'text-amber-500',
  sad: 'text-amber-500',
  angry: 'text-orange-600',
};

/** Cụm biểu tượng cảm xúc chồng nhau (cạnh tổng số lượt). */
export function ReactionIcons({ reactions, size = 18 }: { reactions: Reaction[]; size?: number }) {
  if (!reactions.length) return null;
  return (
    <span className="flex items-center" aria-hidden="true">
      {reactions.map((r, i) => (
        <span
          key={r}
          className="flex items-center justify-center rounded-full bg-white ring-2 ring-white dark:bg-stone-900 dark:ring-stone-900"
          style={{ width: size, height: size, fontSize: size * 0.78, marginLeft: i ? -size * 0.25 : 0, zIndex: reactions.length - i }}
        >
          {REACTION_EMOJI[r]}
        </span>
      ))}
    </span>
  );
}

/**
 * Nút "Thích" kiểu Facebook:
 * - Bấm: thích / bỏ cảm xúc hiện tại.
 * - Rê chuột (máy tính) hoặc nhấn giữ (điện thoại): hiện thanh chọn 6 cảm xúc.
 */
export function LikeButton({
  reaction,
  onReact,
  disabled,
  className,
}: {
  reaction: Reaction | null;
  onReact: (next: Reaction | null) => void;
  disabled?: boolean;
  className?: string;
}) {
  const t = useTranslations('community');
  const [picker, setPicker] = useState(false);
  const openTimer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const closeTimer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const longPressed = useRef(false);

  useEffect(() => () => {
    clearTimeout(openTimer.current);
    clearTimeout(closeTimer.current);
  }, []);

  const show = (delay: number) => {
    clearTimeout(closeTimer.current);
    openTimer.current = setTimeout(() => setPicker(true), delay);
  };
  const hide = (delay: number) => {
    clearTimeout(openTimer.current);
    closeTimer.current = setTimeout(() => setPicker(false), delay);
  };

  const choose = (r: Reaction) => {
    setPicker(false);
    onReact(reaction === r ? null : r);
  };

  return (
    <div className={cn('relative flex-1', className)} onMouseEnter={() => !disabled && show(500)} onMouseLeave={() => hide(300)}>
      {picker && (
        <div
          role="menu"
          aria-label={t('choose_reaction')}
          className="absolute bottom-full left-0 z-30 mb-2 flex gap-1 rounded-full border border-slate-200 bg-white px-2 py-1.5 shadow-xl dark:border-stone-700 dark:bg-stone-900"
          onMouseEnter={() => clearTimeout(closeTimer.current)}
        >
          {REACTIONS.map((r) => (
            <button
              key={r}
              type="button"
              role="menuitem"
              title={t(`reaction_${r}`)}
              aria-label={t(`reaction_${r}`)}
              onClick={() => choose(r)}
              className={cn('text-[28px] leading-none transition-transform hover:-translate-y-1 hover:scale-125', reaction === r && 'scale-110')}
            >
              {REACTION_EMOJI[r]}
            </button>
          ))}
        </div>
      )}
      <button
        type="button"
        disabled={disabled}
        aria-pressed={!!reaction}
        aria-haspopup="menu"
        onClick={() => {
          if (longPressed.current) {
            longPressed.current = false;
            return;
          }
          setPicker(false);
          onReact(reaction ? null : 'like');
        }}
        onTouchStart={() => {
          longPressed.current = false;
          openTimer.current = setTimeout(() => {
            longPressed.current = true;
            setPicker(true);
          }, 450);
        }}
        onTouchEnd={() => clearTimeout(openTimer.current)}
        onContextMenu={(e) => e.preventDefault()}
        onKeyDown={(e) => {
          if (e.key === 'ArrowUp') {
            e.preventDefault();
            setPicker(true);
          }
          if (e.key === 'Escape') setPicker(false);
        }}
        className={cn(
          'flex w-full select-none items-center justify-center gap-1.5 rounded-lg py-2 text-sm font-semibold transition-colors hover:bg-slate-100 disabled:opacity-50 dark:hover:bg-stone-800',
          reaction ? REACTION_COLOR[reaction] : 'text-slate-600 dark:text-stone-300',
        )}
      >
        {reaction && reaction !== 'like' ? (
          <span className="text-lg leading-none" aria-hidden="true">
            {REACTION_EMOJI[reaction]}
          </span>
        ) : (
          <ThumbsUp className={cn('size-5', reaction && 'fill-current')} aria-hidden="true" />
        )}
        {reaction ? t(`reaction_${reaction}`) : t('like')}
      </button>
    </div>
  );
}

export interface MenuItem {
  label: string;
  icon?: ReactNode;
  onSelect: () => void;
  danger?: boolean;
}

/** Menu "…" gọn (đóng khi bấm ra ngoài / Esc). Hành động mở hộp thoại nên đặt state ở component cha. */
export function ActionMenu({ items, label, className, size = 'md' }: { items: MenuItem[]; label: string; className?: string; size?: 'sm' | 'md' }) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const onDown = (e: MouseEvent) => !ref.current?.contains(e.target as Node) && setOpen(false);
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && setOpen(false);
    document.addEventListener('mousedown', onDown);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onDown);
      document.removeEventListener('keydown', onKey);
    };
  }, [open]);

  if (items.length === 0) return null;
  return (
    <div ref={ref} className={cn('relative', className)}>
      <button
        type="button"
        aria-label={label}
        aria-haspopup="menu"
        aria-expanded={open}
        onClick={() => setOpen((v) => !v)}
        className={cn('flex items-center justify-center rounded-full text-slate-500 hover:bg-slate-100 dark:hover:bg-stone-800', size === 'sm' ? 'size-7' : 'size-9')}
      >
        <MoreHorizontal className={size === 'sm' ? 'size-4' : 'size-5'} aria-hidden="true" />
      </button>
      {open && (
        <div role="menu" className="absolute right-0 top-full z-30 mt-1 min-w-48 rounded-xl border border-slate-200 bg-white p-1.5 shadow-xl dark:border-stone-700 dark:bg-stone-900">
          {items.map((item) => (
            <button
              key={item.label}
              type="button"
              role="menuitem"
              onClick={() => {
                setOpen(false);
                item.onSelect();
              }}
              className={cn(
                'flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-left text-sm font-medium hover:bg-slate-100 dark:hover:bg-stone-800',
                item.danger ? 'text-red-600' : 'text-slate-700 dark:text-stone-200',
              )}
            >
              {item.icon}
              {item.label}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
