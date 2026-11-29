import { Metadata } from 'next';
import { getLocale, getTranslations } from 'next-intl/server';
import { redirect } from '@/i18n/navigation';
import { checkUser } from '@/lib/auth';
import ChangePasswordForm from '@/models/account/change-password-form';

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('account');
  return { title: t('security_title'), robots: { index: false } };
}

export default async function SecurityPage() {
  const locale = await getLocale();
  const userId = await checkUser();
  if (!userId) redirect({ href: '/auth/login?next=/account/security', locale });

  return <ChangePasswordForm />;
}
