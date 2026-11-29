'use client';

import React, { useRef, useState } from 'react';
import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  Check,
  CheckCircle2,
  Compass,
  FileText,
  Hotel,
  Loader2,
  ShieldCheck,
  Store,
  Trash2,
  Upload,
  type LucideIcon,
} from 'lucide-react';
import { useLocale, useTranslations } from 'next-intl';
import { useAuth } from '@/providers/auth-provider';
import { Link } from '@/i18n/navigation';
import { cn } from '@/lib/utils';

type PartnerType = 'service' | 'guide' | 'shop';
interface UploadedDoc {
  path: string;
  name: string;
  type: string;
  size: number;
}

const TYPES: { id: PartnerType; icon: LucideIcon }[] = [
  { id: 'service', icon: Hotel },
  { id: 'guide', icon: Compass },
  { id: 'shop', icon: Store },
];
const SERVICE_KINDS = ['stay', 'food', 'transport', 'tour', 'essential'];
const GUIDE_LANGS = ['vi', 'en', 'zh', 'fr', 'ja', 'ko', 'ru', 'de', 'th'];
const CARD_TYPES = ['Nội địa', 'Quốc tế', 'Tại điểm'];
// Tên địa danh/chủ đề là dữ liệu hiển thị cho du khách, khớp bộ lọc trang HDV → giữ nguyên tiếng Việt
const AREAS = ['TP Hà Tĩnh', 'Nghi Xuân', 'Can Lộc', 'Cẩm Xuyên', 'Thạch Hà', 'Hương Sơn', 'Hương Khê', 'Kỳ Anh', 'Đức Thọ', 'Lộc Hà'];
const SPECIALTIES = ['Văn hoá - Lịch sử', 'Di tích Nguyễn Du', 'Ngã ba Đồng Lộc', 'Biển Thiên Cầm', 'Ẩm thực Hà Tĩnh', 'Du lịch sinh thái'];
const MAX_DOCS = 6;
const MAX_BYTES = 10 * 1024 * 1024;

const inputClass =
  'w-full rounded-xl border border-slate-200 bg-white p-2.5 text-sm text-slate-800 focus:border-orange-500 focus:outline-none dark:border-stone-700 dark:bg-stone-800 dark:text-stone-200';
const labelClass = 'mb-1 block text-xs font-semibold text-slate-700 dark:text-stone-300';
const btnPrimary =
  'flex items-center gap-1.5 rounded-xl bg-orange-600 px-6 py-2.5 text-sm font-bold text-white shadow-md transition-colors hover:bg-orange-700 disabled:opacity-50';
const btnSecondary =
  'flex items-center gap-1 rounded-xl border border-slate-200 bg-white px-5 py-2.5 text-sm font-semibold text-slate-700 transition-colors hover:bg-slate-50 dark:border-stone-700 dark:bg-stone-800 dark:text-stone-300';

function Chip({ active, onClick, children }: { active: boolean; onClick: () => void; children: React.ReactNode }) {
  return (
    <button
      type="button"
      aria-pressed={active}
      onClick={onClick}
      className={cn(
        'flex items-center gap-1 rounded-lg border px-2.5 py-1.5 text-xs font-medium transition-colors',
        active
          ? 'border-orange-300 bg-orange-50 font-semibold text-orange-700 dark:border-stone-600 dark:bg-stone-800 dark:text-amber-400'
          : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50 dark:border-stone-700 dark:bg-stone-900 dark:text-stone-400',
      )}
    >
      {active && <Check className="size-3" aria-hidden="true" />}
      {children}
    </button>
  );
}

const toggle = (list: string[], value: string) => (list.includes(value) ? list.filter((v) => v !== value) : [...list, value]);

