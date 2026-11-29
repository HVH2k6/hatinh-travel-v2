import { Metadata } from 'next';
import { getTranslations } from 'next-intl/server';
import RegisterForm from '@/models/auth/register-form';
import { AuthShell } from '@/components/auth/auth-shell';
import { safeNextPath } from '@/lib/auth-session';

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('auth');
  return { title: t('register_title'), robots: { index: false } };
}

export default async function RegisterPage({
  searchParams,
}: {
  searchParams: Promise<{ [key: string]: string | string[] | undefined }>;
}) {
  const { next } = await searchParams;
  return (
    <AuthShell>
      <RegisterForm next={safeNextPath(next)} />
    </AuthShell>
  );
}
