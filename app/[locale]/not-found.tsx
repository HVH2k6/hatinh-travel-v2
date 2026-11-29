import { useTranslations } from 'next-intl';
import { Compass } from 'lucide-react';
import { Link } from '@/i18n/navigation';

export default function NotFound() {
  const t = useTranslations('common');
  const tn = useTranslations('nav');

  return (
    <div className="mx-auto flex max-w-xl flex-col items-center gap-4 px-4 py-24 text-center">
      <span className="flex size-14 items-center justify-center rounded-full bg-orange-50 text-orange-700">
        <Compass className="size-7" aria-hidden="true" />
      </span>
      <p className="text-sm font-semibold text-orange-700">404</p>
      <h1 className="text-3xl font-bold tracking-tight text-slate-900">{t('not_found_title')}</h1>
      <p className="text-base text-slate-600">{t('not_found_desc')}</p>
      <div className="flex flex-wrap justify-center gap-3 pt-2">
        <Link href="/" className="flex h-10 items-center rounded-md bg-orange-700 px-4 text-sm font-semibold text-white hover:bg-orange-800">
          {t('back_home')}
        </Link>
        <Link href="/tourist-attractions" className="flex h-10 items-center rounded-md border border-slate-200 bg-white px-4 text-sm font-semibold text-slate-900 hover:bg-slate-50">
          {tn('attractions')}
        </Link>
      </div>
    </div>
  );
}