export function PartnerRegisterWizard() {
  const t = useTranslations('partner');
  const tk = useTranslations('services');
  const tg = useTranslations('tour_guides');
  const locale = useLocale();
  const { user, isLoading: authLoading } = useAuth();
  const fileInput = useRef<HTMLInputElement>(null);

  const [step, setStep] = useState(1);
  const [partnerType, setPartnerType] = useState<PartnerType>('service');

  const [name, setName] = useState('');
  const [phone, setPhone] = useState(user?.phoneNumber || '');
  const [address, setAddress] = useState('');
  const [district, setDistrict] = useState('TP Hà Tĩnh');
  const [description, setDescription] = useState('');
  const [serviceKind, setServiceKind] = useState('stay');
  const [cardNumber, setCardNumber] = useState('');
  const [cardType, setCardType] = useState(CARD_TYPES[0]);
  const [languages, setLanguages] = useState<string[]>(['vi']);
  const [areas, setAreas] = useState<string[]>([]);
  const [specialties, setSpecialties] = useState<string[]>([]);
  const [experienceYears, setExperienceYears] = useState(1);
  const [dailyRate, setDailyRate] = useState(800000);
  const [halfDayRate, setHalfDayRate] = useState(500000);

  const [documents, setDocuments] = useState<UploadedDoc[]>([]);
  const [uploading, setUploading] = useState(false);
  const [agreed, setAgreed] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [isSuccess, setIsSuccess] = useState(false);

  const vnd = (n: number) => new Intl.NumberFormat(locale, { style: 'currency', currency: 'VND', maximumFractionDigits: 0 }).format(n);
  const isGuide = partnerType === 'guide';

  if (authLoading) {
    return <div className="mx-auto h-80 max-w-3xl animate-pulse rounded-2xl bg-white dark:bg-stone-900" />;
  }

  if (!user) {
    return (
      <div className="mx-auto max-w-3xl space-y-4 rounded-2xl border border-slate-200 bg-white p-8 text-center shadow-sm dark:border-stone-800 dark:bg-stone-900">
        <ShieldCheck className="mx-auto size-10 text-orange-600" aria-hidden="true" />
        <h2 className="text-lg font-bold text-slate-900 dark:text-white">{t('login_required_title')}</h2>
        <p className="text-sm text-slate-600 dark:text-stone-300">{t('login_required_desc')}</p>
        <Link href="/auth/login?next=/partner/register" className={cn(btnPrimary, 'mx-auto w-fit')}>
          {t('login_cta')}
        </Link>
      </div>
    );
  }

  const validateStep2 = () => {
    if (!name.trim() || !phone.trim() || !address.trim()) return t('err_required');
    if (isGuide && !cardNumber.trim()) return t('err_card');
    if (isGuide && languages.length === 0) return t('err_languages');
    return '';
  };

  const goNext = () => {
    const err = step === 2 ? validateStep2() : step === 3 && documents.length === 0 ? t('err_documents') : '';
    setErrorMsg(err);
    if (!err) setStep((s) => s + 1);
  };

  const handleFiles = async (files: FileList | null) => {
    if (!files?.length) return;
    setErrorMsg('');
    const room = MAX_DOCS - documents.length;
    const picked = Array.from(files).slice(0, room);
    if (files.length > room) setErrorMsg(t('err_max_docs', { max: MAX_DOCS }));

    setUploading(true);
    for (const file of picked) {
      if (file.size > MAX_BYTES) {
        setErrorMsg(t('err_too_large', { name: file.name }));
        continue;
      }
      const body = new FormData();
      body.append('file', file);
      try {
        const res = await fetch('/api/partner/documents', { method: 'POST', body });
        const json = await res.json();
        if (!res.ok || !json.success) {
          setErrorMsg(json.code === 'bad_type' ? t('err_bad_type', { name: file.name }) : t('err_upload', { name: file.name }));
          continue;
        }
        setDocuments((prev) => [...prev, json.data]);
      } catch {
        setErrorMsg(t('err_upload', { name: file.name }));
      }
    }
    setUploading(false);
  };

  const handleSubmit = async () => {
    if (!agreed) {
      setErrorMsg(t('err_agree'));
      return;
    }
    setSubmitting(true);
    setErrorMsg('');
    try {
      const res = await fetch('/api/partner/applications', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          type: partnerType,
          shop_name: name.trim(),
          phone_number: phone.trim(),
          description,
          documents,
          service_kind: partnerType === 'service' ? serviceKind : null,
          // Bảng hồ sơ chưa có cột huyện/thị → ghép vào địa chỉ
          business_address: district ? `${address.trim()}, ${district}` : address.trim(),
          guide_card_number: isGuide ? cardNumber.trim() : null,
          guide_card_type: isGuide ? cardType : null,
          guide_languages: isGuide ? languages : null,
          guide_areas: isGuide ? areas : null,
          guide_specialties: isGuide ? specialties : null,
          experience_years: isGuide ? experienceYears : 1,
          daily_rate: isGuide ? dailyRate : 0,
          half_day_rate: isGuide ? halfDayRate : 0,
          bio: description,
          step: 4,
        }),
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        throw new Error(locale === 'vi' && data.message ? data.message : t('err_generic'));
      }
      setIsSuccess(true);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : t('err_generic'));
    } finally {
      setSubmitting(false);
    }
  };

  const steps = [t('step_type'), t('step_details'), t('step_documents'), t('step_review')];

  return (
    <div className="mx-auto max-w-3xl rounded-2xl border border-slate-200 bg-white p-6 shadow-sm sm:p-10 dark:border-stone-800 dark:bg-stone-900">
      {!isSuccess && (
        <ol className="mb-8 grid grid-cols-4 gap-2" aria-label={t('progress')}>
          {steps.map((label, i) => {
            const n = i + 1;
            return (
              <li key={label} aria-current={step === n ? 'step' : undefined} className="space-y-1.5">
                <div className={cn('h-1.5 rounded-full', step >= n ? 'bg-orange-600' : 'bg-slate-100 dark:bg-stone-800')} />
                <span className={cn('block text-[11px] font-semibold sm:text-xs', step >= n ? 'text-orange-600' : 'text-slate-400')}>
                  <span className="hidden sm:inline">{n}. </span>
                  {label}
                </span>
              </li>
            );
          })}
        </ol>
      )}

      {errorMsg && (
        <div role="alert" className="mb-6 flex items-center gap-2 rounded-xl border border-red-200 bg-red-50 p-3.5 text-sm text-red-700 dark:border-red-900/50 dark:bg-red-950/30 dark:text-red-300">
          <AlertCircle className="size-4 shrink-0" aria-hidden="true" />
          {errorMsg}
        </div>
      )}

      {isSuccess ? (
        <div className="space-y-4 py-8 text-center">
          <div className="mx-auto flex size-20 items-center justify-center rounded-full bg-emerald-100 text-emerald-600 dark:bg-emerald-950/60 dark:text-emerald-400">
            <CheckCircle2 className="size-10" aria-hidden="true" />
          </div>
          <h2 className="text-2xl font-bold text-slate-900 dark:text-white">{t('success_title')}</h2>
          <p className="mx-auto max-w-md text-sm leading-relaxed text-slate-600 dark:text-stone-300">{t('success_desc')}</p>
          <div className="flex justify-center gap-3 pt-4">
            <Link href="/account/partner" className={btnPrimary}>
              {t('view_status')}
            </Link>
            <Link href="/" className={btnSecondary}>
              {t('back_home')}
            </Link>
          </div>
        </div>
      ) : (
        <>
          {step === 1 && (
            <div className="space-y-6">
              <div className="space-y-1 text-center">
                <h2 className="text-xl font-bold text-slate-900 dark:text-white">{t('type_title')}</h2>
                <p className="text-sm text-slate-500">{t('type_desc')}</p>
              </div>
              <div role="radiogroup" aria-label={t('type_title')} className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                {TYPES.map(({ id, icon: Icon }) => (
                  <button
                    key={id}
                    type="button"
                    role="radio"
                    aria-checked={partnerType === id}
                    onClick={() => setPartnerType(id)}
                    className={cn(
                      'rounded-xl border-2 p-5 text-center transition-all',
                      partnerType === id
                        ? 'border-orange-600 bg-orange-50/50 shadow-md dark:bg-stone-800'
                        : 'border-slate-200 hover:border-slate-300 dark:border-stone-800',
                    )}
                  >
                    <div className="mx-auto mb-3 flex size-12 items-center justify-center rounded-xl bg-orange-100 text-orange-600">
                      <Icon className="size-6" aria-hidden="true" />
                    </div>
                    <span className="block text-sm font-bold text-slate-900 dark:text-white">{t(`type_${id}`)}</span>
                    <span className="mt-1 block text-xs text-slate-500">{t(`type_${id}_desc`)}</span>
                  </button>
                ))}
              </div>
              {partnerType === 'shop' && <p className="text-center text-xs text-slate-500">{t('shop_note')}</p>}
              <div className="flex justify-end">
                <button type="button" onClick={goNext} className={btnPrimary}>
                  {t('next')}
                  <ArrowRight className="size-4" aria-hidden="true" />
                </button>
              </div>
            </div>
          )}

          {step === 2 && (
            <div className="space-y-4">
              <div className="border-b border-slate-100 pb-3 dark:border-stone-800">
                <h2 className="text-lg font-bold text-slate-900 dark:text-white">{t(isGuide ? 'details_title_guide' : 'details_title_business')}</h2>
                <p className="text-sm text-slate-500">{t('details_desc')}</p>
              </div>

              <div>
                <label htmlFor="pw-name" className={labelClass}>
                  {t(isGuide ? 'name_guide' : 'name_business')}
                </label>
                <input id="pw-name" type="text" value={name} onChange={(e) => setName(e.target.value)} className={inputClass} />
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <label htmlFor="pw-phone" className={labelClass}>
                    {t('phone')}
                  </label>
                  <input id="pw-phone" type="tel" autoComplete="tel" placeholder="0912 345 678" value={phone} onChange={(e) => setPhone(e.target.value)} className={inputClass} />
                </div>
                <div>
                  <label htmlFor="pw-district" className={labelClass}>
                    {t('district')}
                  </label>
                  <select id="pw-district" value={district} onChange={(e) => setDistrict(e.target.value)} className={inputClass}>
                    {AREAS.map((a) => (
                      <option key={a} value={a}>
                        {a}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              {partnerType === 'service' && (
                <div>
                  <label htmlFor="pw-kind" className={labelClass}>
                    {t('service_kind')}
                  </label>
                  <select id="pw-kind" value={serviceKind} onChange={(e) => setServiceKind(e.target.value)} className={inputClass}>
                    {SERVICE_KINDS.map((k) => (
                      <option key={k} value={k}>
                        {tk(`kind_${k}`)}
                      </option>
                    ))}
                  </select>
                </div>
              )}

              {isGuide && (
                <fieldset className="space-y-4 rounded-xl border border-slate-100 bg-slate-50 p-4 dark:border-stone-800 dark:bg-stone-950">
                  <legend className="sr-only">{t('guide_info')}</legend>
                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                    <div>
                      <label htmlFor="pw-card" className={labelClass}>
                        {t('card_number')}
                      </label>
                      <input id="pw-card" type="text" value={cardNumber} onChange={(e) => setCardNumber(e.target.value)} className={inputClass} />
                    </div>
                    <div>
                      <label htmlFor="pw-cardtype" className={labelClass}>
                        {t('card_type')}
                      </label>
                      <select id="pw-cardtype" value={cardType} onChange={(e) => setCardType(e.target.value)} className={inputClass}>
                        {CARD_TYPES.map((c, i) => (
                          <option key={c} value={c}>
                            {t(`card_type_${i}`)}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>

                  <div>
                    <span className={labelClass}>{t('languages')}</span>
                    <div className="flex flex-wrap gap-1.5">
                      {GUIDE_LANGS.map((code) => (
                        <Chip key={code} active={languages.includes(code)} onClick={() => setLanguages((l) => toggle(l, code))}>
                          {t(`lang_${code}`)}
                        </Chip>
                      ))}
                    </div>
                  </div>

                  <div>
                    <span className={labelClass}>{t('areas')}</span>
                    <div className="flex flex-wrap gap-1.5">
                      {AREAS.map((a) => (
                        <Chip key={a} active={areas.includes(a)} onClick={() => setAreas((l) => toggle(l, a))}>
                          {a}
                        </Chip>
                      ))}
                    </div>
                  </div>

                  <div>
                    <span className={labelClass}>{t('specialties')}</span>
                    <div className="flex flex-wrap gap-1.5">
                      {SPECIALTIES.map((s) => (
                        <Chip key={s} active={specialties.includes(s)} onClick={() => setSpecialties((l) => toggle(l, s))}>
                          {s}
                        </Chip>
                      ))}
                    </div>
                  </div>

                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                    <div>
                      <label htmlFor="pw-exp" className={labelClass}>
                        {t('experience_years')}
                      </label>
                      <input id="pw-exp" type="number" min={0} max={60} value={experienceYears} onChange={(e) => setExperienceYears(Math.max(0, Number(e.target.value) || 0))} className={inputClass} />
                    </div>
                    <div>
                      <label htmlFor="pw-daily" className={labelClass}>
                        {t('daily_rate')}
                      </label>
                      <input id="pw-daily" type="number" min={0} step={50000} value={dailyRate} onChange={(e) => setDailyRate(Math.max(0, Number(e.target.value) || 0))} className={inputClass} />
                    </div>
                    <div>
                      <label htmlFor="pw-half" className={labelClass}>
                        {t('half_day_rate')}
                      </label>
                      <input id="pw-half" type="number" min={0} step={50000} value={halfDayRate} onChange={(e) => setHalfDayRate(Math.max(0, Number(e.target.value) || 0))} className={inputClass} />
                    </div>
                  </div>
                </fieldset>
              )}

              <div>
                <label htmlFor="pw-address" className={labelClass}>
                  {t('address')}
                </label>
                <input id="pw-address" type="text" autoComplete="street-address" placeholder={t('address_placeholder')} value={address} onChange={(e) => setAddress(e.target.value)} className={inputClass} />
              </div>

              <div>
                <label htmlFor="pw-desc" className={labelClass}>
                  {t(isGuide ? 'bio' : 'description')}
                </label>
                <textarea id="pw-desc" rows={4} placeholder={t(isGuide ? 'bio_placeholder' : 'description_placeholder')} value={description} onChange={(e) => setDescription(e.target.value)} className={inputClass} />
              </div>

              <div className="flex justify-between pt-2">
                <button type="button" onClick={() => setStep(1)} className={btnSecondary}>
                  <ArrowLeft className="size-4" aria-hidden="true" />
                  {t('back')}
                </button>
                <button type="button" onClick={goNext} className={btnPrimary}>
                  {t('next')}
                  <ArrowRight className="size-4" aria-hidden="true" />
                </button>
              </div>
            </div>
          )}

          {step === 3 && (
            <div className="space-y-4">
              <div className="border-b border-slate-100 pb-3 dark:border-stone-800">
                <h2 className="text-lg font-bold text-slate-900 dark:text-white">{t('docs_title')}</h2>
                <p className="text-sm text-slate-500">{t(`docs_hint_${partnerType}`)}</p>
              </div>

              <div
                onDragOver={(e) => e.preventDefault()}
                onDrop={(e) => {
                  e.preventDefault();
                  handleFiles(e.dataTransfer.files);
                }}
                className="rounded-xl border-2 border-dashed border-slate-300 bg-slate-50 p-6 text-center dark:border-stone-700 dark:bg-stone-950"
              >
                {uploading ? (
                  <Loader2 className="mx-auto mb-2 size-10 animate-spin text-orange-500" aria-hidden="true" />
                ) : (
                  <Upload className="mx-auto mb-2 size-10 text-slate-400" aria-hidden="true" />
                )}
                <p className="text-sm font-semibold text-slate-700 dark:text-stone-300">{uploading ? t('uploading') : t('drop_here')}</p>
                <p className="mt-1 text-xs text-slate-400">{t('docs_formats', { max: MAX_DOCS })}</p>
                <input
                  ref={fileInput}
                  type="file"
                  accept="image/jpeg,image/png,image/webp,application/pdf"
                  multiple
                  hidden
                  onChange={(e) => {
                    handleFiles(e.target.files);
                    e.target.value = '';
                  }}
                />
                <button
                  type="button"
                  disabled={uploading || documents.length >= MAX_DOCS}
                  onClick={() => fileInput.current?.click()}
                  className="mt-3 rounded-lg border border-slate-200 bg-white px-4 py-2 text-xs font-bold text-slate-700 shadow-xs hover:bg-slate-50 disabled:opacity-50 dark:border-stone-700 dark:bg-stone-800 dark:text-stone-200"
                >
                  {t('choose_files')}
                </button>
              </div>

              {documents.length > 0 && (
                <ul className="divide-y divide-slate-100 rounded-xl border border-slate-200 dark:divide-stone-800 dark:border-stone-800">
                  {documents.map((doc) => (
                    <li key={doc.path} className="flex items-center gap-3 p-3 text-sm">
                      <FileText className="size-4 shrink-0 text-orange-600" aria-hidden="true" />
                      <a
                        href={`/api/partner/documents?path=${encodeURIComponent(doc.path)}`}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="min-w-0 flex-1 truncate text-slate-700 hover:text-orange-600 dark:text-stone-300"
                      >
                        {doc.name}
                      </a>
                      <span className="shrink-0 text-xs text-slate-400">{(doc.size / 1024 / 1024).toFixed(1)} MB</span>
                      <button
                        type="button"
                        aria-label={t('remove_file', { name: doc.name })}
                        onClick={() => setDocuments((d) => d.filter((x) => x.path !== doc.path))}
                        className="rounded-md p-1.5 text-slate-400 hover:bg-red-50 hover:text-red-600"
                      >
                        <Trash2 className="size-4" aria-hidden="true" />
                      </button>
                    </li>
                  ))}
                </ul>
              )}

              <div className="rounded-xl border border-amber-200 bg-amber-50 p-3.5 text-xs leading-relaxed text-amber-800 dark:border-amber-900/40 dark:bg-amber-950/20 dark:text-amber-300">
                <p className="flex items-center gap-1 font-bold">
                  <ShieldCheck className="size-3.5 text-amber-600" aria-hidden="true" /> {t('privacy_title')}
                </p>
                {t('privacy_desc')}
              </div>

              <div className="flex justify-between pt-2">
                <button type="button" onClick={() => setStep(2)} className={btnSecondary}>
                  <ArrowLeft className="size-4" aria-hidden="true" />
                  {t('back')}
                </button>
                <button type="button" disabled={uploading} onClick={goNext} className={btnPrimary}>
                  {t('review')}
                  <ArrowRight className="size-4" aria-hidden="true" />
                </button>
              </div>
            </div>
          )}

          {step === 4 && (
            <div className="space-y-4">
              <div className="border-b border-slate-100 pb-3 dark:border-stone-800">
                <h2 className="text-lg font-bold text-slate-900 dark:text-white">{t('review_title')}</h2>
                <p className="text-sm text-slate-500">{t('review_desc')}</p>
              </div>

              <dl className="space-y-2 rounded-xl border border-slate-200 bg-slate-50 p-4 text-sm dark:border-stone-800 dark:bg-stone-950">
                {[
                  [t('review_type'), t(`type_${partnerType}`) + (partnerType === 'service' ? ` · ${tk(`kind_${serviceKind}`)}` : '')],
                  [t(isGuide ? 'name_guide' : 'name_business'), name],
                  [t('phone'), phone],
                  [t('address'), `${address}, ${district}`],
                  ...(isGuide
                    ? [
                        [t('card_number'), `${cardNumber} (${t(`card_type_${CARD_TYPES.indexOf(cardType)}`)})`],
                        [t('languages'), languages.map((l) => t(`lang_${l}`)).join(', ')],
                        [tg('daily_rate'), vnd(dailyRate)],
                      ]
                    : []),
                  [t('docs_title'), t('docs_count', { count: documents.length })],
                ].map(([k, v]) => (
                  <div key={k} className="flex justify-between gap-4">
                    <dt className="shrink-0 text-slate-500">{k}</dt>
                    <dd className="min-w-0 truncate text-right font-semibold text-slate-800 dark:text-white">{v}</dd>
                  </div>
                ))}
              </dl>

              <label className="flex items-start gap-2 text-sm text-slate-700 dark:text-stone-300">
                <input type="checkbox" checked={agreed} onChange={(e) => setAgreed(e.target.checked)} className="mt-0.5 size-4 accent-orange-600" />
                {t('agree')}
              </label>

              <div className="flex justify-between pt-2">
                <button type="button" onClick={() => setStep(3)} className={btnSecondary}>
                  <ArrowLeft className="size-4" aria-hidden="true" />
                  {t('back')}
                </button>
                <button type="button" disabled={submitting} onClick={handleSubmit} className={btnPrimary}>
                  {submitting ? t('submitting') : t('submit')}
                  <CheckCircle2 className="size-4" aria-hidden="true" />
                </button>
              </div>
            </div>
          )}
        </>
      )}
    </div>
  );
}
