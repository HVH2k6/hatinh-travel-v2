'use client';

import { useCallback, useEffect, useState } from 'react';
import Image from 'next/image';
import { useFormatter, useNow, useTranslations } from 'next-intl';
import { UserRound } from 'lucide-react';
import { Link, usePathname, useRouter } from '@/i18n/navigation';
import { useAuth } from '@/providers/auth-provider';
import { cn } from '@/lib/utils';

/** Tiện ích dùng chung cho giao diện cộng đồng (Phase 9). */

export type ApiResult<T = Record<string, unknown>> = { ok: boolean; status: number; data: T & { success?: boolean; message?: string; code?: string } };

/** fetch JSON gọn: không ném lỗi, luôn trả { ok, status, data }. */
export async function api<T = Record<string, unknown>>(url: string, init?: RequestInit & { json?: unknown }): Promise<ApiResult<T>> {
  try {
    const { json, ...rest } = init || {};
    const res = await fetch(url, {
      credentials: 'include',
      ...rest,
      headers: json !== undefined ? { 'Content-Type': 'application/json', ...(rest.headers || {}) } : rest.headers,
      body: json !== undefined ? JSON.stringify(json) : rest.body,
    });
    const data = (await res.json().catch(() => ({}))) as ApiResult<T>['data'];
    return { ok: res.ok && data?.success !== false, status: res.status, data };
  } catch {
    return { ok: false, status: 0, data: {} as ApiResult<T>['data'] };
  }
}

/** Trả về hàm `requireLogin()`: chưa đăng nhập → chuyển sang trang đăng nhập rồi quay lại trang hiện tại. */
export function useRequireLogin() {
  const { user } = useAuth();
  const router = useRouter();
  const pathname = usePathname();
  return useCallback(() => {
    if (user) return true;
    const query = typeof window !== 'undefined' ? window.location.search : '';
    router.push(`/auth/login?next=${encodeURIComponent(pathname + query)}`);
    return false;
  }, [user, router, pathname]);
}

export function UserAvatar({ src, name, size = 40, className }: { src?: string | null; name?: string | null; size?: number; className?: string }) {
  const [broken, setBroken] = useState(false);
  return (
    <span
      className={cn('relative inline-flex shrink-0 items-center justify-center overflow-hidden rounded-full bg-orange-100 text-orange-700', className)}
      style={{ width: size, height: size }}
    >
      {src && !broken ? (
        <Image src={src} alt={name || ''} fill sizes={`${size}px`} className="object-cover" unoptimized onError={() => setBroken(true)} />
      ) : name ? (
        <span className="text-sm font-bold uppercase" style={{ fontSize: size * 0.4 }}>
          {name.trim().charAt(0)}
        </span>
      ) : (
        <UserRound className="size-1/2" aria-hidden="true" />
      )}
    </span>
  );
}

/** "3 phút trước" — tự cập nhật mỗi phút. */
export function RelativeTime({ date, className }: { date: string | Date; className?: string }) {
  const format = useFormatter();
  const now = useNow({ updateInterval: 60_000 });
  const d = typeof date === 'string' ? new Date(date) : date;
  return (
    <time dateTime={d.toISOString()} title={format.dateTime(d, { dateStyle: 'medium', timeStyle: 'short' })} className={className}>
      {format.relativeTime(d, now)}
    </time>
  );
}

const HASHTAG = /(#[\p{L}\p{N}_]{2,40})/gu;
const IS_HASHTAG = /^#[\p{L}\p{N}_]{2,40}$/u;

/** Nội dung người dùng: giữ xuống dòng, hashtag thành link lọc bảng tin, quá dài thì "Xem thêm". */
export function RichContent({ text, clamp = 0, className }: { text: string; clamp?: number; className?: string }) {
  const t = useTranslations('community');
  const [expanded, setExpanded] = useState(false);
  const long = clamp > 0 && text.length > clamp;
  const shown = long && !expanded ? `${text.slice(0, clamp).trimEnd()}…` : text;

  return (
    <div className={cn('whitespace-pre-line wrap-break-word text-[15px] leading-relaxed text-slate-800 dark:text-stone-200', className)}>
      {shown.split(HASHTAG).map((part, i) =>
        IS_HASHTAG.test(part) ? (
          <Link key={i} href={`/community?hashtag=${encodeURIComponent(part.slice(1).toLowerCase())}`} className="font-medium text-orange-700 hover:underline">
            {part}
          </Link>
        ) : (
          <span key={i}>{part}</span>
        ),
      )}
      {long && (
        <button type="button" onClick={() => setExpanded((v) => !v)} className="ml-1 font-semibold text-slate-500 hover:text-slate-800">
          {expanded ? t('show_less') : t('show_more')}
        </button>
      )}
    </div>
  );
}

/** Tự gọi `onVisible` khi phần tử lọt vào màn hình (phân trang vô hạn). */
export function useInfiniteTrigger(onVisible: () => void, enabled: boolean) {
  const [node, setNode] = useState<HTMLElement | null>(null);
  useEffect(() => {
    if (!node || !enabled) return;
    const io = new IntersectionObserver((entries) => entries.some((e) => e.isIntersecting) && onVisible(), { rootMargin: '600px 0px' });
    io.observe(node);
    return () => io.disconnect();
  }, [node, enabled, onVisible]);
  return setNode;
}
