import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { getTranslations } from 'next-intl/server';
import { ArrowLeft, CheckCircle2, ExternalLink, EyeOff, ShieldAlert } from 'lucide-react';
import { Link, redirect } from '@/i18n/navigation';
import { checkUser } from '@/lib/auth';
import { getOwnedServiceForm, getRelationOptions } from '@/lib/partner/service-pages';
import { ServiceEditorForm } from '@/components/partner/ServiceEditorForm';

interface Props {
  params: Promise<{ locale: string; id: string }>;
  searchParams: Promise<{ created?: string }>;
}

export async function generateMetadata(props: Props): Promise<Metadata> {
  const { locale } = await props.params;
  const t = await getTranslations({ locale, namespace: 'partner_services' });
  return { title: t('edit_title'), robots: { index: false } };
}

export default async function EditServicePage(props: Props) {
  const [{ locale, id }, { created }] = await Promise.all([props.params, props.searchParams]);
  const userId = await checkUser();
  if (!userId) redirect({ href: `/auth/login?next=/account/services/${id}`, locale });

  const [service, options, t] = await Promise.all([
    getOwnedServiceForm(userId!, id),
    getRelationOptions(locale),
    getTranslations({ locale, namespace: 'partner_services' }),
  ]);
  if (!service) notFound();

  const { id: serviceId, slug, is_active, is_verified, ...initial } = service;

  return (
    <div className="space-y-5">
      <div>
        <Link href="/account/services" className="inline-flex items-center gap-1 text-sm font-medium text-slate-500 hover:text-orange-600">
          <ArrowLeft className="size-4" aria-hidden="true" />
          {t('list_title')}
        </Link>
        <div className="mt-2 flex flex-wrap items-center justify-between gap-2">
          <h1 className="text-xl font-bold text-slate-900 sm:text-2xl dark:text-white">{initial.translations.vi?.name || t('edit_title')}</h1>
          {is_active && (
            <Link href={`/services/${slug}`} target="_blank" className="flex items-center gap-1.5 text-sm font-semibold text-orange-600 hover:underline">
              <ExternalLink className="size-4" aria-hidden="true" />
              {t('view_public')}
            </Link>
          )}
        </div>
      </div>

      {created === '1' && (
        <p role="status" className="flex items-start gap-2 rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-sm text-emerald-800">
          <CheckCircle2 className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
          {t('created_notice')}
        </p>
      )}
      {!is_active && created !== '1' && (
        <p className="flex items-start gap-2 rounded-xl border border-slate-200 bg-slate-50 p-3 text-sm text-slate-700 dark:border-stone-800 dark:bg-stone-900 dark:text-stone-300">
          <EyeOff className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
          {t('hidden_hint')}
        </p>
      )}
      {is_active && !is_verified && (
        <p className="flex items-start gap-2 rounded-xl border border-amber-200 bg-amber-50 p-3 text-sm text-amber-800">
          <ShieldAlert className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
          {t('unverified_hint')}
        </p>
      )}
      {is_verified && <p className="text-xs text-slate-500">{t('verified_edit_hint')}</p>}

      <ServiceEditorForm mode="edit" serviceId={serviceId} initial={initial} options={options} />
    </div>
  );
}
