import Image from 'next/image';
import { cn } from '@/lib/utils';

/** Ảnh HDV; chưa có ảnh thì hiện chữ cái đầu của tên. Đặt trong khung có `relative` và kích thước. */
export function GuideAvatar({ src, name, sizes, priority, className }: { src: string | null | undefined; name: string; sizes: string; priority?: boolean; className?: string }) {
  if (src) return <Image src={src} alt={name} fill sizes={sizes} priority={priority} className={cn('object-cover', className)} />;
  const initials = name
    .trim()
    .split(/\s+/)
    .slice(-2)
    .map((w) => w[0])
    .join('')
    .toUpperCase();
  return (
    <div role="img" aria-label={name} className={cn('flex size-full items-center justify-center bg-orange-100 font-bold text-orange-600 dark:bg-orange-950/40 dark:text-orange-300', className)}>
      <span className="text-[min(2.5rem,40cqw)]">{initials}</span>
    </div>
  );
}
