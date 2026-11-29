import { cn } from '@/lib/utils';

interface LogoProps {
  inverted?: boolean;
  className?: string;
}

// Logo Hà Tĩnh Travel: núi Hồng Lĩnh + sóng biển
export function Logo({ inverted = false, className }: LogoProps) {
  return (
    <span className={cn('flex items-center gap-2.5', className)}>
      <svg width="32" height="32" viewBox="0 0 36 36" aria-hidden="true" className="shrink-0">
        <rect width="36" height="36" rx="9" fill="#C2410C" />
        <path d="M6 24l7-10 5 6 4-4 8 8" fill="none" stroke="#FFFFFF" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" />
        <path d="M6 28c4-2 8 2 12 0s8 2 12 0" fill="none" stroke="#FED7AA" strokeWidth="2" strokeLinecap="round" />
      </svg>
      <span className={cn('text-lg font-bold tracking-tight', inverted ? 'text-white' : 'text-slate-900')}>
        Hà Tĩnh <span className={inverted ? 'text-orange-300' : 'text-orange-700'}>Travel</span>
      </span>
    </span>
  );
}
