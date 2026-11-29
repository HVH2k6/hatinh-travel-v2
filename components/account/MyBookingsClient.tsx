'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { AlertCircle, CheckCircle2, Clock, Compass, Hotel, RefreshCw, Star, XCircle, type LucideIcon } from 'lucide-react';
import { useFormatter, useLocale, useTranslations } from 'next-intl';
import { Link } from '@/i18n/navigation';
import { useAuth } from '@/providers/auth-provider';
import { cn } from '@/lib/utils';

type Status = 'pending' | 'confirmed' | 'completed' | 'rejected' | 'cancelled';
type Action = 'confirm' | 'reject' | 'cancel' | 'complete';
type Target = 'guide' | 'service';

interface GuideBooking {
  id: string;
  booking_code: string;
  tour_date: string;
  end_date: string | null;
  session: string;
  group_size: number;
  itinerary_route: string | null;
  notes: string | null;
  total_price: number;
  status: Status;
  rejection_reason: string | null;
  cancellation_reason: string | null;
  created_at: string;
  has_reviewed: boolean;
  customer: { id: string; name: string; phone: string | null };
  guide: { name: string; slug: string; phone: string };
}

interface ServiceBooking {
  id: string;
  booking_code: string;
  checkin_date: string;
  checkout_date: string | null;
  adults_count: number;
  children_count: number;
  special_requests: string | null;
  estimated_total: number;
  status: Status;
  rejection_reason: string | null;
  created_at: string;
  customer_name: string;
  customer_phone: string;
  is_owner: boolean;
  is_customer: boolean;
  has_reviewed: boolean;
  provider: { id: string; name: string; address: string };
}

interface Modal {
  type: 'cancel' | 'reject' | 'review';
  target: Target;
  bookingId: string;
}

const STATUS_STYLE: Record<Status, { icon: LucideIcon; cls: string }> = {
  confirmed: { icon: CheckCircle2, cls: 'border-emerald-200 bg-emerald-50 text-emerald-700' },
  pending: { icon: Clock, cls: 'border-amber-200 bg-amber-50 text-amber-700' },
  completed: { icon: CheckCircle2, cls: 'border-blue-200 bg-blue-50 text-blue-700' },
  rejected: { icon: XCircle, cls: 'border-red-200 bg-red-50 text-red-700' },
  cancelled: { icon: AlertCircle, cls: 'border-slate-200 bg-slate-100 text-slate-600' },
};

const btn = {
  primary: 'rounded-xl bg-orange-600 px-4 py-2 text-xs font-bold text-white hover:bg-orange-700 disabled:opacity-50',
  success: 'rounded-xl bg-emerald-600 px-4 py-2 text-xs font-bold text-white hover:bg-emerald-700 disabled:opacity-50',
  info: 'rounded-xl bg-blue-600 px-4 py-2 text-xs font-bold text-white hover:bg-blue-700 disabled:opacity-50',
  danger: 'rounded-xl border border-red-200 bg-red-50 px-4 py-2 text-xs font-bold text-red-700 hover:bg-red-100',
  ghost: 'rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-100 dark:border-stone-700 dark:bg-stone-800 dark:text-stone-300',
};

function StatusBadge({ status, label }: { status: Status; label: string }) {
  const s = STATUS_STYLE[status] ?? STATUS_STYLE.pending;
  const Icon = s.icon;
  return (
    <span className={cn('inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-xs font-bold', s.cls)}>
      <Icon className="size-3.5" aria-hidden="true" />
      {label}
    </span>
  );
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div>
      <span className="block text-[11px] font-semibold uppercase text-slate-400">{label}</span>
      {children}
    </div>
  );
}

function Empty({ icon: Icon, title, desc, href, cta }: { icon: LucideIcon; title: string; desc: string; href: string; cta: string }) {
  return (
    <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-12 text-center dark:border-stone-800 dark:bg-stone-900/50">
      <Icon className="mx-auto mb-2 size-12 text-slate-400 opacity-60" aria-hidden="true" />
      <h2 className="font-bold text-slate-800 dark:text-stone-200">{title}</h2>
      <p className="mt-1 text-sm text-slate-500">{desc}</p>
      <Link href={href} className={cn(btn.primary, 'mt-4 inline-block')}>
        {cta}
      </Link>
    </div>
  );
}

