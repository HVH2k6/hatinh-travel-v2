'use client';

import React, { useEffect, useId, useState } from 'react';
import { AlertCircle, CheckCircle2, Sparkles, X } from 'lucide-react';
import { useLocale, useTranslations } from 'next-intl';
import { useAuth } from '@/providers/auth-provider';
import { Link } from '@/i18n/navigation';
import { useVnd } from './ServiceCard';

interface RoomType {
  name: string;
  price: number;
  capacity?: number;
  description?: string;
}

interface BookingRequestModalProps {
  isOpen: boolean;
  onClose: () => void;
  initialRoomIndex?: number;
  provider: {
    id: string;
    name: string;
    kind: string;
    phone: string;
    address: string;
    room_types?: RoomType[];
    price_min?: number;
    price_max?: number;
  };
}

const inputClass =
  'w-full rounded-xl border border-slate-200 bg-white p-2.5 text-sm text-slate-800 focus:border-orange-500 focus:outline-none dark:border-stone-700 dark:bg-stone-800 dark:text-stone-200';
const labelClass = 'mb-1 block text-xs font-semibold text-slate-700 dark:text-stone-300';

export function BookingRequestModal({ isOpen, onClose, provider, initialRoomIndex = 0 }: BookingRequestModalProps) {
  const t = useTranslations('services');
  const locale = useLocale();
  const vnd = useVnd();
  const titleId = useId();
  const { user } = useAuth();

  const [customerName, setCustomerName] = useState(user?.username || '');
  const [customerPhone, setCustomerPhone] = useState(user?.phoneNumber || '');
  const [checkinDate, setCheckinDate] = useState('');
  const [checkoutDate, setCheckoutDate] = useState('');
  const [adultsCount, setAdultsCount] = useState(2);
  const [childrenCount, setChildrenCount] = useState(0);
  const [roomIndex, setRoomIndex] = useState(initialRoomIndex);
  const [specialRequests, setSpecialRequests] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [bookingCode, setBookingCode] = useState<string | null>(null);

  // Đóng bằng phím Esc, khoá cuộn trang nền khi modal mở
  useEffect(() => {
    if (!isOpen) return;
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    window.addEventListener('keydown', onKey);
    return () => {
      window.removeEventListener('keydown', onKey);
      document.body.style.overflow = prevOverflow;
    };
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const roomTypes = provider.room_types?.length ? provider.room_types : null;
  const unitPrice = roomTypes ? roomTypes[roomIndex]?.price || 0 : provider.price_min || 0;
  // Lưu trú tính theo đêm; dịch vụ khác tính một lần
  const perNight = provider.kind === 'stay';

  let nights = 1;
  if (perNight && checkinDate && checkoutDate) {
    const diff = new Date(checkoutDate).getTime() - new Date(checkinDate).getTime();
    nights = Math.max(1, Math.ceil(diff / 86_400_000));
  }
  const estimatedTotal = unitPrice > 0 ? unitPrice * nights : 0;
  const today = new Date().toISOString().slice(0, 10);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');
    if (!customerName || !customerPhone || !checkinDate) {
      setErrorMsg(t('err_required'));
      return;
    }

    setIsLoading(true);
    try {
      const res = await fetch('/api/services/booking', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          provider_id: provider.id,
          customer_name: customerName,
          customer_phone: customerPhone,
          customer_email: user?.email || null,
          checkin_date: checkinDate,
          checkout_date: checkoutDate || null,
          adults_count: adultsCount,
          children_count: childrenCount,
          item_details: roomTypes ? { room_name: roomTypes[roomIndex]?.name, nights } : { nights },
          special_requests: specialRequests,
          estimated_total: estimatedTotal,
        }),
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        // Thông báo từ API chỉ có tiếng Việt → ngôn ngữ khác dùng câu chung
        throw new Error(locale === 'vi' && data.message ? data.message : t('err_generic'));
      }
      setBookingCode(data.data.booking_code);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : t('err_generic'));
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-slate-900/60 backdrop-blur-sm sm:items-center sm:p-4"
      onMouseDown={(e) => e.target === e.currentTarget && onClose()}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        className="relative max-h-[92vh] w-full max-w-lg overflow-y-auto rounded-t-2xl border border-slate-200 bg-white p-6 shadow-2xl sm:rounded-2xl dark:border-stone-800 dark:bg-stone-900"
      >
        <button
          type="button"
          onClick={onClose}
          aria-label={t('close')}
          className="absolute right-4 top-4 rounded-full p-2 text-slate-400 transition-colors hover:bg-slate-100 hover:text-slate-600 dark:hover:bg-stone-800"
        >
          <X className="size-5" aria-hidden="true" />
        </button>

        {bookingCode ? (
          <div className="space-y-4 py-6 text-center">
            <div className="mx-auto flex size-16 items-center justify-center rounded-full bg-emerald-100 text-emerald-600 dark:bg-emerald-950/60 dark:text-emerald-400">
              <CheckCircle2 className="size-8" aria-hidden="true" />
            </div>
            <h2 id={titleId} className="text-xl font-bold text-slate-900 dark:text-white">
              {t('success_title')}
            </h2>
            <p className="text-sm text-slate-600 dark:text-stone-300">
              {t.rich('success_desc', { name: provider.name, b: (c) => <b>{c}</b> })}
            </p>
            <div className="rounded-xl border border-slate-200 bg-slate-50 p-4 dark:border-stone-800 dark:bg-stone-950">
              <span className="block text-xs font-semibold uppercase text-slate-500">{t('booking_code')}</span>
              <span className="font-mono text-lg font-bold text-orange-600">{bookingCode}</span>
            </div>
            {user && (
              <Link href="/account/bookings" className="block text-sm font-semibold text-orange-600 hover:underline">
                {t('view_my_bookings')}
              </Link>
            )}
            <button
              type="button"
              onClick={onClose}
              className="w-full rounded-xl bg-orange-600 py-3 text-sm font-bold text-white transition-colors hover:bg-orange-700"
            >
              {t('close_ok')}
            </button>
          </div>
        ) : (
          <>
            <div className="border-b border-slate-100 pb-3 pr-8 dark:border-stone-800">
              <span className="inline-flex items-center gap-1 text-xs font-bold uppercase tracking-wider text-orange-600">
                <Sparkles className="size-3.5" aria-hidden="true" /> {t('modal_badge')}
              </span>
              <h2 id={titleId} className="mt-1 truncate text-lg font-bold text-slate-900 dark:text-white">
                {provider.name}
              </h2>
              <p className="truncate text-xs text-slate-500 dark:text-stone-400">{provider.address}</p>
            </div>

            {errorMsg && (
              <div role="alert" className="mt-3 flex items-center gap-2 rounded-xl border border-red-200 bg-red-50 p-3 text-xs text-red-700 dark:border-red-900/50 dark:bg-red-950/30 dark:text-red-300">
                <AlertCircle className="size-4 shrink-0" aria-hidden="true" />
                {errorMsg}
              </div>
            )}

            <form onSubmit={handleSubmit} className="mt-4 space-y-3.5">
              {roomTypes && (
                <div>
                  <label htmlFor="bk-room" className={labelClass}>
                    {t('room_option')}
                  </label>
                  <select id="bk-room" value={roomIndex} onChange={(e) => setRoomIndex(Number(e.target.value))} className={inputClass}>
                    {roomTypes.map((rt, idx) => (
                      <option key={idx} value={idx}>
                        {rt.name} — {rt.price ? vnd(rt.price) : t('contact')}
                        {rt.capacity ? ` · ${t('capacity', { count: rt.capacity })}` : ''}
                      </option>
                    ))}
                  </select>
                </div>
              )}

              <div className="grid grid-cols-2 gap-2.5">
                <div>
                  <label htmlFor="bk-in" className={labelClass}>
                    {t('checkin')}
                  </label>
                  <input id="bk-in" type="date" required value={checkinDate} min={today} onChange={(e) => setCheckinDate(e.target.value)} className={inputClass} />
                </div>
                <div>
                  <label htmlFor="bk-out" className={labelClass}>
                    {t('checkout')}
                  </label>
                  <input id="bk-out" type="date" value={checkoutDate} min={checkinDate || today} onChange={(e) => setCheckoutDate(e.target.value)} className={inputClass} />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2.5">
                <div>
                  <label htmlFor="bk-adults" className={labelClass}>
                    {t('adults')}
                  </label>
                  <input id="bk-adults" type="number" min={1} max={50} value={adultsCount} onChange={(e) => setAdultsCount(Math.max(1, parseInt(e.target.value) || 1))} className={inputClass} />
                </div>
                <div>
                  <label htmlFor="bk-children" className={labelClass}>
                    {t('children')}
                  </label>
                  <input id="bk-children" type="number" min={0} max={20} value={childrenCount} onChange={(e) => setChildrenCount(Math.max(0, parseInt(e.target.value) || 0))} className={inputClass} />
                </div>
              </div>

              <div className="space-y-2.5 border-t border-slate-100 pt-3 dark:border-stone-800">
                <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                  <div>
                    <label htmlFor="bk-name" className={labelClass}>
                      {t('full_name')}
                    </label>
                    <input id="bk-name" type="text" required autoComplete="name" value={customerName} onChange={(e) => setCustomerName(e.target.value)} className={inputClass} />
                  </div>
                  <div>
                    <label htmlFor="bk-phone" className={labelClass}>
                      {t('phone')}
                    </label>
                    <input id="bk-phone" type="tel" required autoComplete="tel" placeholder="0912 345 678" value={customerPhone} onChange={(e) => setCustomerPhone(e.target.value)} className={inputClass} />
                  </div>
                </div>
                <div>
                  <label htmlFor="bk-notes" className={labelClass}>
                    {t('special_requests')}
                  </label>
                  <textarea id="bk-notes" rows={2} placeholder={t('special_placeholder')} value={specialRequests} onChange={(e) => setSpecialRequests(e.target.value)} className={inputClass} />
                </div>
              </div>

              {estimatedTotal > 0 && (
                <div className="flex items-center justify-between rounded-xl border border-orange-200/80 bg-orange-50/80 p-3 text-sm text-orange-950 dark:border-orange-900/40 dark:bg-orange-950/20 dark:text-orange-200">
                  <span>{perNight ? t('estimate_nights', { nights }) : t('estimate')}</span>
                  <span className="text-base font-bold text-orange-600">{vnd(estimatedTotal)}</span>
                </div>
              )}

              <button
                type="submit"
                disabled={isLoading}
                className="w-full rounded-xl bg-orange-600 py-3 text-sm font-bold text-white shadow-md transition-all hover:bg-orange-700 active:scale-[0.98] disabled:opacity-50"
              >
                {isLoading ? t('submitting') : t('submit')}
              </button>
            </form>
          </>
        )}
      </div>
    </div>
  );
}
