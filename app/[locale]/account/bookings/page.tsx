import type { Metadata } from 'next';
import { getTranslations } from 'next-intl/server';
import { MyBookingsClient } from '@/components/account/MyBookingsClient';

interface Props {
  params: Promise<{ locale: string }>;
}

export async function generateMetadata(props: Props): Promise<Metadata> {
  const { locale } = await props.params;
  const t = await getTranslations({ locale, namespace: 'bookings' });
  return { title: t('title'), robots: { index: false } };
}

export default async function AccountBookingsPage(props: Props) {
  const { locale } = await props.params;
  const t = await getTranslations({ locale, namespace: 'bookings' });

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-xl font-bold text-slate-900 sm:text-2xl dark:text-white">{t('title')}</h1>
        <p className="mt-1 text-sm text-slate-500">{t('desc')}</p>
      </div>
      <MyBookingsClient />
    </div>
  );
}
