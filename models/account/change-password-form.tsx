'use client';

import { useState } from 'react';
import { CheckCircle2, Loader2, ShieldAlert } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { changePassword } from '@/actions/account';
import { PasswordInput } from '@/components/auth/password-input';

export default function ChangePasswordForm() {
  const t = useTranslations('account');
  const ta = useTranslations('auth');
  const [current, setCurrent] = useState('');
  const [next, setNext] = useState('');
  const [confirm, setConfirm] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null);

  async function onSubmit(event: React.FormEvent) {
    event.preventDefault();
    setMessage(null);
    if (next.length < 6) return setMessage({ ok: false, text: ta('password_min') });
    if (next !== confirm) return setMessage({ ok: false, text: ta('password_mismatch') });

    setIsLoading(true);
    const result = await changePassword({ currentPassword: current, newPassword: next }).catch(() => null);
    if (result?.success) {
      setMessage({ ok: true, text: t('password_changed') });
      setCurrent('');
      setNext('');
      setConfirm('');
    } else {
      const error = result && !result.success ? result.error : 'generic';
      setMessage({ ok: false, text: error === 'wrong_password' ? t('wrong_password') : ta('error_generic') });
    }
    setIsLoading(false);
  }

  return (
    <form onSubmit={onSubmit} noValidate className="flex max-w-lg flex-col gap-5 rounded-xl border border-slate-200 bg-white p-6">
      <div className="flex flex-col gap-1">
        <h2 className="text-lg font-semibold text-slate-900">{t('security_title')}</h2>
        <p className="text-sm text-slate-600">{t('security_desc')}</p>
      </div>
      {message && (
        <p
          role={message.ok ? 'status' : 'alert'}
          className={
            message.ok
              ? 'flex items-center gap-2 rounded-md border border-teal-100 bg-teal-50 p-3 text-sm text-teal-800'
              : 'flex items-center gap-2 rounded-md border border-red-100 bg-red-50 p-3 text-sm text-red-700'
          }
        >
          {message.ok ? <CheckCircle2 className="size-4 shrink-0" aria-hidden="true" /> : <ShieldAlert className="size-4 shrink-0" aria-hidden="true" />}
          {message.text}
        </p>
      )}
      <div className="flex flex-col gap-1.5">
        <label htmlFor="cp-current" className="text-sm font-medium text-slate-900">{t('current_password')}</label>
        <PasswordInput id="cp-current" autoComplete="current-password" value={current} onChange={(e) => setCurrent(e.target.value)} disabled={isLoading} />
      </div>
      <div className="flex flex-col gap-1.5">
        <label htmlFor="cp-new" className="text-sm font-medium text-slate-900">{t('new_password')}</label>
        <PasswordInput id="cp-new" autoComplete="new-password" value={next} onChange={(e) => setNext(e.target.value)} disabled={isLoading} />
      </div>
      <div className="flex flex-col gap-1.5">
        <label htmlFor="cp-confirm" className="text-sm font-medium text-slate-900">{t('confirm_password')}</label>
        <PasswordInput id="cp-confirm" autoComplete="new-password" value={confirm} onChange={(e) => setConfirm(e.target.value)} disabled={isLoading} />
      </div>
      <button type="submit" disabled={isLoading} className="flex h-10 items-center justify-center gap-2 self-start rounded-md bg-orange-700 px-5 text-sm font-semibold text-white hover:bg-orange-800 disabled:opacity-70">
        {isLoading && <Loader2 className="size-4 animate-spin" aria-hidden="true" />}
        {t('change_password')}
      </button>
    </form>
  );
}
