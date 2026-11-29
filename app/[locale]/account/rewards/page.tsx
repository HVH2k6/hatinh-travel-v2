import type { Metadata } from 'next';
import { getTranslations } from 'next-intl/server';
import { RewardsClient } from '@/components/community/RewardsClient';

interface Props {
  params: Promise<{ locale: string }>;
}

export async function generateMetadata(props: Props): Promise<Metadata> {
  const { locale } = await props.params;
  const t = await getTranslations({ locale, namespace: 'community' });
  return { title: t('rewards_title'), robots: { index: false } };
}

export default async function AccountRewardsPage(props: Props) {
  const { locale } = await props.params;
  const t = await getTranslations({ locale, namespace: 'community' });
  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-xl font-bold text-slate-900 sm:text-2xl dark:text-white">{t('rewards_title')}</h1>
        <p className="mt-1 text-sm text-slate-500">{t('rewards_desc')}</p>
      </div>
      <RewardsClient />
    </div>
  );
}
