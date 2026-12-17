'use client';

import { useMemo, useRef, useState, type ReactNode } from 'react';
import Image from 'next/image';
import { IMAGE_ACCEPT, UploadError, uploadImage } from '@/lib/community/upload-image';
import { useTranslations } from 'next-intl';
import {
  AlertCircle,
  ArrowDown,
  ArrowUp,
  Car,
  CheckCircle2,
  Compass,
  Cross,
  Hotel,
  ImagePlus,
  Languages,
  Loader2,
  LocateFixed,
  MapPin,
  Plus,
  Star,
  Trash2,
  Utensils,
  X,
  type LucideIcon,
} from 'lucide-react';
import { Link, useRouter } from '@/i18n/navigation';
import { cn } from '@/lib/utils';
import { AMENITIES, CONTENT_LOCALES, DISTRICTS, MAX_CUSTOM_AMENITIES, MAX_GALLERY, MAX_ROOM_TYPES, SERVICE_KINDS } from '@/lib/service-constants';
import { emptyTranslation, toPayload, type ServiceFormValues } from './service-form-types';

interface Props {
  mode: 'create' | 'edit';
  serviceId?: string;
  initial: ServiceFormValues;
  options: {
    attractions: { id: string; name: string; district: string | null }[];
    specialties: { id: string; name: string }[];
  };
}

const KIND_ICONS: Record<string, LucideIcon> = { stay: Hotel, food: Utensils, transport: Car, tour: Compass, essential: Cross };
const LOCALE_NAMES: Record<string, string> = { vi: 'Tiếng Việt', en: 'English', zh: '中文', ja: '日本語', ko: '한국어', ru: 'Русский' };

const inputCls =
  'h-10 w-full rounded-xl border border-slate-200 bg-white px-3 text-sm text-slate-900 placeholder:text-slate-400 focus:border-orange-500 focus:outline-none focus:ring-2 focus:ring-orange-500/20 dark:border-stone-700 dark:bg-stone-900 dark:text-stone-100';
const textareaCls = cn(inputCls, 'h-auto min-h-24 py-2 leading-relaxed');

function Section({ title, desc, children }: { title: string; desc?: string; children: ReactNode }) {
  return (
    <section className="space-y-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm dark:border-stone-800 dark:bg-stone-900">
      <div>
        <h2 className="text-base font-bold text-slate-900 dark:text-white">{title}</h2>
        {desc && <p className="mt-0.5 text-xs text-slate-500">{desc}</p>}
      </div>
      {children}
    </section>
  );
}

function Field({ label, error, hint, children, className }: { label: string; error?: string; hint?: string; children: ReactNode; className?: string }) {
  return (
    <label className={cn('block space-y-1.5', className)}>
      <span className="text-xs font-semibold text-slate-700 dark:text-stone-300">{label}</span>
      {children}
      {error ? (
        <span className="flex items-center gap-1 text-xs font-medium text-red-600" role="alert">
          <AlertCircle className="size-3.5" aria-hidden="true" />
          {error}
        </span>
      ) : (
        hint && <span className="block text-[11px] text-slate-400">{hint}</span>
      )}
    </label>
  );
}

