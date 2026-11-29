'use client';

import { useEffect, useRef, useState } from 'react';
import { CheckCircle2, Loader2, XCircle } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { Link } from '@/i18n/navigation';
import { confirmEmailToken } from '@/actions/account';

type Status = 'loading' | 'success' | 'error';

export default function ConfirmEmailView({ tokenHash, type }: { tokenHash?: string; type?: string }) {
  const t = useTranslations('auth');
  const [status, setStatus] = useState<Status>('loading');
  const called = useRef(false);

  useEffect(() => {
    // Chặn gọi 2 lần do React Strict Mode
    if (called.current) return;
    called.current = true;

    // 1) Mẫu email tuỳ chỉnh: ?token_hash=…&type=… → xác thực trên server
    if (tokenHash && type) {
      confirmEmailToken(tokenHash, type)
        .then((r) => setStatus(r.success ? 'success' : 'error'))
        .catch(() => setStatus('error'));
      return;
    }

    // 2) Mẫu mặc định: Supabase đã xác thực rồi chuyển về kèm #access_token=… hoặc #error=…
    const hash = new URLSearchParams(window.location.hash.slice(1));
    window.history.replaceState(null, '', window.location.pathname);
    setStatus(hash.get('access_token') && !hash.get('error') ? 'success' : 'error');
  }, [tokenHash, type]);

  return (
    <div role="status" aria-live="polite" className="flex flex-col items-center gap-4 text-center">
      {status === 'loading' && (
        <>
          <Loader2 className="size-10 animate-spin text-orange-700" aria-hidden="true" />
          <p className="text-sm text-slate-600">{t('confirm_loading')}</p>
        </>
      )}
      {status !== 'loading' && (
        <>
          <span
            className={
              status === 'success'
                ? 'flex size-14 items-center justify-center rounded-full bg-teal-50 text-teal-700'
                : 'flex size-14 items-center justify-center rounded-full bg-red-50 text-red-600'
            }
          >
            {status === 'success' ? <CheckCircle2 className="size-7" aria-hidden="true" /> : <XCircle className="size-7" aria-hidden="true" />}
          </span>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">
            {status === 'success' ? t('confirm_success_title') : t('confirm_error_title')}
          </h1>
          <p className="text-sm leading-relaxed text-slate-600">
            {status === 'success' ? t('confirm_success') : t('confirm_error')}
          </p>
          <Link href="/auth/login" className="flex h-11 w-full items-center justify-center rounded-md bg-orange-700 text-sm font-semibold text-white hover:bg-orange-800">
            {t('go_login')}
          </Link>
        </>
      )}
    </div>
  );
}
