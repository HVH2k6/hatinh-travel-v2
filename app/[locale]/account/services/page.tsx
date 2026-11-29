import type { Metadata } from 'next';
import Image from 'next/image';
import { getFormatter, getTranslations } from 'next-intl/server';
import { CalendarCheck, ExternalLink, EyeOff, Pencil, Plus, ShieldCheck, Star, Store } from 'lucide-react';
import { Link, redirect } from '@/i18n/navigation';
import { checkUser } from '@/lib/auth';
import { cn } from '@/lib/utils';
import { getOwnerServices } from '@/lib/partner/service-pages';
import { SERVICE_FALLBACK_IMAGE } from '@/components/services/ServiceCard';
import { ServiceDeactivateButton } from '@/components/partner/ServiceDeactivateButton';

interface Props {
  params: Promise<{ locale: string }>;
}

export async function generateMetadata(props: Props): Promise<Metadata> {
  const { locale } = await props.params;
  const t = await getTranslations({ locale, namespace: 'partner_services' });
  return { title: t('list_title'), robots: { index: false } };
}

export default async function AccountServicesPage(props: Props) {
  const { locale } = await props.params;
  const userId = await checkUser();
  if (!userId) redirect({ href: '/auth/login?next=/account/services', locale });

  const [t, ts, format, { services, canCreate, isPartner }] = await Promise.all([
    getTranslations({ locale, namespace: 'partner_services' }),
    getTranslations({ locale, namespace: 'services' }),
    getFormatter({ locale }),
    getOwnerServices(userId!),
  ]);

  const vnd = (n: number) => format.number(n, { style: 'currency', currency: 'VND', maximumFractionDigits: 0 });

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold text-slate-900 sm:text-2xl dark:text-white">{t('list_title')}</h1>
          <p className="mt-1 text-sm text-slate-500">{t('list_desc')}</p>
        </div>
        {canCreate && (
          <Link
            href="/account/services/new"
            className="flex items-center gap-1.5 rounded-xl bg-orange-600 px-4 py-2.5 text-sm font-bold text-white transition-colors hover:bg-orange-700"
          >
            <Plus className="size-4" aria-hidden="true" />
            {t('add_service')}
          </Link>
        )}
      </div>

      {services.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-12 text-center dark:border-stone-800 dark:bg-stone-900/50">
          <Store className="mx-auto mb-2 size-12 text-slate-400 opacity-60" aria-hidden="true" />
          <h2 className="font-bold text-slate-800 dark:text-stone-200">{t('empty_title')}</h2>
          <p className="mt-1 text-sm text-slate-500">{isPartner ? t('empty_desc_partner') : t('empty_desc')}</p>
          {!isPartner && (
            <Link href="/partner/register" className="mt-4 inline-block text-sm font-semibold text-orange-600 hover:underline">
              {t('register_partner')}
            </Link>
          )}
        </div>
      ) : (
        <ul className="space-y-4">
          {services.map((s) => {
            const status = !s.is_active ? 'hidden' : 'active';
            return (
              <li key={s.id} className="flex flex-col gap-4 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:flex-row dark:border-stone-800 dark:bg-stone-900">
                <div className="relative aspect-16/10 w-full shrink-0 overflow-hidden rounded-xl bg-slate-100 sm:w-48">
                  <Image src={s.cover_image || SERVICE_FALLBACK_IMAGE} alt="" fill sizes="(max-width: 640px) 100vw, 192px" className="object-cover" unoptimized />
                </div>

                <div className="min-w-0 flex-1 space-y-2">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-xs font-semibold uppercase text-orange-600">{ts(`kind_${s.kind}`)}</span>
                    <span
                      className={cn(
                        'inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[11px] font-bold',
                        status === 'active' ? 'border-emerald-200 bg-emerald-50 text-emerald-700' : 'border-slate-200 bg-slate-50 text-slate-600',
                      )}
                    >
                      {status === 'hidden' && <EyeOff className="size-3" aria-hidden="true" />}
                      {t(`status_${status}`)}
                    </span>
                    <span
                      className={cn(
                        'inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[11px] font-bold',
                        s.is_verified ? 'border-cyan-200 bg-cyan-50 text-cyan-700' : 'border-amber-200 bg-amber-50 text-amber-700',
                      )}
                    >
                      <ShieldCheck className="size-3" aria-hidden="true" />
                      {s.is_verified ? t('verified') : t('unverified')}
                    </span>
                  </div>
                  <h2 className="truncate text-base font-bold text-slate-900 dark:text-white">{s.name}</h2>
                  <p className="truncate text-sm text-slate-500">{[s.address, s.district].filter(Boolean).join(' · ')}</p>
                  <div className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-slate-500">
                    <span>{s.price_max > s.price_min ? `${vnd(s.price_min)} – ${vnd(s.price_max)}` : s.price_min ? vnd(s.price_min) : ts('contact')}</span>
                    <span className="flex items-center gap-1">
                      <Star className="size-3.5 fill-amber-400 text-amber-400" aria-hidden="true" />
                      {s.reviews_count ? `${s.rating_avg.toFixed(1)} (${s.reviews_count})` : ts('no_reviews_short')}
                    </span>
                    <span>{t('languages_count', { count: s.languages.length })}</span>
                    <span>{t('updated', { date: format.dateTime(s.updated_at, { dateStyle: 'medium' }) })}</span>
                  </div>
                  {!s.is_active && <p className="text-xs text-slate-500">{t('hidden_hint')}</p>}

                  <div className="flex flex-wrap items-center gap-1 border-t border-slate-100 pt-2 dark:border-stone-800">
                    <Link
                      href={`/account/services/${s.id}`}
                      className="flex items-center gap-1.5 rounded-lg bg-orange-50 px-3 py-1.5 text-xs font-semibold text-orange-700 hover:bg-orange-100 dark:bg-orange-950/30 dark:text-orange-300"
                    >
                      <Pencil className="size-3.5" aria-hidden="true" />
                      {t('edit')}
                    </Link>
                    <Link
                      href="/account/bookings"
                      className="flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold text-slate-600 hover:bg-slate-100 dark:text-stone-300 dark:hover:bg-stone-800"
                    >
                      <CalendarCheck className="size-3.5" aria-hidden="true" />
                      {t('bookings')}
                      {s.pending_bookings > 0 && (
                        <span className="rounded-full bg-orange-600 px-1.5 text-[10px] font-bold text-white">{s.pending_bookings}</span>
                      )}
                    </Link>
                    {s.is_active && (
                      <Link
                        href={`/services/${s.slug}`}
                        target="_blank"
                        className="flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold text-slate-600 hover:bg-slate-100 dark:text-stone-300 dark:hover:bg-stone-800"
                      >
                        <ExternalLink className="size-3.5" aria-hidden="true" />
                        {t('view_public')}
                      </Link>
                    )}
                    {s.is_active && <ServiceDeactivateButton id={s.id} name={s.name} />}
                  </div>
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
