import type { Metadata } from 'next';
import { getFormatter, getTranslations } from 'next-intl/server';
import { CheckCircle2, Clock, FileText, Plus, Store, XCircle } from 'lucide-react';
import { Link, redirect } from '@/i18n/navigation';
import prisma from '@/lib/prisma';
import { checkUser } from '@/lib/auth';
import { cn } from '@/lib/utils';

interface Props {
  params: Promise<{ locale: string }>;
}

export async function generateMetadata(props: Props): Promise<Metadata> {
  const { locale } = await props.params;
  const t = await getTranslations({ locale, namespace: 'partner' });
  return { title: t('status_title'), robots: { index: false } };
}

const STATUS_STYLE: Record<string, { icon: typeof Clock; cls: string }> = {
  pending: { icon: Clock, cls: 'border-amber-200 bg-amber-50 text-amber-700' },
  approved: { icon: CheckCircle2, cls: 'border-emerald-200 bg-emerald-50 text-emerald-700' },
  rejected: { icon: XCircle, cls: 'border-red-200 bg-red-50 text-red-700' },
};

type Doc = { path?: string; name?: string };

// Lối vào trang quản lý cho từng loại hồ sơ đã duyệt
const MANAGE_LINKS: Record<string, { href: string; label: string }> = {
  service: { href: '/account/services', label: 'manage_services' },
  shop: { href: '/seller', label: 'manage_shop' },
  guide: { href: '/account/bookings', label: 'manage_bookings' },
};

export default async function AccountPartnerPage(props: Props) {
  const { locale } = await props.params;
  const userId = await checkUser();
  if (!userId) redirect({ href: '/auth/login?next=/account/partner', locale });

  const [t, tk, format, applications] = await Promise.all([
    getTranslations({ locale, namespace: 'partner' }),
    getTranslations({ locale, namespace: 'services' }),
    getFormatter({ locale }),
    prisma.seller_Application.findMany({
      where: { user_id: userId! },
      orderBy: { created_at: 'desc' },
      select: {
        id: true,
        type: true,
        shop_name: true,
        service_kind: true,
        status: true,
        rejection_reason: true,
        documents: true,
        created_at: true,
        updated_at: true,
      },
    }),
  ]);

  const hasPending = applications.some((a) => a.status === 'pending');

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold text-slate-900 sm:text-2xl dark:text-white">{t('status_title')}</h1>
          <p className="mt-1 text-sm text-slate-500">{t('status_desc')}</p>
        </div>
        <Link
          href="/partner/register"
          className="flex items-center gap-1.5 rounded-xl bg-orange-600 px-4 py-2.5 text-sm font-bold text-white transition-colors hover:bg-orange-700"
        >
          <Plus className="size-4" aria-hidden="true" />
          {t('new_application')}
        </Link>
      </div>

      {applications.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-12 text-center dark:border-stone-800 dark:bg-stone-900/50">
          <Store className="mx-auto mb-2 size-12 text-slate-400 opacity-60" aria-hidden="true" />
          <h2 className="font-bold text-slate-800 dark:text-stone-200">{t('status_empty_title')}</h2>
          <p className="mt-1 text-sm text-slate-500">{t('status_empty_desc')}</p>
        </div>
      ) : (
        <ul className="space-y-4">
          {applications.map((app) => {
            const status = app.status || 'pending';
            const style = STATUS_STYLE[status] ?? STATUS_STYLE.pending;
            const Icon = style.icon;
            const type = app.type || 'shop';
            const docs = (Array.isArray(app.documents) ? app.documents : []) as Doc[];

            return (
              <li key={app.id} className="space-y-3 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm dark:border-stone-800 dark:bg-stone-900">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="min-w-0">
                    <span className="text-xs font-semibold uppercase text-orange-600">
                      {t(`type_${type}`)}
                      {type === 'service' && app.service_kind ? ` · ${tk(`kind_${app.service_kind}`)}` : ''}
                    </span>
                    <h2 className="truncate text-base font-bold text-slate-900 dark:text-white">{app.shop_name}</h2>
                  </div>
                  <span className={cn('inline-flex items-center gap-1 rounded-full border px-2.5 py-1 text-xs font-bold', style.cls)}>
                    <Icon className="size-3.5" aria-hidden="true" />
                    {t(`status_${status}`)}
                  </span>
                </div>

                {/* Tiến trình: Đã nộp → Đang xét duyệt → Kết quả */}
                <ol className="grid grid-cols-3 gap-2 text-[11px] font-medium">
                  {['submitted', 'reviewing', status === 'rejected' ? 'rejected' : 'approved'].map((s, i) => {
                    const done = i === 0 || status !== 'pending' || (i === 1 && status === 'pending');
                    return (
                      <li key={s} className="space-y-1">
                        <div
                          className={cn(
                            'h-1.5 rounded-full',
                            !done ? 'bg-slate-100 dark:bg-stone-800' : s === 'rejected' ? 'bg-red-500' : 'bg-orange-500',
                          )}
                        />
                        <span className={done ? 'text-slate-700 dark:text-stone-300' : 'text-slate-400'}>{t(`progress_${s}`)}</span>
                      </li>
                    );
                  })}
                </ol>

                <p className="text-xs text-slate-500">
                  {t('submitted_at', { date: format.dateTime(app.created_at, { dateStyle: 'medium' }) })}
                  {status !== 'pending' && ` · ${t('updated_at', { date: format.dateTime(app.updated_at, { dateStyle: 'medium' }) })}`}
                </p>

                {status === 'rejected' && app.rejection_reason && (
                  <p className="rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-700 dark:border-red-900/50 dark:bg-red-950/30 dark:text-red-300">
                    <b>{t('rejection_reason')}</b> {app.rejection_reason}
                  </p>
                )}
                {status === 'approved' && <p className="text-sm text-emerald-700">{t(`approved_hint_${type}`)}</p>}
                {status === 'approved' && MANAGE_LINKS[type] && (
                  <Link href={MANAGE_LINKS[type].href} className="inline-block text-sm font-semibold text-orange-600 hover:underline">
                    {t(MANAGE_LINKS[type].label)}
                  </Link>
                )}
                {status === 'rejected' && !hasPending && (
                  <Link href="/partner/register" className="inline-block text-sm font-semibold text-orange-600 hover:underline">
                    {t('resubmit')}
                  </Link>
                )}

                {docs.some((d) => d.path) && (
                  <div className="flex flex-wrap gap-2 border-t border-slate-100 pt-3 dark:border-stone-800">
                    {docs
                      .filter((d) => d.path)
                      .map((d) => (
                        <a
                          key={d.path}
                          href={`/api/partner/documents?path=${encodeURIComponent(d.path!)}`}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="flex max-w-[220px] items-center gap-1.5 rounded-lg bg-slate-50 px-2.5 py-1.5 text-xs text-slate-600 hover:text-orange-600 dark:bg-stone-950 dark:text-stone-300"
                        >
                          <FileText className="size-3.5 shrink-0" aria-hidden="true" />
                          <span className="truncate">{d.name || t('document')}</span>
                        </a>
                      ))}
                  </div>
                )}
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
