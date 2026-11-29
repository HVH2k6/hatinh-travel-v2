import { Metadata } from 'next';
import { getTranslations } from 'next-intl/server';
import ResetPasswordForm from '@/models/auth/reset-password-form';
import { AuthShell } from '@/components/auth/auth-shell';

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('auth');
  return { title: t('reset_title'), robots: { index: false } };
}

export default async function ResetPasswordPage({
  searchParams,
}: {
  searchParams: Promise<{ [key: string]: string | string[] | undefined }>;
}) {
  const { token_hash } = await searchParams;
  return (
    <AuthShell>
      <ResetPasswordForm tokenHash={typeof token_hash === 'string' ? token_hash : undefined} />
    </AuthShell>
  );
}
