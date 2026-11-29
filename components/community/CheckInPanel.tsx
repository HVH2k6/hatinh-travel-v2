'use client';

import { useRef, useState } from 'react';
import Image from 'next/image';
import { useLocale, useTranslations } from 'next-intl';
import { Award, CheckCircle2, ImagePlus, Loader2, LocateFixed, MapPinCheck, QrCode, X } from 'lucide-react';
import { Link } from '@/i18n/navigation';
import { cn } from '@/lib/utils';
import { api, useRequireLogin } from './shared';
import { UploadError, uploadImage } from '@/lib/community/upload-image';

interface Result {
  points: number;
  attraction: { name: string; slug: string };
  total_points: number;
  badges: { name: string; icon: string | null; points: number }[];
}

type Props =
  | { mode: 'gps'; attractionId: string; attractionName: string; compact?: boolean }
  | { mode: 'qr'; token: string; attractionName?: string; compact?: boolean };

/**
 * Check-in nhận điểm thưởng.
 * - GPS (trang địa điểm): lấy vị trí hiện tại, máy chủ kiểm tra khoảng cách tới địa điểm.
 * - QR (trang /check-in?t=): mã in tại điểm, không cần vị trí.
 * Kèm ảnh được cộng thêm điểm và ảnh hiện trong "Ảnh từ du khách".
 */
