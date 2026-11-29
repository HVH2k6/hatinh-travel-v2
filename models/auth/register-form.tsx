'use client';

import { useState } from 'react';
import { CheckCircle2, Loader2, MailOpen, ShieldAlert } from 'lucide-react';
import { useLocale, useTranslations } from 'next-intl';

import { Link } from '@/i18n/navigation';
import { handleServerRegister } from '@/actions/handle-auth';
import { PasswordInput, authInputClass } from '@/components/auth/password-input';
import { GoogleButton } from '@/components/auth/google-button';

export default function RegisterForm({ next }: { next: string }) {
  const t = useTranslations('auth');
  const locale = useLocale();

  const [username, setUsername] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');
  const [done, setDone] = useState<null | { requiresVerification: boolean }>(null);

  async function onSubmit(event: React.FormEvent) {
    event.preventDefault();
    setErrorMessage('');
    if (!/^\S+@\S+\.\S+$/.test(email)) return setErrorMessage(t('email_invalid'));
    if (password.length < 6) return setErrorMessage(t('password_min'));
    if (password !== confirm) return setErrorMessage(t('password_mismatch'));

    setIsLoading(true);
    try {
      const result = await handleServerRegister({ email, password, username: username.trim() || undefined }, locale);
      if (result.success) {
        setDone({ requiresVerification: result.requiresVerification ?? true });
      } else {
        setErrorMessage(result.error || t('error_generic'));
      }
    } catch {
      setErrorMessage(t('error_generic'));
    }
    setIsLoading(false);
  }

  if (done) {
    return (
      <div role="status" className="flex flex-col items-center gap-4 text-center">
        <span className="flex size-14 items-center justify-center rounded-full bg-orange-50 text-orange-700">
          {done.requiresVerification ? <MailOpen className="size-7" aria-hidden="true" /> : <CheckCircle2 className="size-7" aria-hidden="true" />}
        </span>
        <h1 className="text-2xl font-bold tracking-tight text-slate-900">
          {done.requiresVerification ? t('register_success_title') : t('confirm_success_title')}
        </h1>
        <p className="text-sm leading-relaxed text-slate-600">
          {done.requiresVerification ? t('register_success_desc', { email }) : t('confirm_success')}
        </p>
        <Link
          href={next === '/' ? '/auth/login' : `/auth/login?next=${encodeURIComponent(next)}`}
          className="flex h-11 w-full items-center justify-center rounded-md border border-slate-200 text-sm font-semibold text-slate-900 hover:bg-slate-50"
        >
          {t('back_to_login')}
        </Link>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-col gap-1.5">
        <h1 className="text-2xl font-bold tracking-tight text-slate-900">{t('register_title')}</h1>
        <p className="text-sm text-slate-600">
          {t('have_account')}{' '}
          <Link href={next === '/' ? '/auth/login' : `/auth/login?next=${encodeURIComponent(next)}`} className="font-semibold text-orange-700 hover:text-orange-800">
            {t('login_link')}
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
          <label htmlFor="reg-name" className="text-sm font-medium text-slate-900">{t('username')}</label>
          <input id="reg-name" autoComplete="nickname" value={username} onChange={(e) => setUsername(e.target.value)} disabled={isLoading} className={authInputClass} />
        </div>
        <div className="flex flex-col gap-1.5">
          <label htmlFor="reg-email" className="text-sm font-medium text-slate-900">{t('email')}</label>
          <input id="reg-email" type="email" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} disabled={isLoading} placeholder="ban@email.com" className={authInputClass} />
        </div>
        <div className="flex flex-col gap-1.5">
          <label htmlFor="reg-password" className="text-sm font-medium text-slate-900">{t('password')}</label>
          <PasswordInput id="reg-password" autoComplete="new-password" value={password} onChange={(e) => setPassword(e.target.value)} disabled={isLoading} />
        </div>
        <div className="flex flex-col gap-1.5">
          <label htmlFor="reg-confirm" className="text-sm font-medium text-slate-900">{t('confirm_password')}</label>
          <PasswordInput id="reg-confirm" autoComplete="new-password" value={confirm} onChange={(e) => setConfirm(e.target.value)} disabled={isLoading} />
        </div>

        <button
          type="submit"
          disabled={isLoading}
          className="flex h-11 items-center justify-center gap-2 rounded-md bg-orange-700 text-sm font-semibold text-white transition-colors hover:bg-orange-800 disabled:opacity-70"
        >
          {isLoading && <Loader2 className="size-4 animate-spin" aria-hidden="true" />}
          {isLoading ? t('processing') : t('submit_register')}
        </button>
      </form>
    </div>
  );
}
