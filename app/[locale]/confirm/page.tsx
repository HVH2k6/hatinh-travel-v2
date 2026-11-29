import { Metadata } from 'next';
import { getTranslations } from 'next-intl/server';
import ConfirmEmailView from '@/models/auth/confirm-email-view';
import { AuthShell } from '@/components/auth/auth-shell';

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('auth');
  return { title: t('confirm_success_title'), robots: { index: false } };
}

export default async function ConfirmEmailPage({
  searchParams,
}: {
  searchParams: Promise<{ [key: string]: string | string[] | undefined }>;
}) {
  const { token_hash, type } = await searchParams;
  return (
    <AuthShell>
      <ConfirmEmailView
        tokenHash={typeof token_hash === 'string' ? token_hash : undefined}
        type={typeof type === 'string' ? type : undefined}
      />
    </AuthShell>
  );
}
