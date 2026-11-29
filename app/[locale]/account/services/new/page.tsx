import type { Metadata } from 'next';
import { getTranslations } from 'next-intl/server';
import { ArrowLeft } from 'lucide-react';
import { Link, redirect } from '@/i18n/navigation';
import { checkUser } from '@/lib/auth';
import { getOwnerServices, getRelationOptions } from '@/lib/partner/service-pages';
import { ServiceEditorForm } from '@/components/partner/ServiceEditorForm';
import { emptyServiceForm } from '@/components/partner/service-form-types';

interface Props {
  params: Promise<{ locale: string }>;
}

export async function generateMetadata(props: Props): Promise<Metadata> {
  const { locale } = await props.params;
  const t = await getTranslations({ locale, namespace: 'partner_services' });
  return { title: t('new_title'), robots: { index: false } };
}

export default async function NewServicePage(props: Props) {
  const { locale } = await props.params;
  const userId = await checkUser();
  if (!userId) redirect({ href: '/auth/login?next=/account/services/new', locale });

  const [{ canCreate }, options, t] = await Promise.all([
    getOwnerServices(userId!),
    getRelationOptions(locale),
    getTranslations({ locale, namespace: 'partner_services' }),
  ]);
  // Chưa là đối tác dịch vụ / đã đủ số cơ sở → về danh sách (có hướng dẫn đăng ký đối tác)
  if (!canCreate) redirect({ href: '/account/services', locale });

  return (
    <div className="space-y-5">
      <div>
        <Link href="/account/services" className="inline-flex items-center gap-1 text-sm font-medium text-slate-500 hover:text-orange-600">
          <ArrowLeft className="size-4" aria-hidden="true" />
          {t('list_title')}
        </Link>
        <h1 className="mt-2 text-xl font-bold text-slate-900 sm:text-2xl dark:text-white">{t('new_title')}</h1>
        <p className="mt-1 text-sm text-slate-500">{t('new_desc')}</p>
      </div>
      <ServiceEditorForm mode="create" initial={emptyServiceForm()} options={options} />
    </div>
  );
}
