'use client';

import { useState } from 'react';
import { useTranslations } from 'next-intl';
import { EyeOff, Loader2 } from 'lucide-react';
import { useRouter } from '@/i18n/navigation';

/** Ngừng hiển thị cơ sở (xoá mềm). Còn yêu cầu đặt chưa xử lý → hỏi lại trước khi ép ngừng. */
export function ServiceDeactivateButton({ id, name }: { id: string; name: string }) {
  const t = useTranslations('partner_services');
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const run = async () => {
    if (!window.confirm(t('deactivate_confirm', { name }))) return;
    setBusy(true);
    setError('');
    try {
      let res = await fetch(`/api/partner/services/${id}`, { method: 'DELETE' });
      let json = await res.json().catch(() => null);
      if (res.status === 409 && json?.code === 'open_bookings') {
        if (!window.confirm(t('deactivate_open_bookings', { count: json.open_bookings }))) return;
        res = await fetch(`/api/partner/services/${id}?force=1`, { method: 'DELETE' });
        json = await res.json().catch(() => null);
      }
      if (!res.ok || !json?.success) throw new Error();
      router.refresh();
    } catch {
      setError(t('err_save'));
    } finally {
      setBusy(false);
    }
  };

  return (
    <>
      <button
        type="button"
        onClick={run}
        disabled={busy}
        className="flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold text-red-600 hover:bg-red-50 disabled:opacity-60 dark:hover:bg-red-950/30"
      >
        {busy ? <Loader2 className="size-3.5 animate-spin" aria-hidden="true" /> : <EyeOff className="size-3.5" aria-hidden="true" />}
        {t('deactivate')}
      </button>
      {error && (
        <span role="alert" className="text-xs text-red-600">
          {error}
        </span>
      )}
    </>
  );
}
