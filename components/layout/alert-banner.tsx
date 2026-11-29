'use client';

import * as React from 'react';
import { AlertTriangle, Info, OctagonAlert, X } from 'lucide-react';
import { useTranslations } from 'next-intl';
import type { SiteAlert } from '@/lib/data/alerts';
import { cn } from '@/lib/utils';

const STORAGE_KEY = 'dismissed-alerts';

const STYLES = {
  info: { box: 'border-blue-200 bg-blue-50 text-blue-950', icon: Info },
  warning: { box: 'border-amber-200 bg-amber-50 text-amber-950', icon: AlertTriangle },
  danger: { box: 'border-red-200 bg-red-50 text-red-950', icon: OctagonAlert },
} as const;

function readDismissed(): string[] {
  try {
    return JSON.parse(localStorage.getItem(STORAGE_KEY) || '[]');
  } catch {
    return [];
  }
}

// Banner cảnh báo toàn site. Cảnh báo "danger" không cho ẩn.
export function AlertBanner({ alerts }: { alerts: SiteAlert[] }) {
  const t = useTranslations('alerts');
  // Render sẵn trên server (ai cũng thấy ngay); sau khi hydrate mới ẩn những cái người dùng đã tắt
  const [dismissed, setDismissed] = React.useState<string[]>([]);

  React.useEffect(() => {
    setDismissed(readDismissed());
  }, []);

  const visible = alerts.filter((a) => a.level === 'danger' || !dismissed.includes(a.version));
  if (visible.length === 0) return null;

  const dismiss = (version: string) => {
    const next = [...readDismissed().filter((v) => alerts.some((a) => a.version === v)), version];
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
    } catch {}
    setDismissed(next);
  };

  return (
    <div className="flex flex-col">
      {visible.map((alert) => {
        const style = STYLES[alert.level];
        const Icon = style.icon;
        return (
          <div key={alert.id} role={alert.level === 'info' ? 'status' : 'alert'} className={cn('border-b', style.box)}>
            <div className="mx-auto flex max-w-[1200px] items-start gap-3 px-4 py-2.5 text-sm sm:px-6">
              <Icon className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
              <p className="flex-1">
                {alert.message}
                {alert.link && (
                  <>
                    {' '}
                    <a
                      href={alert.link}
                      className="font-semibold underline underline-offset-2"
                      {...(alert.link.startsWith('http') ? { target: '_blank', rel: 'noopener noreferrer' } : {})}
                    >
                      {t('details')}
                    </a>
                  </>
                )}
              </p>
              {alert.level !== 'danger' && (
                <button
                  type="button"
                  onClick={() => dismiss(alert.version)}
                  aria-label={t('dismiss')}
                  className="-m-1 rounded p-1 opacity-70 hover:opacity-100"
                >
                  <X className="size-4" aria-hidden="true" />
                </button>
              )}
            </div>
          </div>
        );
      })}
    </div>
  );
}
