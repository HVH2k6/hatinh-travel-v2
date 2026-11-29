import type { Metadata } from 'next';
import { getTranslations } from 'next-intl/server';
import { Sparkles } from 'lucide-react';
import { PartnerRegisterWizard } from '@/components/partner/PartnerRegisterWizard';

interface Props {
  params: Promise<{ locale: string }>;
}

export async function generateMetadata(props: Props): Promise<Metadata> {
  const { locale } = await props.params;
  const t = await getTranslations({ locale, namespace: 'partner' });
  return { title: t('meta_title'), description: t('meta_desc') };
}

export default async function PartnerRegisterPage(props: Props) {
  const { locale } = await props.params;
  const t = await getTranslations({ locale, namespace: 'partner' });

  return (
    <div className="min-h-screen bg-slate-50 pb-20 dark:bg-stone-950">
      <section className="bg-linear-to-br from-amber-600 via-orange-600 to-amber-700 px-4 pb-16 pt-12 text-center text-white sm:pt-14">
        <span className="inline-flex items-center gap-1.5 rounded-full border border-white/30 bg-white/20 px-3.5 py-1 text-xs font-semibold backdrop-blur-md">
          <Sparkles className="size-3.5 text-amber-300" aria-hidden="true" />
          {t('hero_badge')}
        </span>
        <h1 className="mt-3 text-3xl font-bold sm:text-4xl">{t('hero_title')}</h1>
        <p className="mx-auto mt-2 max-w-xl text-sm font-light text-amber-100">{t('hero_desc')}</p>
      </section>

      <div className="-mt-8 px-4 sm:px-6">
        <PartnerRegisterWizard />
      </div>
    </div>
  );
}