export function MyBookingsClient() {
  const t = useTranslations('bookings');
  const tg = useTranslations('tour_guides');
  const locale = useLocale();
  const format = useFormatter();
  const { user } = useAuth();

  const [tab, setTab] = useState<Target>('guide');
  const [guideBookings, setGuideBookings] = useState<GuideBooking[]>([]);
  const [serviceBookings, setServiceBookings] = useState<ServiceBooking[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState(false);
  const [notice, setNotice] = useState<{ kind: 'ok' | 'error'; text: string } | null>(null);

  const [modal, setModal] = useState<Modal | null>(null);
  const [reason, setReason] = useState('');
  const [rating, setRating] = useState(5);
  const [comment, setComment] = useState('');
  const [busy, setBusy] = useState(false);

  const vnd = (n: number) => format.number(n, { style: 'currency', currency: 'VND', maximumFractionDigits: 0 });
  const date = (d: string) => format.dateTime(new Date(d), { dateStyle: 'medium' });
  // Thông báo lỗi từ API chỉ có tiếng Việt
  const apiMessage = (msg: string | undefined, fallback: string) => (locale === 'vi' && msg ? msg : fallback);

  const fetchBookings = useCallback(async () => {
    setIsLoading(true);
    setLoadError(false);
    try {
      const [rg, rs] = await Promise.all([fetch('/api/guides/bookings'), fetch(`/api/services/booking?locale=${locale}`)]);
      const [jg, js] = await Promise.all([rg.json(), rs.json()]);
      if (jg.success) setGuideBookings(jg.data);
      if (js.success) setServiceBookings(js.data);
      if (!jg.success && !js.success) setLoadError(true);
    } catch {
      setLoadError(true);
    } finally {
      setIsLoading(false);
    }
  }, [locale]);

  useEffect(() => {
    fetchBookings();
  }, [fetchBookings]);

  const closeModal = () => {
    setModal(null);
    setReason('');
    setComment('');
    setRating(5);
  };

  const runAction = async (target: Target, bookingId: string, action: Action, why = '') => {
    setBusy(true);
    setNotice(null);
    try {
      const res = await fetch(target === 'guide' ? `/api/guides/bookings/${bookingId}` : `/api/services/booking/${bookingId}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action, reason: why, rejection_reason: why }),
      });
      const json = await res.json();
      if (!res.ok || !json.success) throw new Error(apiMessage(json.message, t('action_failed')));
      setNotice({ kind: 'ok', text: t(`done_${action}`) });
      closeModal();
      fetchBookings();
    } catch (e) {
      setNotice({ kind: 'error', text: e instanceof Error ? e.message : t('action_failed') });
    } finally {
      setBusy(false);
    }
  };

  const submitReview = async () => {
    if (!modal) return;
    setBusy(true);
    setNotice(null);
    try {
      const res = await fetch(modal.target === 'guide' ? '/api/guides/reviews' : '/api/services/reviews', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        // Cơ sở dịch vụ được API suy ra từ booking_id
        body: JSON.stringify({ booking_id: modal.bookingId, rating, comment }),
      });
      const json = await res.json();
      if (!res.ok || !json.success) throw new Error(apiMessage(json.message, t('review_failed')));
      setNotice({ kind: 'ok', text: t('review_thanks') });
      closeModal();
      fetchBookings();
    } catch (e) {
      setNotice({ kind: 'error', text: e instanceof Error ? e.message : t('review_failed') });
    } finally {
      setBusy(false);
    }
  };

  const cardClass = 'space-y-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6 dark:border-stone-800 dark:bg-stone-900';
  const sessionLabel = (s: string) => (tg.has(`session_${s}`) ? tg(`session_${s}`) : s);

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 pb-4 dark:border-stone-800">
        <div role="tablist" className="flex gap-2 overflow-x-auto">
          {(
            [
              ['guide', Compass, t('tab_guides', { count: guideBookings.length })],
              ['service', Hotel, t('tab_services', { count: serviceBookings.length })],
            ] as const
          ).map(([id, Icon, label]) => (
            <button
              key={id}
              type="button"
              role="tab"
              aria-selected={tab === id}
              onClick={() => setTab(id)}
              className={cn(
                'flex shrink-0 items-center gap-2 rounded-xl px-4 py-2.5 text-xs font-bold transition-all',
                tab === id
                  ? 'bg-orange-600 text-white shadow-md'
                  : 'border border-slate-200 bg-white text-slate-700 hover:bg-slate-100 dark:border-stone-800 dark:bg-stone-900 dark:text-stone-300',
              )}
            >
              <Icon className="size-4" aria-hidden="true" />
              {label}
            </button>
          ))}
        </div>
        <button type="button" onClick={fetchBookings} className="flex items-center gap-1 text-xs text-slate-500 hover:text-orange-600">
          <RefreshCw className={cn('size-3.5', isLoading && 'animate-spin')} aria-hidden="true" />
          {t('refresh')}
        </button>
      </div>

      {notice && (
        <div
          role={notice.kind === 'error' ? 'alert' : 'status'}
          className={cn(
            'flex items-center gap-2 rounded-xl border p-3 text-sm',
            notice.kind === 'ok' ? 'border-emerald-200 bg-emerald-50 text-emerald-700' : 'border-red-200 bg-red-50 text-red-700',
          )}
        >
          {notice.kind === 'ok' ? <CheckCircle2 className="size-4" aria-hidden="true" /> : <AlertCircle className="size-4" aria-hidden="true" />}
          {notice.text}
        </div>
      )}

      {isLoading && guideBookings.length + serviceBookings.length === 0 ? (
        <div className="space-y-3">
          {[0, 1].map((i) => (
            <div key={i} className="h-40 animate-pulse rounded-2xl bg-white dark:bg-stone-900" />
          ))}
        </div>
      ) : loadError ? (
        <p className="rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">{t('load_failed')}</p>
      ) : tab === 'guide' ? (
        <div className="space-y-4">
          {guideBookings.length === 0 ? (
            <Empty icon={Compass} title={t('empty_guides_title')} desc={t('empty_guides_desc')} href="/guides" cta={t('find_guide')} />
          ) : (
            guideBookings.map((b) => {
              const isGuideSide = b.customer.id !== user?.id;
              return (
                <article key={b.id} className={cardClass}>
                  <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3 dark:border-stone-800">
                    <div className="flex items-center gap-2">
                      <span className="font-mono text-xs font-bold text-slate-500">#{b.booking_code}</span>
                      <StatusBadge status={b.status} label={t(`status_${b.status}`)} />
                      {isGuideSide && <span className="rounded-md bg-slate-100 px-2 py-0.5 text-[11px] font-semibold text-slate-600">{t('as_guide')}</span>}
                    </div>
                    <span className="text-xs text-slate-400">{t('created_at', { date: date(b.created_at) })}</span>
                  </div>

                  <div className="grid grid-cols-1 gap-4 text-sm sm:grid-cols-3">
                    <Field label={t('guide')}>
                      <Link href={`/guides/${b.guide.slug}`} className="font-bold text-slate-900 hover:text-orange-600 dark:text-white">
                        {b.guide.name}
                      </Link>
                      <a href={`tel:${b.guide.phone}`} className="block text-slate-500">
                        {b.guide.phone}
                      </a>
                    </Field>
                    <Field label={t('tour_time')}>
                      <span className="font-bold text-slate-900 dark:text-white">
                        {date(b.tour_date)}
                        {b.end_date && ` – ${date(b.end_date)}`}
                      </span>
                      <span className="block text-slate-500">
                        {sessionLabel(b.session)} · {t('group', { count: b.group_size })}
                      </span>
                    </Field>
                    <Field label={t('estimate')}>
                      <span className="text-base font-bold text-orange-600">{b.total_price > 0 ? vnd(b.total_price) : t('contact')}</span>
                      <span className="block text-slate-500">
                        {b.customer.name}
                        {b.customer.phone && ` · ${b.customer.phone}`}
                      </span>
                    </Field>
                  </div>

                  {b.itinerary_route && (
                    <p className="rounded-xl bg-slate-50 p-3 text-sm text-slate-700 dark:bg-stone-950 dark:text-stone-300">
                      <b>{t('route')}</b> {b.itinerary_route}
                    </p>
                  )}
                  {(b.rejection_reason || b.cancellation_reason) && (
                    <p className="rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-700 dark:border-red-900/50 dark:bg-red-950/30 dark:text-red-300">
                      <b>{t('reason')}</b> {b.rejection_reason || b.cancellation_reason}
                    </p>
                  )}

                  <div className="flex flex-wrap items-center justify-end gap-2 border-t border-slate-100 pt-3 dark:border-stone-800">
                    {isGuideSide && b.status === 'pending' && (
                      <>
                        <button type="button" disabled={busy} onClick={() => runAction('guide', b.id, 'confirm')} className={btn.success}>
                          {t('confirm')}
                        </button>
                        <button type="button" onClick={() => setModal({ type: 'reject', target: 'guide', bookingId: b.id })} className={btn.danger}>
                          {t('reject')}
                        </button>
                      </>
                    )}
                    {isGuideSide && b.status === 'confirmed' && (
                      <button type="button" disabled={busy} onClick={() => runAction('guide', b.id, 'complete')} className={btn.info}>
                        {t('complete')}
                      </button>
                    )}
                    {(b.status === 'pending' || b.status === 'confirmed') && (
                      <button type="button" onClick={() => setModal({ type: 'cancel', target: 'guide', bookingId: b.id })} className={btn.ghost}>
                        {t('cancel')}
                      </button>
                    )}
                    {!isGuideSide && b.status === 'completed' && !b.has_reviewed && (
                      <button type="button" onClick={() => setModal({ type: 'review', target: 'guide', bookingId: b.id })} className={cn(btn.primary, 'flex items-center gap-1')}>
                        <Star className="size-3.5" aria-hidden="true" />
                        {t('write_review')}
                      </button>
                    )}
                  </div>
                </article>
              );
            })
          )}
        </div>
      ) : (
        <div className="space-y-4">
          {serviceBookings.length === 0 ? (
            <Empty icon={Hotel} title={t('empty_services_title')} desc={t('empty_services_desc')} href="/services" cta={t('find_service')} />
          ) : (
            serviceBookings.map((b) => (
              <article key={b.id} className={cardClass}>
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3 dark:border-stone-800">
                  <div className="flex items-center gap-2">
                    <span className="font-mono text-xs font-bold text-slate-500">#{b.booking_code}</span>
                    <StatusBadge status={b.status} label={t(`status_${b.status}`)} />
                    {b.is_owner && <span className="rounded-md bg-slate-100 px-2 py-0.5 text-[11px] font-semibold text-slate-600">{t('as_owner')}</span>}
                  </div>
                  <span className="text-xs text-slate-400">{t('sent_at', { date: date(b.created_at) })}</span>
                </div>

                <div className="grid grid-cols-1 gap-4 text-sm sm:grid-cols-3">
                  <Field label={t('provider')}>
                    <Link href={`/services/${b.provider.id}`} className="font-bold text-slate-900 hover:text-orange-600 dark:text-white">
                      {b.provider.name}
                    </Link>
                    <span className="block text-slate-500">{b.provider.address}</span>
                  </Field>
                  <Field label={t('use_time')}>
                    <span className="font-bold text-slate-900 dark:text-white">
                      {date(b.checkin_date)}
                      {b.checkout_date && ` – ${date(b.checkout_date)}`}
                    </span>
                    <span className="block text-slate-500">
                      {t('guests', { adults: b.adults_count, children: b.children_count })}
                    </span>
                  </Field>
                  <Field label={t('estimate')}>
                    <span className="text-base font-bold text-orange-600">{b.estimated_total > 0 ? vnd(b.estimated_total) : t('contact')}</span>
                    <span className="block text-slate-500">
                      {b.customer_name} · {b.customer_phone}
                    </span>
                  </Field>
                </div>

                {b.special_requests && (
                  <p className="rounded-xl bg-slate-50 p-3 text-sm text-slate-700 dark:bg-stone-950 dark:text-stone-300">
                    <b>{t('special_requests')}</b> {b.special_requests}
                  </p>
                )}
                {b.rejection_reason && (b.status === 'rejected' || b.status === 'cancelled') && (
                  <p className="rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-700">
                    <b>{t('reason')}</b> {b.rejection_reason}
                  </p>
                )}

                <div className="flex flex-wrap items-center justify-end gap-2 border-t border-slate-100 pt-3 dark:border-stone-800">
                  {b.is_owner && b.status === 'pending' && (
                    <>
                      <button type="button" disabled={busy} onClick={() => runAction('service', b.id, 'confirm')} className={btn.success}>
                        {t('confirm')}
                      </button>
                      <button type="button" onClick={() => setModal({ type: 'reject', target: 'service', bookingId: b.id })} className={btn.danger}>
                        {t('reject')}
                      </button>
                    </>
                  )}
                  {b.is_owner && b.status === 'confirmed' && (
                    <button type="button" disabled={busy} onClick={() => runAction('service', b.id, 'complete')} className={btn.info}>
                      {t('complete')}
                    </button>
                  )}
                  {b.is_customer && (b.status === 'pending' || b.status === 'confirmed') && (
                    <button type="button" onClick={() => setModal({ type: 'cancel', target: 'service', bookingId: b.id })} className={btn.ghost}>
                      {t('cancel_request')}
                    </button>
                  )}
                  {b.is_customer && b.status === 'completed' && !b.has_reviewed && (
                    <button type="button" onClick={() => setModal({ type: 'review', target: 'service', bookingId: b.id })} className={cn(btn.primary, 'flex items-center gap-1')}>
                      <Star className="size-3.5" aria-hidden="true" />
                      {t('write_review')}
                    </button>
                  )}
                </div>
              </article>
            ))
          )}
        </div>
      )}

      {modal && (
        <div className="fixed inset-0 z-50 flex items-end justify-center bg-slate-900/60 backdrop-blur-sm sm:items-center sm:p-4" onMouseDown={(e) => e.target === e.currentTarget && closeModal()}>
          <div role="dialog" aria-modal="true" aria-labelledby="booking-modal-title" className="w-full max-w-md space-y-4 rounded-t-2xl border border-slate-200 bg-white p-6 shadow-2xl sm:rounded-2xl dark:border-stone-800 dark:bg-stone-900">
            <h2 id="booking-modal-title" className="text-base font-bold text-slate-900 dark:text-white">
              {t(`modal_${modal.type}`)}
            </h2>

            {modal.type === 'review' ? (
              <div className="space-y-3 text-sm">
                <div>
                  <span className="mb-1 block font-semibold text-slate-700 dark:text-stone-300">{t('your_rating')}</span>
                  <div className="flex items-center gap-1 text-amber-400" role="radiogroup" aria-label={t('your_rating')}>
                    {[1, 2, 3, 4, 5].map((n) => (
                      <button key={n} type="button" role="radio" aria-checked={rating === n} aria-label={t('stars', { count: n })} onClick={() => setRating(n)} className="p-1 transition-transform hover:scale-110">
                        <Star className={cn('size-6', n <= rating ? 'fill-current' : 'text-slate-300')} aria-hidden="true" />
                      </button>
                    ))}
                  </div>
                </div>
                <div>
                  <label htmlFor="review-comment" className="mb-1 block font-semibold text-slate-700 dark:text-stone-300">
                    {t('your_comment')}
                  </label>
                  <textarea id="review-comment" rows={3} value={comment} onChange={(e) => setComment(e.target.value)} className="w-full rounded-xl border border-slate-200 p-2.5 text-sm focus:border-orange-500 focus:outline-none dark:border-stone-700 dark:bg-stone-800" />
                </div>
              </div>
            ) : (
              <div className="space-y-2 text-sm">
                <label htmlFor="reason-text" className="block text-slate-600 dark:text-stone-300">
                  {t('reason_prompt')}
                </label>
                <textarea id="reason-text" rows={3} value={reason} onChange={(e) => setReason(e.target.value)} placeholder={t('reason_placeholder')} className="w-full rounded-xl border border-slate-200 p-2.5 text-sm focus:border-orange-500 focus:outline-none dark:border-stone-700 dark:bg-stone-800" />
              </div>
            )}

            <div className="flex justify-end gap-2 border-t border-slate-100 pt-3 dark:border-stone-800">
              <button type="button" onClick={closeModal} className={btn.ghost}>
                {t('close')}
              </button>
              <button
                type="button"
                disabled={busy || (modal.type !== 'review' && !reason.trim())}
                onClick={() => (modal.type === 'review' ? submitReview() : runAction(modal.target, modal.bookingId, modal.type as Action, reason.trim()))}
                className={btn.primary}
              >
                {busy ? t('processing') : t('submit')}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
