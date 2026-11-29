'use client';

import { useState } from 'react';
import { Loader2, ShieldAlert } from 'lucide-react';
import { useLocale, useTranslations } from 'next-intl';

import { Link, useRouter } from '@/i18n/navigation';
import { useAuth } from '@/providers/auth-provider';
import { handleServerLogin } from '@/actions/handle-auth';
import { PasswordInput, authInputClass } from '@/components/auth/password-input';
import { GoogleButton } from '@/components/auth/google-button';

interface LoginFormProps {
  // Đường dẫn quay lại sau khi đăng nhập (đã kiểm tra là đường dẫn nội bộ)
  next: string;
  initialError?: string | null;
}

export default function LoginForm({ next, initialError }: LoginFormProps) {
  const t = useTranslations('auth');
  const locale = useLocale();
  const router = useRouter();
  const { setUser } = useAuth();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [remember, setRemember] = useState(true);
  const [isLoading, setIsLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState(initialError ?? '');

  async function onSubmit(event: React.FormEvent) {
    event.preventDefault();
    setErrorMessage('');
    if (!/^\S+@\S+\.\S+$/.test(email)) return setErrorMessage(t('email_invalid'));
    if (password.length < 6) return setErrorMessage(t('password_min'));

    setIsLoading(true);
    try {
      const result = await handleServerLogin({ email, password, remember }, locale);
      if (result.success) {
        setUser(result.user as any);
        router.push(next);
        router.refresh();
        return;
      }
      setErrorMessage(result.error || t('error_generic'));
    } catch {
      setErrorMessage(t('error_generic'));
    }
    setIsLoading(false);
  }

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-col gap-1.5">
        <h1 className="text-2xl font-bold tracking-tight text-slate-900">{t('login_title')}</h1>
        <p className="text-sm text-slate-600">
          {t('no_account')}{' '}
          <Link href={next === '/' ? '/auth/register' : `/auth/register?next=${encodeURIComponent(next)}`} className="font-semibold text-orange-700 hover:text-orange-800">
            {t('register_link')}
          </Link>
        </p>
      </div>

      <GoogleButton next={next} />

      <form onSubmit={onSubmit} noValidate className="flex flex-col gap-4">
        {errorMessage && (
          <p role="alert" className="flex items-start gap-2 rounded-md border border-red-100 bg-red-50 p-3 text-sm text-red-700">
            <ShieldAlert className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
            {errorMessage}
          </p>
        )}

        <div className="flex flex-col gap-1.5">
          <label htmlFor="login-email" className="text-sm font-medium text-slate-900">{t('email')}</label>
          <input
            id="login-email"
            type="email"
            autoComplete="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            disabled={isLoading}
            placeholder="ban@email.com"
            className={authInputClass}
          />
        </div>

        <div className="flex flex-col gap-1.5">
          <div className="flex items-baseline justify-between">
            <label htmlFor="login-password" className="text-sm font-medium text-slate-900">{t('password')}</label>
            <Link href="/auth/forgot-password" className="text-sm font-medium text-orange-700 hover:text-orange-800">
              {t('forgot_link')}
            </Link>
          </div>
          <PasswordInput
            id="login-password"
            autoComplete="current-password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            disabled={isLoading}
          />
        </div>

        <label className="flex items-center gap-2 text-sm text-slate-700">
          <input
            type="checkbox"
            checked={remember}
            onChange={(e) => setRemember(e.target.checked)}
            className="size-4 accent-orange-700"
          />
          {t('remember')}
        </label>

        <button
          type="submit"
          disabled={isLoading}
          className="flex h-11 items-center justify-center gap-2 rounded-md bg-orange-700 text-sm font-semibold text-white transition-colors hover:bg-orange-800 disabled:opacity-70"
        >
          {isLoading && <Loader2 className="size-4 animate-spin" aria-hidden="true" />}
          {isLoading ? t('processing') : t('submit_login')}
        </button>
      </form>
    </div>
  );
}
