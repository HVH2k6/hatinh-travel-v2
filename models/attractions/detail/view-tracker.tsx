'use client';

import * as React from 'react';
import { Eye } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useSlugStore } from '@/store/use-slug-store';

interface ViewTrackerProps {
  id: string;
  initialViews: number;
  slugs?: Record<string, string>;
}

// Ghi nhận lượt xem sau 5 giây ở lại trang + đăng ký slug các ngôn ngữ cho bộ chuyển ngôn ngữ
export function ViewTracker({ id, initialViews, slugs }: ViewTrackerProps) {
  const t = useTranslations('common');
  const [views, setViews] = React.useState(initialViews);
  const setCurrentSlugs = useSlugStore((state) => state.setCurrentSlugs);

  React.useEffect(() => {
    if (slugs) setCurrentSlugs(slugs);
    return () => setCurrentSlugs(null);
  }, [slugs, setCurrentSlugs]);

  React.useEffect(() => {
    let alive = true;
    const timer = setTimeout(async () => {
      try {
        const res = await fetch('/api/attractions/view', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ id }),
        });
        const data = await res.json();
        if (alive && data.success) setViews(data.current_views);
      } catch {}
    }, 5000);
    return () => {
      alive = false;
      clearTimeout(timer);
    };
  }, [id]);

  return (
    <span className="flex items-center gap-1.5">
      <Eye className="size-4" aria-hidden="true" />
      {t('views', { count: views })}
    </span>
  );
}