export function CheckInPanel(props: Props) {
  const t = useTranslations('community');
  const locale = useLocale();
  const requireLogin = useRequireLogin();
  const [state, setState] = useState<'idle' | 'locating' | 'sending' | 'done'>('idle');
  const [error, setError] = useState('');
  const [result, setResult] = useState<Result | null>(null);
  const [photo, setPhoto] = useState<{ preview: string; url: string | null } | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  const uploadPhoto = async (file: File | undefined) => {
    if (!file) return;
    if (!requireLogin()) return;
    const preview = URL.createObjectURL(file);
    setPhoto({ preview, url: null });
    try {
      const up = await uploadImage(file);
      setPhoto({ preview, url: up.url });
    } catch (e) {
      setPhoto(null);
      const code = e instanceof UploadError ? e.code : 'failed';
      setError(code === 'bad_type' ? t('err_image_type') : code === 'too_large' ? t('err_image_size') : t('err_upload'));
    }
    if (fileRef.current) fileRef.current.value = '';
  };

  const send = async (payload: Record<string, unknown>) => {
    setState('sending');
    const res = await api<Result & { data: Result }>('/api/community/check-ins', {
      method: 'POST',
      json: { ...payload, photo_url: photo?.url || undefined, locale },
    });
    if (!res.ok) {
      setState('idle');
      const code = res.data.code;
      const d = res.data as unknown as { distance_m?: number };
      setError(
        code === 'too_far'
          ? t('checkin_too_far', { distance: d.distance_m && d.distance_m >= 1000 ? `${(d.distance_m / 1000).toFixed(1)} km` : `${d.distance_m ?? '?'} m` })
          : code === 'already_checked_in'
            ? t('checkin_already')
            : code === 'low_accuracy'
              ? t('checkin_low_accuracy')
              : code === 'no_coordinates'
                ? t('checkin_no_coordinates')
                : code === 'invalid_qr'
                  ? t('checkin_invalid_qr')
                  : res.status === 429
                    ? t('err_rate_limited')
                    : res.data.code === 'banned'
                      ? t('err_banned')
                      : t('error_generic'),
      );
      return;
    }
    setResult({ ...res.data.data, total_points: res.data.total_points, badges: res.data.badges || [] });
    setState('done');
  };

  const checkIn = () => {
    setError('');
    if (!requireLogin()) return;
    if (props.mode === 'qr') return send({ method: 'qr', qr_token: props.token });

    if (!navigator.geolocation) return setError(t('geo_unsupported'));
    setState('locating');
    navigator.geolocation.getCurrentPosition(
      (pos) =>
        send({
          method: 'gps',
          attraction_id: props.attractionId,
          lat: pos.coords.latitude,
          lng: pos.coords.longitude,
          accuracy: pos.coords.accuracy,
        }),
      () => {
        setState('idle');
        setError(t('geo_denied'));
      },
      { enableHighAccuracy: true, timeout: 15000, maximumAge: 0 },
    );
  };

  if (state === 'done' && result) {
    return (
      <div role="status" className="space-y-3 rounded-2xl border border-emerald-200 bg-emerald-50 p-5 text-center dark:border-emerald-900/50 dark:bg-emerald-950/30">
        <CheckCircle2 className="mx-auto size-12 text-emerald-600" aria-hidden="true" />
        <p className="text-lg font-bold text-slate-900 dark:text-white">{t('checkin_success', { name: result.attraction.name })}</p>
        <p className="text-sm text-emerald-800 dark:text-emerald-300">{t('checkin_points', { points: result.points, total: result.total_points })}</p>
        {result.badges.map((b) => (
          <p key={b.name} className="flex items-center justify-center gap-1.5 text-sm font-semibold text-amber-800">
            <Award className="size-4" aria-hidden="true" />
            {t('badge_new', { icon: b.icon || '🏅', name: b.name })}
          </p>
        ))}
        <div className="flex flex-wrap justify-center gap-2 pt-1">
          <Link href="/account/rewards" className="rounded-xl bg-orange-600 px-4 py-2 text-sm font-bold text-white hover:bg-orange-700">
            {t('view_rewards')}
          </Link>
          <Link href="/community" className="rounded-xl border border-slate-300 px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-white dark:border-stone-700 dark:text-stone-200">
            {t('share_trip')}
          </Link>
        </div>
      </div>
    );
  }

  const busy = state !== 'idle';
  return (
    <div className={cn('space-y-3 rounded-2xl border border-orange-200 bg-orange-50/70 p-5 dark:border-orange-900/40 dark:bg-orange-950/20', props.compact && 'p-4')}>
      <div className="flex items-start gap-3">
        <span className="flex size-11 shrink-0 items-center justify-center rounded-full bg-orange-600 text-white">
          {props.mode === 'qr' ? <QrCode className="size-6" aria-hidden="true" /> : <MapPinCheck className="size-6" aria-hidden="true" />}
        </span>
        <div>
          <p className="font-bold text-slate-900 dark:text-white">
            {props.attractionName ? t('checkin_title_at', { name: props.attractionName }) : t('checkin_title')}
          </p>
          <p className="text-sm text-slate-600 dark:text-stone-300">{props.mode === 'qr' ? t('checkin_desc_qr') : t('checkin_desc_gps')}</p>
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-2">
        {photo ? (
          <span className="relative size-14 overflow-hidden rounded-lg">
            <Image src={photo.preview} alt="" fill sizes="56px" className="object-cover" unoptimized />
            {!photo.url && (
              <span className="absolute inset-0 flex items-center justify-center bg-black/40">
                <Loader2 className="size-5 animate-spin text-white" aria-label={t('uploading')} />
              </span>
            )}
            <button type="button" onClick={() => setPhoto(null)} aria-label={t('remove')} className="absolute right-0.5 top-0.5 rounded-full bg-black/60 p-0.5 text-white">
              <X className="size-3" aria-hidden="true" />
            </button>
          </span>
        ) : (
          <button
            type="button"
            onClick={() => fileRef.current?.click()}
            className="flex items-center gap-1.5 rounded-xl border border-dashed border-orange-300 px-3 py-2 text-xs font-semibold text-orange-700 hover:bg-white"
          >
            <ImagePlus className="size-4" aria-hidden="true" />
            {t('checkin_add_photo')}
          </button>
        )}
        <button
          type="button"
          onClick={checkIn}
          disabled={busy || (!!photo && !photo.url)}
          className="ml-auto flex items-center gap-1.5 rounded-xl bg-orange-600 px-5 py-2.5 text-sm font-bold text-white hover:bg-orange-700 disabled:opacity-60"
        >
          {busy ? <Loader2 className="size-4 animate-spin" aria-hidden="true" /> : props.mode === 'gps' ? <LocateFixed className="size-4" aria-hidden="true" /> : <CheckCircle2 className="size-4" aria-hidden="true" />}
          {state === 'locating' ? t('locating') : t('checkin_button')}
        </button>
      </div>
      <input ref={fileRef} type="file" accept="image/jpeg,image/png,image/webp" hidden capture="environment" onChange={(e) => uploadPhoto(e.target.files?.[0])} />

      {error && (
        <p role="alert" className="rounded-lg bg-white/80 p-2.5 text-sm text-red-700 dark:bg-stone-900">
          {error}
        </p>
      )}
    </div>
  );
}
