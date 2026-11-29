import { notFound } from 'next/navigation';
import type { Metadata } from 'next';
import { getTranslations } from 'next-intl/server';
import { ChevronRight } from 'lucide-react';
import { Link } from '@/i18n/navigation';
import { getServiceDetail } from '@/lib/data/services';
import { ServiceDetailClient } from '@/components/services/ServiceDetailClient';
import { QuestionsSection } from '@/components/community/QuestionsSection';

interface Props {
  params: Promise<{ locale: string; id: string }>;
}

export async function generateMetadata(props: Props): Promise<Metadata> {
  const { locale, id } = await props.params;
  const [t, provider] = await Promise.all([getTranslations({ locale, namespace: 'services' }), getServiceDetail(id, locale)]);
  if (!provider) return { title: t('not_found_title'), robots: { index: false } };
  return {
    title: provider.name,
    description: provider.description || provider.address,
    openGraph: provider.cover_image ? { images: [provider.cover_image] } : undefined,
  };
}

export default async function ServiceDetailPage(props: Props) {
  const { locale, id } = await props.params;
  const [t, provider] = await Promise.all([getTranslations({ locale, namespace: 'services' }), getServiceDetail(id, locale)]);
  if (!provider) notFound();

  return (
    <div className="min-h-screen bg-slate-50 pb-20 dark:bg-stone-950">
      <nav aria-label="Breadcrumb" className="border-b border-slate-200 bg-white py-3 dark:border-stone-800 dark:bg-stone-900">
        <div className="mx-auto flex max-w-[1200px] items-center gap-2 px-4 text-xs font-medium text-slate-500 sm:px-6">
          <Link href="/" className="transition-colors hover:text-orange-600">
            {t('breadcrumb_home')}
          </Link>
          <ChevronRight className="size-3 text-slate-400" aria-hidden="true" />
          <Link href="/services" className="transition-colors hover:text-orange-600">
            {t('hero_title')}
          </Link>
          <ChevronRight className="size-3 text-slate-400" aria-hidden="true" />
          <span className="max-w-xs truncate font-semibold text-slate-900 dark:text-white">{provider.name}</span>
        </div>
      </nav>

      <div className="mx-auto max-w-[1200px] px-4 py-8 sm:px-6">
        <ServiceDetailClient provider={provider} />
      </div>
      <QuestionsSection targetType="service" targetId={provider.id} targetName={provider.name} className="pt-0" />
    </div>
  );
}
