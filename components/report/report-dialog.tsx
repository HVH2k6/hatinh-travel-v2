'use client';

import * as React from 'react';
import { CheckCircle2, Flag, Loader2 } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Textarea } from '@/components/ui/textarea';
import { Input } from '@/components/ui/input';
import { useAuth } from '@/providers/auth-provider';
import { COMMUNITY_REPORT_REASONS, INFO_REPORT_REASONS, REVIEW_REPORT_REASONS, type ReportTarget } from '@/lib/reports';
import { useRequireLogin } from '@/components/community/shared';
import { cn } from '@/lib/utils';

interface ReportDialogProps {
  targetType: ReportTarget;
  targetId: string;
  // Tên đối tượng hiện trong mô tả của hộp thoại
  targetName?: string;
  // Nút mở: "button" (nút viền), "link" (chữ nhỏ, dùng trong đánh giá), "menu" (dòng trong menu "…")
  // hoặc "none" (không có nút; mở bằng `open` / `onOpenChange` từ menu "…" bên ngoài)
  trigger?: 'button' | 'link' | 'menu' | 'none';
  className?: string;
  open?: boolean;
  onOpenChange?: (open: boolean) => void;
}

const COMMUNITY_TARGETS: ReportTarget[] = ['post', 'comment', 'question', 'answer'];

// Hộp thoại "Báo thông tin sai" / "Báo cáo đánh giá" / "Báo cáo nội dung cộng đồng" → POST /api/reports
export function ReportDialog({
  targetType,
  targetId,
  targetName,
  trigger = 'button',
  className,
  open: controlledOpen,
  onOpenChange,
}: ReportDialogProps) {
  const t = useTranslations('report');
  const { user } = useAuth();
  const isCommunity = COMMUNITY_TARGETS.includes(targetType);
  const isReview = targetType === 'review' || isCommunity;
  const reasons = isCommunity ? COMMUNITY_REPORT_REASONS : isReview ? REVIEW_REPORT_REASONS : INFO_REPORT_REASONS;
  const requireLogin = useRequireLogin();

  const [uncontrolledOpen, setUncontrolledOpen] = React.useState(false);
  const open = controlledOpen ?? uncontrolledOpen;
  const setOpen = (next: boolean) => {
    setUncontrolledOpen(next);
    onOpenChange?.(next);
  };
  const [reason, setReason] = React.useState<string>(reasons[0]);
  const [message, setMessage] = React.useState('');
  const [email, setEmail] = React.useState('');
  const [honeypot, setHoneypot] = React.useState('');
  const [state, setState] = React.useState<'idle' | 'sending' | 'done' | 'error'>('idle');

  const reset = () => {
    setReason(reasons[0]);
    setMessage('');
    setEmail('');
    setState('idle');
  };

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    setState('sending');
    try {
      const res = await fetch('/api/reports', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          target_type: targetType,
          target_id: targetId,
          reason,
          message,
          contact_email: user ? '' : email,
          website: honeypot,
        }),
      });
      setState(res.ok ? 'done' : 'error');
    } catch {
      setState('error');
    }
  };

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        // Báo cáo nội dung cộng đồng cần đăng nhập (ngưỡng tự ẩn đếm theo người báo cáo)
        if (next && isCommunity && !requireLogin()) return;
        setOpen(next);
        if (!next) reset();
      }}
    >
      {trigger !== 'none' && <DialogTrigger asChild>
        {trigger === 'menu' ? (
          <button
            type="button"
            className={cn('flex w-full items-center gap-2 rounded-md px-3 py-2 text-left text-sm text-slate-700 hover:bg-slate-100', className)}
          >
            <Flag className="size-4" aria-hidden="true" />
            {t('community_trigger')}
          </button>
        ) : trigger === 'link' ? (
          <button
            type="button"
            className={cn('inline-flex items-center gap-1 rounded text-xs font-medium text-slate-500 hover:text-slate-900', className)}
          >
            <Flag className="size-3.5" aria-hidden="true" />
            {isCommunity ? t('community_trigger') : t('review_trigger')}
          </button>
        ) : (
          <Button type="button" variant="ghost" className={cn('gap-2 text-slate-600', className)}>
            <Flag className="size-4" aria-hidden="true" />
            {t('info_trigger')}
          </Button>
        )}
      </DialogTrigger>}
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>{isCommunity ? t('community_title') : isReview ? t('review_title') : t('info_title')}</DialogTitle>
          <DialogDescription>
            {isCommunity ? t('community_desc') : isReview ? t('review_desc') : t('info_desc', { name: targetName ?? '' })}
          </DialogDescription>
        </DialogHeader>

        {state === 'done' ? (
          <div className="flex flex-col items-center gap-3 py-6 text-center">
            <CheckCircle2 className="size-10 text-teal-700" aria-hidden="true" />
            <p className="font-semibold text-slate-900">{t('thanks_title')}</p>
            <p className="text-sm text-slate-600">{t('thanks_desc')}</p>
            <Button type="button" variant="outline" onClick={() => setOpen(false)}>
              {t('close')}
            </Button>
          </div>
        ) : (
          <form onSubmit={submit} className="flex flex-col gap-4">
            <fieldset className="flex flex-col gap-2">
              <legend className="mb-1 text-sm font-semibold text-slate-900">{t('reason_label')}</legend>
              {reasons.map((key) => (
                <label
                  key={key}
                  className={cn(
                    'flex cursor-pointer items-center gap-3 rounded-md border px-3 py-2.5 text-sm transition-colors',
                    reason === key ? 'border-orange-700 bg-orange-50 text-slate-900' : 'border-slate-200 text-slate-700 hover:bg-slate-50',
                  )}
                >
                  <input
                    type="radio"
                    name="reason"
                    value={key}
                    checked={reason === key}
                    onChange={() => setReason(key)}
                    className="size-4 accent-orange-700"
                  />
                  {t(`reasons.${key}`)}
                </label>
              ))}
            </fieldset>

            <label className="flex flex-col gap-1.5 text-sm font-semibold text-slate-900">
              {t('message_label')}
              <Textarea
                value={message}
                onChange={(e) => setMessage(e.target.value)}
                maxLength={1000}
                placeholder={isReview ? t('review_placeholder') : t('info_placeholder')}
                className="h-24 resize-none font-normal"
              />
            </label>

            {!user && (
              <label className="flex flex-col gap-1.5 text-sm font-semibold text-slate-900">
                {t('email_label')}
                <Input type="email" value={email} onChange={(e) => setEmail(e.target.value)} maxLength={200} autoComplete="email" className="font-normal" />
                <span className="text-xs font-normal text-slate-500">{t('email_hint')}</span>
              </label>
            )}

            {/* Bẫy bot: người dùng thật không thấy ô này */}
            <input
              type="text"
              name="website"
              tabIndex={-1}
              autoComplete="off"
              value={honeypot}
              onChange={(e) => setHoneypot(e.target.value)}
              className="hidden"
              aria-hidden="true"
            />

            {state === 'error' && (
              <p role="alert" className="text-sm text-red-700">
                {t('error')}
              </p>
            )}

            <div className="flex justify-end gap-2">
              <Button type="button" variant="ghost" onClick={() => setOpen(false)}>
                {t('cancel')}
              </Button>
              <Button type="submit" disabled={state === 'sending'} className="gap-2">
                {state === 'sending' && <Loader2 className="size-4 animate-spin" aria-hidden="true" />}
                {t('submit')}
              </Button>
            </div>
          </form>
        )}
      </DialogContent>
    </Dialog>
  );
}
