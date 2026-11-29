import { Star } from 'lucide-react';
import { cn } from '@/lib/utils';

// Hàng 5 sao chỉ để hiển thị (hỗ trợ nửa sao bằng cách tô theo phần trăm)
export function RatingStars({ value, className, size = 'sm' }: { value: number; className?: string; size?: 'sm' | 'md' }) {
  const cls = size === 'md' ? 'size-5' : 'size-3.5';
  return (
    <span className={cn('inline-flex items-center gap-0.5', className)} aria-hidden="true">
      {Array.from({ length: 5 }).map((_, i) => {
        const fill = Math.max(0, Math.min(1, value - i));
        return (
          <span key={i} className={cn('relative inline-block', cls)}>
            <Star className={cn('absolute inset-0 text-slate-200', cls)} />
            {fill > 0 && (
              <span className="absolute inset-0 overflow-hidden" style={{ width: `${fill * 100}%` }}>
                <Star className={cn('fill-amber-500 text-amber-500', cls)} />
              </span>
            )}
          </span>
        );
      })}
    </span>
  );
}
