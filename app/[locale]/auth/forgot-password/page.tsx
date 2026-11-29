import { Metadata } from 'next';
import { getTranslations } from 'next-intl/server';
import ForgotPasswordForm from '@/models/auth/forgot-password-form';
import { AuthShell } from '@/components/auth/auth-shell';

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('auth');
  return { title: t('forgot_title'), robots: { index: false } };
}

export default function ForgotPasswordPage() {
  return (
    <AuthShell>
      <ForgotPasswordForm />
    </AuthShell>
  );
}
