import { ChevronLeft, ChevronRight } from 'lucide-react';
import { getTranslations } from 'next-intl/server';
import { Link } from '@/i18n/navigation';
import { cn } from '@/lib/utils';

interface PaginationProps {
  page: number;
  totalPages: number;
  hrefFor: (page: number) => string;
}

// Hiển thị tối đa 5 số trang quanh trang hiện tại
function pageWindow(page: number, total: number): number[] {
  const start = Math.max(1, Math.min(page - 2, total - 4));
  const end = Math.min(total, start + 4);
  return Array.from({ length: end - start + 1 }, (_, i) => start + i);
}

export async function Pagination({ page, totalPages, hrefFor }: PaginationProps) {
  if (totalPages <= 1) return null;
  const t = await getTranslations('common');

  const base = 'flex size-10 items-center justify-center rounded-md border text-sm transition-colors';
  const idle = 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50';
  const disabled = 'pointer-events-none border-slate-100 bg-slate-50 text-slate-300';

  return (
    <nav aria-label={t('pagination')} className="flex items-center justify-center gap-1.5 pt-4">
      <Link
        href={hrefFor(page - 1)}
        aria-label={t('previous')}
        aria-disabled={page <= 1}
        tabIndex={page <= 1 ? -1 : undefined}
        className={cn(base, page <= 1 ? disabled : idle)}
      >
        <ChevronLeft className="size-4" aria-hidden="true" />
      </Link>
      {pageWindow(page, totalPages).map((p) => (
        <Link
          key={p}
          href={hrefFor(p)}
          aria-current={p === page ? 'page' : undefined}
          className={cn(base, p === page ? 'border-slate-900 bg-slate-900 font-semibold text-white' : idle)}
        >
          {p}
        </Link>
      ))}
      <Link
        href={hrefFor(page + 1)}
        aria-label={t('next')}
        aria-disabled={page >= totalPages}
        tabIndex={page >= totalPages ? -1 : undefined}
        className={cn(base, page >= totalPages ? disabled : idle)}
      >
        <ChevronRight className="size-4" aria-hidden="true" />
      </Link>
    </nav>
  );
}
