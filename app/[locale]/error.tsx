'use client';

import { useEffect } from 'react';
import { useTranslations } from 'next-intl';
import { TriangleAlert } from 'lucide-react';
import { Link } from '@/i18n/navigation';

export default function Error({
  error,
  unstable_retry,
}: {
  error: Error & { digest?: string };
  unstable_retry: () => void;
}) {
  const t = useTranslations('common');

  useEffect(() => {
    console.error(error);
  }, [error]);

  return (
    <div role="alert" className="mx-auto flex max-w-xl flex-col items-center gap-4 px-4 py-24 text-center">
      <span className="flex size-14 items-center justify-center rounded-full bg-red-50 text-red-600">
        <TriangleAlert className="size-7" aria-hidden="true" />
      </span>
      <h1 className="text-2xl font-bold tracking-tight text-slate-900">{t('error_title')}</h1>
      <p className="text-base text-slate-600">{t('error_desc')}</p>
      {error.digest && <p className="text-xs text-slate-400">#{error.digest}</p>}
      <div className="flex flex-wrap justify-center gap-3 pt-2">
        <button
          type="button"
          onClick={() => unstable_retry()}
          className="flex h-10 items-center rounded-md bg-orange-700 px-4 text-sm font-semibold text-white hover:bg-orange-800"
        >
          {t('retry')}
        </button>
        <Link href="/" className="flex h-10 items-center rounded-md border border-slate-200 bg-white px-4 text-sm font-semibold text-slate-900 hover:bg-slate-50">
          {t('back_home')}
        </Link>
      </div>
    </div>
  );
}
