import { ArrowRight } from 'lucide-react';
import { Link } from '@/i18n/navigation';

interface SectionHeaderProps {
  tag?: string;
  title: string;
  href?: string;
  linkLabel?: string;
}

export function SectionHeader({ tag, title, href, linkLabel }: SectionHeaderProps) {
  return (
    <div className="mb-7 flex flex-wrap items-end gap-4">
      <div className="flex flex-col gap-1.5">
        {tag && <span className="text-sm font-medium text-orange-700">{tag}</span>}
        <h2 className="text-2xl font-semibold tracking-tight text-slate-900 sm:text-3xl">{title}</h2>
      </div>
      {href && linkLabel && (
        <Link
          href={href}
          className="group ml-auto flex items-center gap-1 text-sm font-semibold text-orange-700 hover:text-orange-800"
        >
          {linkLabel}
          <ArrowRight className="size-4 transition-transform group-hover:translate-x-0.5" aria-hidden="true" />
        </Link>
      )}
    </div>
  );
}
