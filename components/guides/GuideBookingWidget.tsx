'use client';

import React, { useState, useEffect, useMemo } from 'react';
import { CheckCircle2, AlertCircle, Sparkles, ShieldAlert } from 'lucide-react';
import { useFormatter, useLocale, useTranslations } from 'next-intl';
import { useAuth } from '@/providers/auth-provider';
import { cn } from '@/lib/utils';

interface GuideBookingWidgetProps {
  guide: {
    id: string;
    slug: string;
    full_name: string;
    daily_rate: number;
    half_day_rate: number;
    phone: string;
  };
}

type Session = 'all_day' | 'morning' | 'afternoon' | 'multi_day';
const SESSIONS: Session[] = ['all_day', 'morning', 'afternoon', 'multi_day'];

const inputClass =
  'w-full rounded-xl border border-slate-200 bg-slate-50 p-2.5 text-xs text-slate-800 focus:border-orange-500 focus:outline-none dark:border-stone-700 dark:bg-stone-800 dark:text-stone-200';
const labelClass = 'block text-xs font-semibold text-slate-700 mb-1 dark:text-stone-300';

export function GuideBookingWidget({ guide }: GuideBookingWidgetProps) {
  const { user } = useAuth();
  const t = useTranslations('tour_guides');
  const locale = useLocale();
  const format = useFormatter();
  const vnd = (amount: number) => format.number(amount, { style: 'currency', currency: 'VND', maximumFractionDigits: 0 });

  const [tourDate, setTourDate] = useState<string>('');
  const [endDate, setEndDate] = useState<string>('');
  const [session, setSession] = useState<Session>('all_day');
  const [itineraryRoute, setItineraryRoute] = useState<string>('');
  const [groupSize, setGroupSize] = useState<number>(2);
  const [notes, setNotes] = useState<string>('');
  const [customerName, setCustomerName] = useState<string>(user?.username || '');
  const [customerPhone, setCustomerPhone] = useState<string>(user?.phoneNumber || '');
  const [customerEmail] = useState<string>(user?.email || '');

  const [busyDates, setBusyDates] = useState<string[]>([]);
  const [isLoading, setIsLoading] = useState<boolean>(false);
  const [errorMsg, setErrorMsg] = useState<string>('');
  const [successBookingCode, setSuccessBookingCode] = useState<string | null>(null);

  // 1. Tải danh sách ngày bận từ API availability
  useEffect(() => {
    async function fetchAvailability() {
      try {
        const res = await fetch(`/api/guides/${guide.slug}/availability`);
        if (res.ok) {
          const json = await res.json();
          if (json.success && json.data?.busy_dates) {
            // Lấy các ngày bị bận cả ngày
            const busy = json.data.busy_dates
              .filter((d: any) => d.all_day || (d.morning && d.afternoon))
              .map((d: any) => d.date);
            setBusyDates(busy);
          }
        }
      } catch (e) {
        console.error('Lỗi lấy lịch bận HDV:', e);
      }
    }
    fetchAvailability();
  }, [guide.slug]);

  // 2. Tạm tính chi phí
  const estimatedCost = useMemo(() => {
    const daily = guide.daily_rate;
    const half = guide.half_day_rate > 0 ? guide.half_day_rate : daily * 0.6;

    if (session === 'morning' || session === 'afternoon') {
      return half;
    } else if (session === 'multi_day' && tourDate && endDate) {
      const days = Math.max(1, Math.round((new Date(endDate).getTime() - new Date(tourDate).getTime()) / (1000 * 3600 * 24)) + 1);
      return days * daily;
    } else {
      return daily;
    }
  }, [session, tourDate, endDate, guide.daily_rate, guide.half_day_rate]);

  const isDateBusy = busyDates.includes(tourDate);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');

    if (!tourDate) {
      setErrorMsg(t('err_no_date'));
      return;
    }

    if (isDateBusy) {
      setErrorMsg(t('err_busy'));
      return;
    }

    if (!customerName || !customerPhone) {
      setErrorMsg(t('err_contact'));
      return;
    }

    setIsLoading(true);
    try {
      const res = await fetch('/api/guides/booking', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          guide_id: guide.id,
          tour_date: tourDate,
          end_date: session === 'multi_day' ? endDate : null,
          session,
          itinerary_route: itineraryRoute,
          group_size: groupSize,
          notes,
          customer_name: customerName,
          customer_phone: customerPhone,
          customer_email: customerEmail,
        }),
      });

      const data = await res.json();
      if (!res.ok || !data.success) {
        // Thông báo lỗi từ API hiện chỉ có tiếng Việt → ngôn ngữ khác dùng câu chung đã dịch
        throw new Error(locale === 'vi' && data.message ? data.message : t('err_generic'));
      }

      setSuccessBookingCode(data.data.booking_code);
    } catch (err: any) {
      setErrorMsg(err.message || t('err_generic'));
    } finally {
      setIsLoading(false);
    }
  };

  const today = new Date().toISOString().slice(0, 10);

  return (
    <div className="rounded-3xl border border-slate-200 bg-white p-6 shadow-xl dark:border-stone-800 dark:bg-stone-900">
      {successBookingCode ? (
        <div className="py-6 text-center space-y-4">
          <div className="mx-auto flex size-16 items-center justify-center rounded-full bg-emerald-100 text-emerald-600 dark:bg-emerald-950/60 dark:text-emerald-400">
            <CheckCircle2 className="size-8" />
          </div>
          <h3 className="text-xl font-bold text-slate-900 dark:text-white">{t('success_title')}</h3>
          <p className="text-xs text-slate-600 dark:text-stone-300 leading-relaxed">
            {t.rich('success_desc', { name: guide.full_name, b: (chunks) => <b>{chunks}</b> })}
          </p>

          <div className="rounded-2xl border border-slate-200 bg-slate-50 p-4 dark:border-stone-800 dark:bg-stone-950">
            <span className="block text-[11px] uppercase font-semibold text-slate-500">{t('booking_code')}</span>
            <span className="text-lg font-mono font-bold text-orange-600">{successBookingCode}</span>
          </div>

          <button
            onClick={() => setSuccessBookingCode(null)}
            className="w-full rounded-2xl bg-orange-600 py-3 text-xs font-bold text-white shadow-md hover:bg-orange-700 transition-colors"
          >
            {t('book_another')}
          </button>
        </div>
      ) : (
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="border-b border-slate-100 pb-3 dark:border-stone-800">
            <span className="inline-flex items-center gap-1 text-[11px] font-bold uppercase tracking-wider text-orange-600">
              <Sparkles className="size-3.5" /> {t('booking_badge')}
            </span>
            <div className="mt-1 flex items-baseline justify-between">
              <span className="text-sm font-semibold text-slate-800 dark:text-stone-200">{t('rate_per_day')}</span>
              <span className="text-xl font-bold text-orange-600">
                {guide.daily_rate > 0 ? vnd(guide.daily_rate) : t('contact')}
              </span>
            </div>
          </div>

          {errorMsg && (
            <div className="flex items-center gap-2 rounded-xl bg-red-50 p-3 text-xs text-red-700 border border-red-200 dark:bg-red-950/30 dark:border-red-900/50 dark:text-red-300">
              <AlertCircle className="size-4 shrink-0" />
              <span>{errorMsg}</span>
            </div>
          )}

          {/* Chọn ngày tour */}
          <div>
            <label className={labelClass}>{t('start_date')}</label>
            <input
              type="date"
              required
              value={tourDate}
              min={today}
              onChange={(e) => setTourDate(e.target.value)}
              className={cn(inputClass, 'font-medium')}
            />
            {isDateBusy && (
              <p className="mt-1 flex items-center gap-1 text-[11px] font-semibold text-red-600">
                <ShieldAlert className="size-3.5" /> {t('date_busy')}
              </p>
            )}
          </div>

          {/* Chọn buổi tour */}
          <div>
            <label className={cn(labelClass, 'mb-1.5')}>{t('session_label')}</label>
            <div className="grid grid-cols-2 gap-2 text-xs">
              {SESSIONS.map((s) => (
                <button
                  key={s}
                  type="button"
                  onClick={() => setSession(s)}
                  className={cn(
                    'rounded-xl border p-2 text-center transition-all',
                    session === s
                      ? 'border-orange-500 bg-orange-50 font-bold text-orange-700 shadow-xs dark:bg-stone-800 dark:text-amber-400'
                      : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50 dark:border-stone-800 dark:bg-stone-900',
                  )}
                >
                  {t(`session_${s}`)}
                </button>
              ))}
            </div>
          </div>

          {session === 'multi_day' && (
            <div>
              <label className={labelClass}>{t('end_date')}</label>
              <input
                type="date"
                required
                value={endDate}
                min={tourDate || today}
                onChange={(e) => setEndDate(e.target.value)}
                className={cn(inputClass, 'font-medium')}
              />
            </div>
          )}

          {/* Tuyến điểm dự kiến */}
          <div>
            <label className={labelClass}>{t('route_label')}</label>
            <input
              type="text"
              placeholder={t('route_placeholder')}
              value={itineraryRoute}
              onChange={(e) => setItineraryRoute(e.target.value)}
              className={inputClass}
            />
          </div>

          {/* Số lượng khách */}
          <div>
            <label className={labelClass}>{t('group_size')}</label>
            <input
              type="number"
              min={1}
              max={100}
              value={groupSize}
              onChange={(e) => setGroupSize(Math.max(1, parseInt(e.target.value) || 1))}
              className={cn(inputClass, 'font-medium')}
            />
          </div>

          {/* Thông tin liên hệ */}
          <div className="space-y-2.5 border-t border-slate-100 pt-3 dark:border-stone-800">
            <div>
              <label className={labelClass}>{t('your_name')}</label>
              <input
                type="text"
                required
                placeholder={t('your_name_placeholder')}
                value={customerName}
                onChange={(e) => setCustomerName(e.target.value)}
                className={inputClass}
              />
            </div>

            <div>
              <label className={labelClass}>{t('your_phone')}</label>
              <input
                type="tel"
                required
                placeholder="0912 345 678"
                value={customerPhone}
                onChange={(e) => setCustomerPhone(e.target.value)}
                className={inputClass}
              />
            </div>

            <div>
              <label className={labelClass}>{t('notes_label')}</label>
              <textarea
                rows={2}
                placeholder={t('notes_placeholder')}
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                className={cn(inputClass, 'p-2')}
              />
            </div>
          </div>

          {/* Bảng tạm tính chi phí */}
          <div className="rounded-2xl bg-orange-50/80 p-3.5 border border-orange-200/80 dark:bg-orange-950/20 dark:border-orange-900/40">
            <div className="flex items-center justify-between text-xs text-slate-700 dark:text-stone-300">
              <span>{t('estimate_label')}</span>
              <span className="text-base font-bold text-orange-600">
                {estimatedCost > 0 ? vnd(estimatedCost) : t('contact')}
              </span>
            </div>
            <p className="mt-1 text-[10px] text-slate-500 italic">{t('estimate_note')}</p>
          </div>

          <button
            type="submit"
            disabled={isLoading || isDateBusy}
            className="w-full rounded-2xl bg-orange-600 py-3.5 text-xs font-bold text-white shadow-md hover:bg-orange-700 active:scale-[0.98] transition-all disabled:opacity-50"
          >
            {isLoading ? t('submitting') : t('submit')}
          </button>
        </form>
      )}
    </div>
  );
}
