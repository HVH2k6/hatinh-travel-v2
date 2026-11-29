'use client';

import { useEffect, useState } from 'react';
import { CheckCircle2, Loader2, ShieldAlert } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { Link } from '@/i18n/navigation';
import { resetPassword } from '@/actions/account';
import { PasswordInput } from '@/components/auth/password-input';

type Tokens = { tokenHash?: string; accessToken?: string; refreshToken?: string };

export default function ResetPasswordForm({ tokenHash }: { tokenHash?: string }) {
  const t = useTranslations('auth');
  const [tokens, setTokens] = useState<Tokens | null>(tokenHash ? { tokenHash } : null);
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState('');
  const [done, setDone] = useState(false);

  // Mẫu email mặc định của Supabase trả token trong phần #hash (server không đọc được)
  useEffect(() => {
    if (tokenHash) return;
    const hash = new URLSearchParams(window.location.hash.slice(1));
    const accessToken = hash.get('access_token');
    const refreshToken = hash.get('refresh_token');
    if (accessToken && refreshToken) {
      setTokens({ accessToken, refreshToken });
      // Xoá token khỏi thanh địa chỉ
      window.history.replaceState(null, '', window.location.pathname);
    } else {
      setError(t('reset_invalid'));
    }
  }, [tokenHash, t]);

  async function onSubmit(event: React.FormEvent) {
    event.preventDefault();
    setError('');
    if (!tokens) return setError(t('reset_invalid'));
    if (password.length < 6) return setError(t('password_min'));
    if (password !== confirm) return setError(t('password_mismatch'));
    setIsLoading(true);
    try {
      const result = await resetPassword({ password, ...tokens });
      if (result.success) setDone(true);
      else setError(result.error === 'password_min' ? t('password_min') : t('reset_invalid'));
    } catch {
      setError(t('error_generic'));
    }
    setIsLoading(false);
  }

  if (done) {
    return (
      <div role="status" className="flex flex-col items-center gap-4 text-center">
        <span className="flex size-14 items-center justify-center rounded-full bg-teal-50 text-teal-700">
          <CheckCircle2 className="size-7" aria-hidden="true" />
        </span>
        <p className="text-sm leading-relaxed text-slate-700">{t('reset_success')}</p>
        <Link href="/auth/login" className="flex h-11 w-full items-center justify-center rounded-md bg-orange-700 text-sm font-semibold text-white hover:bg-orange-800">
          {t('go_login')}
        </Link>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-col gap-1.5">
        <h1 className="text-2xl font-bold tracking-tight text-slate-900">{t('reset_title')}</h1>
        <p className="text-sm text-slate-600">{t('reset_desc')}</p>
      </div>
      <form onSubmit={onSubmit} noValidate className="flex flex-col gap-4">
        {error && (
          <p role="alert" className="flex items-start gap-2 rounded-md border border-red-100 bg-red-50 p-3 text-sm text-red-700">
            <ShieldAlert className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
            {error}
          </p>
        )}
        <div className="flex flex-col gap-1.5">
          <label htmlFor="rp-password" className="text-sm font-medium text-slate-900">{t('new_password')}</label>
          <PasswordInput id="rp-password" autoComplete="new-password" value={password} onChange={(e) => setPassword(e.target.value)} disabled={isLoading || !tokens} />
        </div>
        <div className="flex flex-col gap-1.5">
          <label htmlFor="rp-confirm" className="text-sm font-medium text-slate-900">{t('confirm_password')}</label>
          <PasswordInput id="rp-confirm" autoComplete="new-password" value={confirm} onChange={(e) => setConfirm(e.target.value)} disabled={isLoading || !tokens} />
        </div>
        <button type="submit" disabled={isLoading || !tokens} className="flex h-11 items-center justify-center gap-2 rounded-md bg-orange-700 text-sm font-semibold text-white hover:bg-orange-800 disabled:opacity-60">
          {isLoading && <Loader2 className="size-4 animate-spin" aria-hidden="true" />}
          {isLoading ? t('processing') : t('reset_submit')}
        </button>
        <Link href="/auth/forgot-password" className="text-center text-sm font-medium text-slate-600 hover:text-slate-900">
          {t('forgot_title')}
        </Link>
      </form>
    </div>
  );
}
