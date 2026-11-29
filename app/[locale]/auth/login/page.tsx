import { Metadata } from 'next';
import { getTranslations } from 'next-intl/server';
import LoginForm from '@/models/auth/login-form';
import { AuthShell } from '@/components/auth/auth-shell';
import { safeNextPath } from '@/lib/auth-session';

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('auth');
  return { title: t('login_title'), robots: { index: false } };
}

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ [key: string]: string | string[] | undefined }>;
}) {
  const { next, error } = await searchParams;
  const t = await getTranslations('auth');
  // ?error=google | locked do route Google gắn vào khi thất bại
  const initialError = error === 'google' ? t('google_error') : error === 'locked' ? t('account_locked') : null;

  return (
    <AuthShell>
      <LoginForm next={safeNextPath(next)} initialError={initialError} />
    </AuthShell>
  );
}