export function ServiceEditorForm({ mode, serviceId, initial, options }: Props) {
  const t = useTranslations('partner_services');
  const ts = useTranslations('services');
  const router = useRouter();

  const [values, setValues] = useState<ServiceFormValues>(initial);
  const [lang, setLang] = useState('vi');
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [saving, setSaving] = useState(false);
  const [notice, setNotice] = useState<{ type: 'success' | 'error'; text: string } | null>(null);
  const [uploading, setUploading] = useState(0);
  const [locating, setLocating] = useState(false);
  const [customAmenity, setCustomAmenity] = useState('');
  const [specialtyQuery, setSpecialtyQuery] = useState('');
  const fileRef = useRef<HTMLInputElement>(null);

  const set = <K extends keyof ServiceFormValues>(key: K, value: ServiceFormValues[K]) => setValues((v) => ({ ...v, [key]: value }));
  const setTr = (field: keyof ServiceFormValues['translations'][string], value: string) =>
    setValues((v) => ({ ...v, translations: { ...v.translations, [lang]: { ...(v.translations[lang] || emptyTranslation()), [field]: value } } }));

  const tr = values.translations[lang] || emptyTranslation();
  const usedLangs = CONTENT_LOCALES.filter((l) => values.translations[l]);
  const unusedLangs = CONTENT_LOCALES.filter((l) => !values.translations[l]);
  const customAmenities = values.amenities.filter((a) => !(AMENITIES as readonly string[]).includes(a));
  const err = (key: string) => errors[key];

  const amenityLabel = (a: string) => (ts.has(`amenity_${a}`) ? ts(`amenity_${a}`) : a);

  const filteredSpecialties = useMemo(() => {
    const q = specialtyQuery.trim().toLowerCase();
    return options.specialties.filter((s) => !values.related_specialty_ids.includes(s.id) && (!q || s.name.toLowerCase().includes(q))).slice(0, 8);
  }, [options.specialties, specialtyQuery, values.related_specialty_ids]);

  // ---- Ảnh: tải thẳng lên dịch vụ ảnh từ trình duyệt, lỗi thì dự phòng qua server (lib/community/upload-image) ----
  const uploadFiles = async (files: FileList | null) => {
    if (!files?.length) return;
    const room = MAX_GALLERY - values.gallery.length;
    const list = Array.from(files).slice(0, Math.max(0, room));
    if (list.length < files.length) setNotice({ type: 'error', text: t('err_gallery_full', { max: MAX_GALLERY }) });

    for (const file of list) {
      setUploading((n) => n + 1);
      try {
        const { url } = await uploadImage(file);
        setValues((v) => ({
          ...v,
          gallery: [...v.gallery, url].slice(0, MAX_GALLERY),
          cover_image: v.cover_image || url,
        }));
      } catch (e) {
        const code = e instanceof UploadError ? e.code : 'failed';
        setNotice({
          type: 'error',
          text: code === 'bad_type' ? t('err_bad_type', { name: file.name }) : code === 'too_large' ? t('err_too_large', { name: file.name }) : t('err_upload', { name: file.name }),
        });
      } finally {
        setUploading((n) => n - 1);
      }
    }
    if (fileRef.current) fileRef.current.value = '';
  };

  const removeImage = (url: string) =>
    setValues((v) => {
      const gallery = v.gallery.filter((g) => g !== url);
      return { ...v, gallery, cover_image: v.cover_image === url ? gallery[0] || '' : v.cover_image };
    });

  const moveImage = (index: number, dir: -1 | 1) =>
    setValues((v) => {
      const gallery = [...v.gallery];
      const j = index + dir;
      if (j < 0 || j >= gallery.length) return v;
      [gallery[index], gallery[j]] = [gallery[j], gallery[index]];
      return { ...v, gallery };
    });

  const locate = () => {
    if (!navigator.geolocation) return setNotice({ type: 'error', text: ts('geo_unsupported') });
    setLocating(true);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setValues((v) => ({ ...v, lat: pos.coords.latitude.toFixed(6), lng: pos.coords.longitude.toFixed(6) }));
        setLocating(false);
      },
      () => {
        setNotice({ type: 'error', text: ts('geo_failed') });
        setLocating(false);
      },
      { enableHighAccuracy: true, timeout: 10000 },
    );
  };

  const addCustomAmenity = () => {
    const a = customAmenity.trim();
    if (!a || values.amenities.includes(a) || customAmenities.length >= MAX_CUSTOM_AMENITIES) return;
    set('amenities', [...values.amenities, a]);
    setCustomAmenity('');
  };

  const toggleAmenity = (a: string) =>
    set('amenities', values.amenities.includes(a) ? values.amenities.filter((x) => x !== a) : [...values.amenities, a]);

  const updateRoom = (i: number, field: keyof ServiceFormValues['room_types'][number], value: string) =>
    set('room_types', values.room_types.map((r, idx) => (idx === i ? { ...r, [field]: value } : r)));

  // ---- Kiểm tra nhanh phía client (server vẫn kiểm tra lại) ----
  const validate = () => {
    const e: Record<string, string> = {};
    if (!values.translations.vi?.name.trim()) e['translations.vi.name'] = t('err_name');
    if (!/^[0-9+().\s-]{8,20}$/.test(values.phone.trim())) e.phone = t('err_phone');
    if (values.address.trim().length < 5) e.address = t('err_address');
    if ((values.lat.trim() === '') !== (values.lng.trim() === '')) e.lat = t('err_latlng');
    if (values.price_max && values.price_min && Number(values.price_max) < Number(values.price_min)) e.price_max = t('err_price');
    return e;
  };

  const submit = async () => {
    setNotice(null);
    const e = validate();
    setErrors(e);
    if (Object.keys(e).length) {
      if (e['translations.vi.name']) setLang('vi');
      setNotice({ type: 'error', text: t('err_fix_fields') });
      return;
    }

    setSaving(true);
    try {
      const res = await fetch(mode === 'create' ? '/api/partner/services' : `/api/partner/services/${serviceId}`, {
        method: mode === 'create' ? 'POST' : 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(toPayload(values)),
      });
      const json = await res.json().catch(() => null);
      if (!res.ok || !json?.success) {
        if (json?.errors) setErrors(json.errors);
        setNotice({ type: 'error', text: json?.code === 'invalid' ? t('err_fix_fields') : json?.code === 'not_partner' ? t('err_not_partner') : t('err_save') });
        return;
      }
      if (mode === 'create') {
        router.push(`/account/services/${json.data.id}?created=1`);
        return;
      }
      setNotice({ type: 'success', text: json.verification_reset ? t('saved_reverify') : t('saved') });
      router.refresh();
    } catch {
      setNotice({ type: 'error', text: t('err_save') });
    } finally {
      setSaving(false);
    }
  };

  return (
    <form
      className="space-y-5 pb-24"
      onSubmit={(e) => {
        e.preventDefault();
        submit();
      }}
      noValidate
    >
      {/* Loại hình */}
      <Section title={t('section_kind')}>
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-5" role="radiogroup" aria-label={t('section_kind')}>
          {SERVICE_KINDS.map((k) => {
            const Icon = KIND_ICONS[k];
            const active = values.kind === k;
            return (
              <button
                key={k}
                type="button"
                role="radio"
                aria-checked={active}
                onClick={() => set('kind', k)}
                className={cn(
                  'flex flex-col items-center gap-1.5 rounded-xl border p-3 text-xs font-semibold transition-colors',
                  active
                    ? 'border-orange-500 bg-orange-50 text-orange-700 dark:bg-orange-950/30 dark:text-orange-300'
                    : 'border-slate-200 text-slate-600 hover:border-orange-300 dark:border-stone-700 dark:text-stone-300',
                )}
              >
                <Icon className="size-5" aria-hidden="true" />
                {ts(`kind_${k}`)}
              </button>
            );
          })}
        </div>
      </Section>

      {/* Nội dung đa ngôn ngữ */}
      <Section title={t('section_content')} desc={t('section_content_desc')}>
        <div className="flex flex-wrap items-center gap-1.5 border-b border-slate-100 pb-3 dark:border-stone-800">
          {usedLangs.map((l) => (
            <span key={l} className="inline-flex">
              <button
                type="button"
                onClick={() => setLang(l)}
                className={cn(
                  'rounded-l-lg px-3 py-1.5 text-xs font-semibold',
                  l === 'vi' && 'rounded-r-lg',
                  lang === l ? 'bg-orange-600 text-white' : 'bg-slate-100 text-slate-600 hover:bg-slate-200 dark:bg-stone-800 dark:text-stone-300',
                )}
              >
                {LOCALE_NAMES[l]}
                {l === 'vi' && ' *'}
              </button>
              {l !== 'vi' && (
                <button
                  type="button"
                  aria-label={t('remove_language', { lang: LOCALE_NAMES[l] })}
                  onClick={() => {
                    setValues((v) => {
                      const next = { ...v.translations };
                      delete next[l];
                      return { ...v, translations: next };
                    });
                    if (lang === l) setLang('vi');
                  }}
                  className={cn('rounded-r-lg px-1.5', lang === l ? 'bg-orange-700 text-white' : 'bg-slate-100 text-slate-400 hover:text-red-600 dark:bg-stone-800')}
                >
                  <X className="size-3.5" aria-hidden="true" />
                </button>
              )}
            </span>
          ))}
          {unusedLangs.length > 0 && (
            <label className="ml-auto flex items-center gap-1.5 text-xs text-slate-500">
              <Languages className="size-4" aria-hidden="true" />
              <select
                className="h-8 rounded-lg border border-slate-200 bg-white px-2 text-xs dark:border-stone-700 dark:bg-stone-900"
                value=""
                onChange={(e) => {
                  const l = e.target.value;
                  if (!l) return;
                  setValues((v) => ({ ...v, translations: { ...v.translations, [l]: emptyTranslation() } }));
                  setLang(l);
                }}
              >
                <option value="">{t('add_language')}</option>
                {unusedLangs.map((l) => (
                  <option key={l} value={l}>
                    {LOCALE_NAMES[l]}
                  </option>
                ))}
              </select>
            </label>
          )}
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <Field label={`${t('name')}${lang === 'vi' ? ' *' : ''}`} error={err(`translations.${lang}.name`)} className="sm:col-span-2">
            <input className={inputCls} value={tr.name} maxLength={150} onChange={(e) => setTr('name', e.target.value)} placeholder={t('name_placeholder')} />
          </Field>
          <Field label={t('description')} className="sm:col-span-2">
            <textarea className={textareaCls} rows={5} maxLength={5000} value={tr.description} onChange={(e) => setTr('description', e.target.value)} placeholder={t('description_placeholder')} />
          </Field>
          {lang !== 'vi' && (
            <Field label={t('address_translated')} hint={t('address_translated_hint')} className="sm:col-span-2">
              <input className={inputCls} value={tr.address} maxLength={300} onChange={(e) => setTr('address', e.target.value)} />
            </Field>
          )}
          <Field label={t('policies')} hint={t('policies_hint')} className="sm:col-span-2">
            <textarea className={textareaCls} rows={4} maxLength={3000} value={tr.policies} onChange={(e) => setTr('policies', e.target.value)} />
          </Field>
        </div>
      </Section>

      {/* Liên hệ */}
      <Section title={t('section_contact')}>
        <div className="grid gap-4 sm:grid-cols-3">
          <Field label={`${t('phone')} *`} error={err('phone')}>
            <input className={inputCls} type="tel" inputMode="tel" value={values.phone} onChange={(e) => set('phone', e.target.value)} placeholder="0912 345 678" />
          </Field>
          <Field label={t('email')} error={err('email')}>
            <input className={inputCls} type="email" value={values.email} onChange={(e) => set('email', e.target.value)} />
          </Field>
          <Field label={t('website')} error={err('website')} hint={t('website_hint')}>
            <input className={inputCls} type="url" value={values.website} onChange={(e) => set('website', e.target.value)} placeholder="https://" />
          </Field>
          <Field label={t('opening_hours')} hint={t('opening_hours_hint')} className="sm:col-span-3">
            <input className={inputCls} value={values.opening_hours} maxLength={200} onChange={(e) => set('opening_hours', e.target.value)} />
          </Field>
        </div>
      </Section>

      {/* Vị trí */}
      <Section title={t('section_location')} desc={t('section_location_desc')}>
        <div className="grid gap-4 sm:grid-cols-3">
          <Field label={t('district')}>
            <select className={inputCls} value={values.district} onChange={(e) => set('district', e.target.value)}>
              <option value="">{t('district_choose')}</option>
              {DISTRICTS.map((d) => (
                <option key={d} value={d}>
                  {d}
                </option>
              ))}
            </select>
          </Field>
          <Field label={`${t('address')} *`} error={err('address')} className="sm:col-span-2">
            <input className={inputCls} value={values.address} maxLength={300} onChange={(e) => set('address', e.target.value)} placeholder={t('address_placeholder')} />
          </Field>
          <Field label={t('lat')} error={err('lat')}>
            <input className={inputCls} inputMode="decimal" value={values.lat} onChange={(e) => set('lat', e.target.value)} placeholder="18.3428" />
          </Field>
          <Field label={t('lng')} error={err('lng')}>
            <input className={inputCls} inputMode="decimal" value={values.lng} onChange={(e) => set('lng', e.target.value)} placeholder="105.9057" />
          </Field>
          <div className="flex items-end gap-2">
            <button
              type="button"
              onClick={locate}
              disabled={locating}
              className="flex h-10 flex-1 items-center justify-center gap-1.5 rounded-xl border border-slate-200 px-3 text-xs font-semibold text-slate-700 hover:border-orange-400 hover:text-orange-700 disabled:opacity-60 dark:border-stone-700 dark:text-stone-200"
            >
              {locating ? <Loader2 className="size-4 animate-spin" aria-hidden="true" /> : <LocateFixed className="size-4" aria-hidden="true" />}
              {t('use_my_location')}
            </button>
            {values.lat && values.lng && (
              <a
                href={`https://www.google.com/maps?q=${values.lat},${values.lng}`}
                target="_blank"
                rel="noopener noreferrer"
                aria-label={t('check_on_map')}
                className="flex size-10 items-center justify-center rounded-xl border border-slate-200 text-slate-600 hover:text-orange-600 dark:border-stone-700"
              >
                <MapPin className="size-4" aria-hidden="true" />
              </a>
            )}
          </div>
        </div>
      </Section>

      {/* Giá & loại phòng */}
      <Section title={t('section_pricing')} desc={t('section_pricing_desc')}>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label={t('price_min')} error={err('price_min')}>
            <input className={inputCls} inputMode="numeric" value={values.price_min} onChange={(e) => set('price_min', e.target.value.replace(/[^\d]/g, ''))} placeholder="300000" />
          </Field>
          <Field label={t('price_max')} error={err('price_max')}>
            <input className={inputCls} inputMode="numeric" value={values.price_max} onChange={(e) => set('price_max', e.target.value.replace(/[^\d]/g, ''))} placeholder="1200000" />
          </Field>
        </div>

        <div className="space-y-3">
          <h3 className="text-sm font-semibold text-slate-800 dark:text-stone-200">{t('room_types')}</h3>
          {values.room_types.length === 0 && <p className="text-xs text-slate-500">{t('room_types_empty')}</p>}
          {values.room_types.map((r, i) => (
            <div key={i} className="grid gap-3 rounded-xl border border-slate-200 p-3 sm:grid-cols-[2fr_1fr_1fr_auto] dark:border-stone-700">
              <Field label={t('room_name')} error={err(`room_types.${i}.name`)}>
                <input className={inputCls} value={r.name} maxLength={120} onChange={(e) => updateRoom(i, 'name', e.target.value)} placeholder={t('room_name_placeholder')} />
              </Field>
              <Field label={t('room_price')}>
                <input className={inputCls} inputMode="numeric" value={r.price} onChange={(e) => updateRoom(i, 'price', e.target.value.replace(/[^\d]/g, ''))} />
              </Field>
              <Field label={t('room_capacity')}>
                <input className={inputCls} inputMode="numeric" value={r.capacity} onChange={(e) => updateRoom(i, 'capacity', e.target.value.replace(/[^\d]/g, ''))} />
              </Field>
              <button
                type="button"
                onClick={() => set('room_types', values.room_types.filter((_, idx) => idx !== i))}
                aria-label={t('room_remove')}
                className="flex size-10 items-center justify-center self-end rounded-xl text-slate-400 hover:bg-red-50 hover:text-red-600"
              >
                <Trash2 className="size-4" aria-hidden="true" />
              </button>
              <Field label={t('room_description')} className="sm:col-span-4">
                <input className={inputCls} value={r.description} maxLength={500} onChange={(e) => updateRoom(i, 'description', e.target.value)} />
              </Field>
            </div>
          ))}
          {values.room_types.length < MAX_ROOM_TYPES && (
            <button
              type="button"
              onClick={() => set('room_types', [...values.room_types, { name: '', price: '', capacity: '', description: '' }])}
              className="flex items-center gap-1.5 rounded-xl border border-dashed border-slate-300 px-4 py-2 text-sm font-semibold text-slate-600 hover:border-orange-400 hover:text-orange-700 dark:border-stone-700 dark:text-stone-300"
            >
              <Plus className="size-4" aria-hidden="true" />
              {t('room_add')}
            </button>
          )}
        </div>
      </Section>

      {/* Tiện ích */}
      <Section title={t('section_amenities')}>
        <div className="flex flex-wrap gap-2">
          {AMENITIES.map((a) => {
            const active = values.amenities.includes(a);
            return (
              <button
                key={a}
                type="button"
                aria-pressed={active}
                onClick={() => toggleAmenity(a)}
                className={cn(
                  'flex items-center gap-1 rounded-full border px-3 py-1.5 text-xs font-semibold transition-colors',
                  active ? 'border-orange-500 bg-orange-600 text-white' : 'border-slate-200 text-slate-600 hover:border-orange-300 dark:border-stone-700 dark:text-stone-300',
                )}
              >
                {active && <CheckCircle2 className="size-3.5" aria-hidden="true" />}
                {amenityLabel(a)}
              </button>
            );
          })}
          {customAmenities.map((a) => (
            <span key={a} className="flex items-center gap-1 rounded-full border border-orange-500 bg-orange-600 px-3 py-1.5 text-xs font-semibold text-white">
              {a}
              <button type="button" aria-label={t('remove_item', { name: a })} onClick={() => toggleAmenity(a)}>
                <X className="size-3.5" aria-hidden="true" />
              </button>
            </span>
          ))}
        </div>
        {customAmenities.length < MAX_CUSTOM_AMENITIES && (
          <div className="flex max-w-md gap-2">
            <input
              className={inputCls}
              value={customAmenity}
              maxLength={40}
              onChange={(e) => setCustomAmenity(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault();
                  addCustomAmenity();
                }
              }}
              placeholder={t('amenity_custom_placeholder')}
            />
            <button type="button" onClick={addCustomAmenity} className="shrink-0 rounded-xl bg-slate-100 px-4 text-sm font-semibold text-slate-700 hover:bg-slate-200 dark:bg-stone-800 dark:text-stone-200">
              {t('add')}
            </button>
          </div>
        )}
      </Section>

      {/* Ảnh */}
      <Section title={t('section_photos')} desc={t('section_photos_desc', { max: MAX_GALLERY })}>
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          {values.gallery.map((url, i) => {
            const isCover = values.cover_image === url;
            return (
              <div key={url} className={cn('group relative aspect-4/3 overflow-hidden rounded-xl border-2', isCover ? 'border-orange-500' : 'border-transparent')}>
                <Image src={url} alt="" fill sizes="(max-width: 640px) 50vw, 200px" className="object-cover" unoptimized />
                {isCover && (
                  <span className="absolute left-1.5 top-1.5 flex items-center gap-1 rounded-full bg-orange-600 px-2 py-0.5 text-[10px] font-bold text-white">
                    <Star className="size-3 fill-current" aria-hidden="true" />
                    {t('cover')}
                  </span>
                )}
                <div className="absolute inset-x-0 bottom-0 flex justify-between gap-1 bg-linear-to-t from-black/70 to-transparent p-1.5">
                  <div className="flex gap-1">
                    <button type="button" aria-label={t('move_left')} onClick={() => moveImage(i, -1)} className="rounded-md bg-white/90 p-1 text-slate-700 hover:bg-white">
                      <ArrowUp className="size-3.5 -rotate-90" aria-hidden="true" />
                    </button>
                    <button type="button" aria-label={t('move_right')} onClick={() => moveImage(i, 1)} className="rounded-md bg-white/90 p-1 text-slate-700 hover:bg-white">
                      <ArrowDown className="size-3.5 -rotate-90" aria-hidden="true" />
                    </button>
                  </div>
                  <div className="flex gap-1">
                    {!isCover && (
                      <button type="button" onClick={() => set('cover_image', url)} className="rounded-md bg-white/90 px-1.5 text-[10px] font-bold text-slate-700 hover:bg-white">
                        {t('set_cover')}
                      </button>
                    )}
                    <button type="button" aria-label={t('remove_photo')} onClick={() => removeImage(url)} className="rounded-md bg-white/90 p-1 text-red-600 hover:bg-white">
                      <Trash2 className="size-3.5" aria-hidden="true" />
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
          {values.gallery.length < MAX_GALLERY && (
            <button
              type="button"
              onClick={() => fileRef.current?.click()}
              disabled={uploading > 0}
              className="flex aspect-4/3 flex-col items-center justify-center gap-1.5 rounded-xl border-2 border-dashed border-slate-300 text-xs font-semibold text-slate-500 hover:border-orange-400 hover:text-orange-700 disabled:opacity-60 dark:border-stone-700"
            >
              {uploading > 0 ? <Loader2 className="size-6 animate-spin" aria-hidden="true" /> : <ImagePlus className="size-6" aria-hidden="true" />}
              {uploading > 0 ? t('uploading', { count: uploading }) : t('add_photos')}
            </button>
          )}
        </div>
        <input ref={fileRef} type="file" accept={IMAGE_ACCEPT} multiple hidden onChange={(e) => uploadFiles(e.target.files)} />
        {err('gallery') && <p className="text-xs font-medium text-red-600">{err('gallery')}</p>}
      </Section>

      {/* Liên kết */}
      <Section title={t('section_links')} desc={t('section_links_desc')}>
        <Field label={t('related_attraction')} hint={t('related_attraction_hint')} error={err('related_attraction_id')}>
          <select className={inputCls} value={values.related_attraction_id} onChange={(e) => set('related_attraction_id', e.target.value)}>
            <option value="">{t('none')}</option>
            {options.attractions.map((a) => (
              <option key={a.id} value={a.id}>
                {a.name}
                {a.district ? ` — ${a.district}` : ''}
              </option>
            ))}
          </select>
        </Field>

        {values.kind === 'food' && (
          <div className="space-y-2">
            <span className="text-xs font-semibold text-slate-700 dark:text-stone-300">{t('related_specialties')}</span>
            <p className="text-[11px] text-slate-400">{t('related_specialties_hint')}</p>
            <div className="flex flex-wrap gap-2">
              {values.related_specialty_ids.map((id) => {
                const s = options.specialties.find((x) => x.id === id);
                return (
                  <span key={id} className="flex items-center gap-1 rounded-full bg-orange-50 px-3 py-1 text-xs font-semibold text-orange-700 dark:bg-orange-950/30 dark:text-orange-300">
                    {s?.name || id}
                    <button type="button" aria-label={t('remove_item', { name: s?.name || '' })} onClick={() => set('related_specialty_ids', values.related_specialty_ids.filter((x) => x !== id))}>
                      <X className="size-3.5" aria-hidden="true" />
                    </button>
                  </span>
                );
              })}
            </div>
            {values.related_specialty_ids.length < 10 && (
              <div className="max-w-md space-y-1">
                <input className={inputCls} value={specialtyQuery} onChange={(e) => setSpecialtyQuery(e.target.value)} placeholder={t('specialty_search')} />
                {specialtyQuery && (
                  <ul className="max-h-48 overflow-auto rounded-xl border border-slate-200 bg-white text-sm shadow-sm dark:border-stone-700 dark:bg-stone-900">
                    {filteredSpecialties.length === 0 && <li className="px-3 py-2 text-xs text-slate-500">{t('no_match')}</li>}
                    {filteredSpecialties.map((s) => (
                      <li key={s.id}>
                        <button
                          type="button"
                          onClick={() => {
                            set('related_specialty_ids', [...values.related_specialty_ids, s.id]);
                            setSpecialtyQuery('');
                          }}
                          className="w-full px-3 py-2 text-left hover:bg-orange-50 dark:hover:bg-stone-800"
                        >
                          {s.name}
                        </button>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            )}
          </div>
        )}
      </Section>

      {/* Thanh lưu cố định */}
      <div className="fixed inset-x-0 bottom-0 z-30 border-t border-slate-200 bg-white/95 px-4 py-3 backdrop-blur dark:border-stone-800 dark:bg-stone-950/95">
        <div className="mx-auto flex max-w-[1200px] items-center justify-end gap-3">
          {notice && (
            <p
              role={notice.type === 'error' ? 'alert' : 'status'}
              className={cn('mr-auto flex items-center gap-1.5 text-sm font-medium', notice.type === 'error' ? 'text-red-600' : 'text-emerald-700')}
            >
              {notice.type === 'error' ? <AlertCircle className="size-4 shrink-0" aria-hidden="true" /> : <CheckCircle2 className="size-4 shrink-0" aria-hidden="true" />}
              {notice.text}
            </p>
          )}
          <Link href="/account/services" className="rounded-xl px-4 py-2.5 text-sm font-semibold text-slate-600 hover:bg-slate-100 dark:text-stone-300 dark:hover:bg-stone-800">
            {t('back')}
          </Link>
          <button
            type="submit"
            disabled={saving || uploading > 0}
            className="flex items-center gap-1.5 rounded-xl bg-orange-600 px-5 py-2.5 text-sm font-bold text-white hover:bg-orange-700 disabled:opacity-60"
          >
            {saving && <Loader2 className="size-4 animate-spin" aria-hidden="true" />}
            {mode === 'create' ? t('create') : t('save')}
          </button>
        </div>
      </div>
    </form>
  );
}
