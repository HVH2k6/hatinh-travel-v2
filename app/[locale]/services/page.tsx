import type { Metadata } from 'next';
import { getTranslations } from 'next-intl/server';
import { Sparkles } from 'lucide-react';
import { listServices } from '@/lib/data/services';
import { buildMetadata } from '@/lib/seo';
import { ServicesFilterView } from '@/components/services/ServicesFilterView';

interface Props {
  params: Promise<{ locale: string }>;
  searchParams: Promise<{ kind?: string }>;
}

const KINDS = ['stay', 'food', 'transport', 'tour', 'essential'];

export async function generateMetadata(props: Props): Promise<Metadata> {
  const { locale } = await props.params;
  const t = await getTranslations({ locale, namespace: 'services' });
  return buildMetadata({ locale, paths: '/services', title: t('meta_title'), description: t('meta_desc') });
}

export default async function ServicesPage(props: Props) {
  const { locale } = await props.params;
  const { kind } = await props.searchParams;
  const [t, services] = await Promise.all([getTranslations({ locale, namespace: 'services' }), listServices(locale)]);

  return (
    <div className="min-h-screen bg-slate-50 pb-20 dark:bg-stone-950">
      <section className="relative overflow-hidden bg-linear-to-br from-amber-600 via-orange-600 to-amber-700 py-12 text-white sm:py-16">
        <div className="absolute inset-0 bg-[radial-gradient(#fff_1px,transparent_1px)] bg-size-[20px_20px] opacity-15 mix-blend-overlay" />
        <div className="relative mx-auto max-w-[1200px] space-y-3 px-4 text-center sm:px-6">
          <span className="inline-flex items-center gap-1.5 rounded-full border border-white/30 bg-white/20 px-3.5 py-1 text-xs font-semibold backdrop-blur-md">
            <Sparkles className="size-3.5 text-amber-300" aria-hidden="true" />
            {t('hero_badge')}
          </span>
          <h1 className="text-3xl font-bold leading-tight sm:text-5xl">{t('hero_title')}</h1>
          <p className="mx-auto max-w-2xl text-sm font-light leading-relaxed text-amber-100 sm:text-base">{t('hero_desc')}</p>
        </div>
      </section>

      <div className="mx-auto max-w-[1200px] px-4 py-8 sm:px-6">
        <ServicesFilterView initialServices={services} initialKind={kind && KINDS.includes(kind) ? kind : 'all'} />
      </div>
    </div>
  );
}
