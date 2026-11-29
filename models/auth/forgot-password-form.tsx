'use client';

import { useState } from 'react';
import { Loader2, MailOpen, ShieldAlert } from 'lucide-react';
import { useLocale, useTranslations } from 'next-intl';
import { Link } from '@/i18n/navigation';
import { requestPasswordReset } from '@/actions/account';
import { authInputClass } from '@/components/auth/password-input';

export default function ForgotPasswordForm() {
  const t = useTranslations('auth');
  const locale = useLocale();
  const [email, setEmail] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState('');
  const [sent, setSent] = useState(false);

  async function onSubmit(event: React.FormEvent) {
    event.preventDefault();
    setError('');
    if (!/^\S+@\S+\.\S+$/.test(email)) return setError(t('email_invalid'));
    setIsLoading(true);
    try {
      const result = await requestPasswordReset(email, locale);
      if (result.success) setSent(true);
      else setError(result.error === 'email_invalid' ? t('email_invalid') : t('error_generic'));
    } catch {
      setError(t('error_generic'));
    }
    setIsLoading(false);
  }

  if (sent) {
    return (
      <div role="status" className="flex flex-col items-center gap-4 text-center">
        <span className="flex size-14 items-center justify-center rounded-full bg-orange-50 text-orange-700">
          <MailOpen className="size-7" aria-hidden="true" />
        </span>
        <h1 className="text-2xl font-bold tracking-tight text-slate-900">{t('forgot_sent_title')}</h1>
        <p className="text-sm leading-relaxed text-slate-600">{t('forgot_sent_desc', { email })}</p>
        <Link href="/auth/login" className="flex h-11 w-full items-center justify-center rounded-md border border-slate-200 text-sm font-semibold text-slate-900 hover:bg-slate-50">
          {t('back_to_login')}
        </Link>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-col gap-1.5">
        <h1 className="text-2xl font-bold tracking-tight text-slate-900">{t('forgot_title')}</h1>
        <p className="text-sm text-slate-600">{t('forgot_desc')}</p>
      </div>
      <form onSubmit={onSubmit} noValidate className="flex flex-col gap-4">
        {error && (
          <p role="alert" className="flex items-start gap-2 rounded-md border border-red-100 bg-red-50 p-3 text-sm text-red-700">
            <ShieldAlert className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
            {error}
          </p>
        )}
        <div className="flex flex-col gap-1.5">
          <label htmlFor="fp-email" className="text-sm font-medium text-slate-900">{t('email')}</label>
          <input id="fp-email" type="email" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} disabled={isLoading} className={authInputClass} />
        </div>
        <button type="submit" disabled={isLoading} className="flex h-11 items-center justify-center gap-2 rounded-md bg-orange-700 text-sm font-semibold text-white hover:bg-orange-800 disabled:opacity-70">
          {isLoading && <Loader2 className="size-4 animate-spin" aria-hidden="true" />}
          {isLoading ? t('processing') : t('forgot_submit')}
        </button>
        <Link href="/auth/login" className="text-center text-sm font-medium text-slate-600 hover:text-slate-900">
          {t('back_to_login')}
        </Link>
      </form>
    </div>
  );
}
