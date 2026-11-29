'use client';

import { useEffect, useMemo, useState } from 'react';
import Image from 'next/image';
import { useFormatter, useLocale, useTranslations } from 'next-intl';
import {
  AlertTriangle,
  ArrowLeft,
  Calendar,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Clock,
  Compass,
  Loader2,
  MapPin,
  Plus,
  Save,
  Search,
  Trash2,
  Users,
  Wallet,
  X,
} from 'lucide-react';
import { Link, useRouter } from '@/i18n/navigation';
import { MapView } from '@/components/map/map-view';
import { matchesUnaccent } from '@/lib/unaccent';
import { cn } from '@/lib/utils';
import type { AttractionPickerOption } from '@/lib/data/attractions';

interface PlannerItem {
  id: string;
  day_number: number;
  order_index: number;
  attraction_id: string | null;
  custom_title: string;
  notes: string;
  start_time: string;
  end_time: string;
  estimated_cost: number;
  lat: number | null;
  lng: number | null;
  image: string | null;
}

const MAX_DAYS = 7;
const CHILD_WEIGHT = 0.5;
const DRAFT_KEY = 'hatinh_draft_itinerary';

const inputClass =
  'h-10 w-full rounded-xl border border-slate-200 bg-white px-3 text-sm text-slate-800 focus:border-orange-500 focus:outline-none focus:ring-2 focus:ring-orange-500/20 dark:border-stone-700 dark:bg-stone-800 dark:text-stone-100';
const cardClass = 'rounded-2xl border border-slate-200/90 bg-white p-5 shadow-xs sm:p-6 dark:border-stone-800 dark:bg-stone-900';

const newId = () => (typeof crypto !== 'undefined' && 'randomUUID' in crypto ? crypto.randomUUID() : `${Date.now()}-${Math.random()}`);

export default function ItineraryCreateClient({ attractions }: { attractions: AttractionPickerOption[] }) {
  const t = useTranslations('planner');
  const locale = useLocale();
  const format = useFormatter();
  const router = useRouter();
  const vnd = (n: number) => format.number(n, { style: 'currency', currency: 'VND', maximumFractionDigits: 0 });

  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [totalDays, setTotalDays] = useState(2);
  const [activeDay, setActiveDay] = useState(1);
  const [adults, setAdults] = useState(2);
  const [children, setChildren] = useState(0);
  const [budget, setBudget] = useState(3_000_000);
  const [items, setItems] = useState<PlannerItem[]>([]);
  const [isPublic, setIsPublic] = useState(true);
  const [isSaving, setIsSaving] = useState(false);
  const [error, setError] = useState('');

  const [pickerOpen, setPickerOpen] = useState(false);
  const [pickerQuery, setPickerQuery] = useState('');
  const [customName, setCustomName] = useState('');

  const byId = useMemo(() => new Map(attractions.map((a) => [a.id, a])), [attractions]);

  // Bản nháp từ trợ lý AI hoặc nhân bản lịch trình mẫu
  useEffect(() => {
    try {
      const raw = sessionStorage.getItem(DRAFT_KEY);
      if (!raw) return;
      sessionStorage.removeItem(DRAFT_KEY);
      const d = JSON.parse(raw);
      if (d.title) setTitle(String(d.title));
      if (d.description) setDescription(String(d.description));
      if (d.total_days) setTotalDays(Math.min(MAX_DAYS, Math.max(1, Number(d.total_days))));
      if (d.adults_count) setAdults(Number(d.adults_count));
      if (d.children_count !== undefined) setChildren(Number(d.children_count));
      if (d.estimated_budget) setBudget(Number(d.estimated_budget));
      if (Array.isArray(d.places)) {
        setItems(
          d.places.map((p: Record<string, unknown>, idx: number) => {
            const linked = p.attraction_id ? byId.get(String(p.attraction_id)) : undefined;
            return {
              id: newId(),
              day_number: Math.min(MAX_DAYS, Number(p.day_number) || 1),
              order_index: Number(p.order_index ?? idx),
              attraction_id: linked?.id ?? null,
              custom_title: String(p.name || p.custom_title || linked?.name || ''),
              notes: String(p.notes || ''),
              start_time: String(p.start_time || '09:00').slice(0, 5),
              end_time: String(p.end_time || '11:00').slice(0, 5),
              estimated_cost: Number(p.estimated_cost ?? linked?.price ?? 0),
              lat: linked?.lat ?? (typeof p.lat === 'number' ? p.lat : null),
              lng: linked?.lng ?? (typeof p.lng === 'number' ? p.lng : null),
              image: linked?.image ?? null,
            } satisfies PlannerItem;
          }),
        );
      }
    } catch {
      // bản nháp hỏng → bắt đầu trống
    }
  }, [byId]);

  // Chỉ tính các chặng thuộc số ngày hiện tại (giảm số ngày thì các chặng ngày thừa bị loại khi lưu)
  const activeItems = useMemo(() => items.filter((it) => it.day_number <= totalDays), [items, totalDays]);
  const hiddenCount = items.length - activeItems.length;

  const dayItems = useMemo(
    () => activeItems.filter((it) => it.day_number === activeDay).sort((a, b) => a.order_index - b.order_index),
    [activeItems, activeDay],
  );

  const cost = useMemo(() => {
    const weight = Math.max(1, adults + children * CHILD_WEIGHT);
    const perPerson = activeItems.reduce((sum, it) => sum + (Number(it.estimated_cost) || 0), 0);
    const total = Math.round(perPerson * weight);
    const diff = budget - total;
    return { perPerson, total, diff, percent: budget > 0 ? Math.min(100, (total / budget) * 100) : 0, over: diff < 0 };
  }, [activeItems, adults, children, budget]);

  const markers = useMemo(
    () =>
      dayItems
        .filter((it) => it.lat !== null && it.lng !== null)
        .map((it, idx) => ({
          id: it.id,
          lat: it.lat!,
          lng: it.lng!,
          title: `${idx + 1}. ${it.custom_title}`,
          subtitle: `${it.start_time} – ${it.end_time}`,
        })),
    [dayItems],
  );

  const updateItem = <K extends keyof PlannerItem>(id: string, field: K, value: PlannerItem[K]) =>
    setItems((prev) => prev.map((it) => (it.id === id ? { ...it, [field]: value } : it)));

  const move = (index: number, dir: -1 | 1) => {
    const target = index + dir;
    if (target < 0 || target >= dayItems.length) return;
    const a = dayItems[index];
    const b = dayItems[target];
    setItems((prev) => prev.map((it) => (it.id === a.id ? { ...it, order_index: b.order_index } : it.id === b.id ? { ...it, order_index: a.order_index } : it)));
  };

  // Chuyển chặng sang ngày khác → nằm cuối ngày đó
  const moveToDay = (id: string, day: number) => {
    const last = Math.max(-1, ...items.filter((it) => it.day_number === day).map((it) => it.order_index));
    setItems((prev) => prev.map((it) => (it.id === id ? { ...it, day_number: day, order_index: last + 1 } : it)));
  };

  // Giờ bắt đầu mặc định nối tiếp chặng cuối trong ngày
  const nextSlot = () => {
    const lastEnd = dayItems[dayItems.length - 1]?.end_time || '08:00';
    const [h = 8, m = 0] = lastEnd.split(':').map(Number);
    const pad = (n: number) => String(n).padStart(2, '0');
    const startH = Math.min(21, h);
    return { start: `${pad(startH)}:${pad(m)}`, end: `${pad(Math.min(23, startH + 2))}:${pad(m)}` };
  };

  const addItem = (base: Partial<PlannerItem> & { custom_title: string }) => {
    const { start, end } = nextSlot();
    const maxOrder = Math.max(-1, ...dayItems.map((it) => it.order_index));
    setItems((prev) => [
      ...prev,
      {
        id: newId(),
        day_number: activeDay,
        order_index: maxOrder + 1,
        attraction_id: null,
        notes: '',
        start_time: start,
        end_time: end,
        estimated_cost: 0,
        lat: null,
        lng: null,
        image: null,
        ...base,
      },
    ]);
    setPickerOpen(false);
    setPickerQuery('');
    setCustomName('');
  };

  const filteredOptions = useMemo(
    () => (pickerQuery.trim() ? attractions.filter((a) => matchesUnaccent(a.name, pickerQuery)) : attractions).slice(0, 30),
    [attractions, pickerQuery],
  );

  useEffect(() => {
    if (!pickerOpen) return;
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && setPickerOpen(false);
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [pickerOpen]);

  const save = async () => {
    setError('');
    if (!title.trim()) {
      setError(t('err_title'));
      return;
    }
    if (activeItems.length === 0) {
      setError(t('err_empty'));
      return;
    }
    setIsSaving(true);
    try {
      const res = await fetch('/api/itineraries', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          title: title.trim(),
          description: description.trim() || undefined,
          total_days: totalDays,
          adults_count: adults,
          children_count: children,
          estimated_budget: budget,
          actual_cost: cost.total,
          is_public: isPublic,
          items: activeItems.map((it) => ({
            day_number: it.day_number,
            order_index: it.order_index,
            attraction_id: it.attraction_id,
            custom_title: it.custom_title,
            notes: it.notes || null,
            start_time: it.start_time || null,
            end_time: it.end_time || null,
            estimated_cost: Number(it.estimated_cost) || 0,
            lat: it.lat,
            lng: it.lng,
          })),
        }),
      });
      const data = await res.json();
      if (data.success && data.data?.share_token) {
        router.push(`/itinerary/share/${data.data.share_token}`);
        return;
      }
      setError(locale === 'vi' && data.message ? data.message : t('err_save'));
    } catch {
      setError(t('err_network'));
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <div className="min-h-screen bg-slate-50 pb-28 dark:bg-stone-950 lg:pb-12">
      <div className="mx-auto max-w-[1200px] space-y-5 px-4 py-6 sm:px-6">
        {/* Tiêu đề trang */}
        <div className="flex items-center gap-3">
          <Link href="/itinerary" aria-label={t('back')} className="flex size-10 items-center justify-center rounded-xl bg-white text-slate-600 shadow-xs hover:text-orange-600 dark:bg-stone-900">
            <ArrowLeft className="size-5" aria-hidden="true" />
          </Link>
          <div className="min-w-0 flex-1">
            <h1 className="text-xl font-bold text-slate-900 sm:text-2xl dark:text-white">{t('title')}</h1>
            <p className="text-sm text-slate-500">{t('subtitle')}</p>
          </div>
          <button
            type="button"
            onClick={save}
            disabled={isSaving}
            className="hidden h-11 items-center gap-2 rounded-xl bg-orange-600 px-5 font-bold text-white shadow-md transition-colors hover:bg-orange-700 disabled:opacity-60 lg:flex"
          >
            {isSaving ? <Loader2 className="size-4 animate-spin" aria-hidden="true" /> : <Save className="size-4" aria-hidden="true" />}
            {t('save')}
          </button>
        </div>

        {error && (
          <p role="alert" className="flex items-center gap-2 rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-700">
            <AlertTriangle className="size-4 shrink-0" aria-hidden="true" />
            {error}
          </p>
        )}

        {/* Thông tin chung */}
        <section className={cn(cardClass, 'space-y-4')}>
          <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
            <div className="lg:col-span-2">
              <label htmlFor="it-title" className="mb-1.5 block text-xs font-bold text-slate-700 dark:text-stone-300">
                {t('trip_title')} <span className="text-red-500">*</span>
              </label>
              <input id="it-title" value={title} onChange={(e) => setTitle(e.target.value)} placeholder={t('trip_title_placeholder')} className={cn(inputClass, 'h-11 text-base font-semibold')} />
            </div>
            <div>
              <label htmlFor="it-days" className="mb-1.5 block text-xs font-bold text-slate-700 dark:text-stone-300">
                {t('days')}
              </label>
              <select
                id="it-days"
                value={totalDays}
                onChange={(e) => {
                  const d = Number(e.target.value);
                  setTotalDays(d);
                  if (activeDay > d) setActiveDay(d);
                }}
                className={cn(inputClass, 'h-11 font-semibold')}
              >
                {Array.from({ length: MAX_DAYS }, (_, i) => i + 1).map((d) => (
                  <option key={d} value={d}>
                    {t('days_option', { days: d, nights: d - 1 })}
                  </option>
                ))}
              </select>
            </div>
          </div>
          <div>
            <label htmlFor="it-desc" className="mb-1.5 block text-xs font-bold text-slate-700 dark:text-stone-300">
              {t('description')}
            </label>
            <textarea id="it-desc" rows={2} value={description} onChange={(e) => setDescription(e.target.value)} placeholder={t('description_placeholder')} className={cn(inputClass, 'h-auto py-2')} />
          </div>
          <div className="grid grid-cols-2 gap-3 border-t border-slate-100 pt-4 sm:grid-cols-4 dark:border-stone-800">
            <div>
              <label htmlFor="it-adults" className="mb-1.5 flex items-center gap-1 text-xs font-medium text-slate-600">
                <Users className="size-3.5 text-orange-600" aria-hidden="true" /> {t('adults')}
              </label>
              <input id="it-adults" type="number" min={1} max={50} value={adults} onChange={(e) => setAdults(Math.max(1, Number(e.target.value) || 1))} className={cn(inputClass, 'font-bold')} />
            </div>
            <div>
              <label htmlFor="it-children" className="mb-1.5 flex items-center gap-1 text-xs font-medium text-slate-600">
                <Users className="size-3.5 text-amber-500" aria-hidden="true" /> {t('children')}
              </label>
              <input id="it-children" type="number" min={0} max={50} value={children} onChange={(e) => setChildren(Math.max(0, Number(e.target.value) || 0))} className={cn(inputClass, 'font-bold')} />
            </div>
            <div className="col-span-2">
              <label htmlFor="it-budget" className="mb-1.5 flex items-center gap-1 text-xs font-medium text-slate-600">
                <Wallet className="size-3.5 text-emerald-600" aria-hidden="true" /> {t('budget')}
              </label>
              <input id="it-budget" type="number" min={0} step={100000} value={budget} onChange={(e) => setBudget(Math.max(0, Number(e.target.value) || 0))} className={cn(inputClass, 'font-bold text-orange-600')} />
            </div>
          </div>
          <label className="flex items-center gap-2 text-sm text-slate-700 dark:text-stone-300">
            <input type="checkbox" checked={isPublic} onChange={(e) => setIsPublic(e.target.checked)} className="size-4 accent-orange-600" />
            {t('is_public')}
          </label>
        </section>

        <div className="grid grid-cols-1 items-start gap-5 lg:grid-cols-12">
          {/* Lộ trình theo ngày */}
          <div className="space-y-4 lg:col-span-7">
            <div role="tablist" aria-label={t('days')} className="-mx-4 flex gap-2 overflow-x-auto px-4 pb-1 sm:mx-0 sm:px-0">
              {Array.from({ length: totalDays }, (_, i) => i + 1).map((day) => {
                const count = activeItems.filter((it) => it.day_number === day).length;
                const on = activeDay === day;
                return (
                  <button
                    key={day}
                    type="button"
                    role="tab"
                    aria-selected={on}
                    onClick={() => setActiveDay(day)}
                    className={cn(
                      'flex shrink-0 items-center gap-2 rounded-xl border px-4 py-2.5 text-sm font-bold transition-all',
                      on ? 'border-orange-600 bg-orange-600 text-white shadow-md shadow-orange-600/20' : 'border-slate-200 bg-white text-slate-700 hover:border-orange-500/50 dark:border-stone-700 dark:bg-stone-900 dark:text-stone-200',
                    )}
                  >
                    <Calendar className="size-4" aria-hidden="true" />
                    {t('day_n', { day })}
                    <span className={cn('flex size-5 items-center justify-center rounded-full text-xs', on ? 'bg-white text-orange-600' : 'bg-slate-100 text-slate-500 dark:bg-stone-800')}>{count}</span>
                  </button>
                );
              })}
            </div>

            {hiddenCount > 0 && (
              <p className="flex items-center gap-2 rounded-xl border border-amber-200 bg-amber-50 p-3 text-xs text-amber-800">
                <AlertTriangle className="size-4 shrink-0" aria-hidden="true" />
                {t('hidden_items', { count: hiddenCount })}
              </p>
            )}

            <section className={cn(cardClass, 'space-y-4')}>
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3 dark:border-stone-800">
                <h2 className="flex items-center gap-2 font-bold text-slate-900 dark:text-white">
                  <Compass className="size-4 text-orange-600" aria-hidden="true" />
                  {t('day_route', { day: activeDay, count: dayItems.length })}
                </h2>
                <button type="button" onClick={() => setPickerOpen(true)} className="flex items-center gap-1 rounded-xl bg-orange-600 px-3 py-2 text-xs font-bold text-white hover:bg-orange-700">
                  <Plus className="size-4" aria-hidden="true" /> {t('add_stop')}
                </button>
              </div>

              {dayItems.length === 0 ? (
                <div className="space-y-3 py-10 text-center">
                  <div className="mx-auto flex size-14 items-center justify-center rounded-full bg-orange-50 text-orange-600">
                    <MapPin className="size-7" aria-hidden="true" />
                  </div>
                  <h3 className="font-bold text-slate-700 dark:text-stone-200">{t('empty_day', { day: activeDay })}</h3>
                  <p className="mx-auto max-w-sm text-sm text-slate-500">{t('empty_day_desc')}</p>
                  <div className="flex justify-center gap-2">
                    <button type="button" onClick={() => setPickerOpen(true)} className="rounded-xl bg-orange-600 px-4 py-2 text-sm font-bold text-white hover:bg-orange-700">
                      {t('add_stop')}
                    </button>
                    <Link href="/itinerary" className="rounded-xl border border-slate-200 px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50 dark:border-stone-700 dark:text-stone-300">
                      {t('browse_samples')}
                    </Link>
                  </div>
                </div>
              ) : (
                <ol className="space-y-3">
                  {dayItems.map((item, index) => (
                    <li key={item.id} className="space-y-3 rounded-xl border border-slate-200/80 bg-slate-50/80 p-4 transition-colors hover:border-orange-300 dark:border-stone-800 dark:bg-stone-950">
                      <div className="flex items-start justify-between gap-3">
                        <div className="flex min-w-0 items-center gap-2.5">
                          <span className="flex size-7 shrink-0 items-center justify-center rounded-full bg-orange-600 text-xs font-bold text-white">{index + 1}</span>
                          {item.image && (
                            <div className="relative size-9 shrink-0 overflow-hidden rounded-lg">
                              <Image src={item.image} alt="" fill sizes="36px" className="object-cover" />
                            </div>
                          )}
                          <input
                            aria-label={t('stop_name')}
                            value={item.custom_title}
                            onChange={(e) => updateItem(item.id, 'custom_title', e.target.value)}
                            className="min-w-0 flex-1 truncate bg-transparent text-base font-bold text-slate-900 focus:outline-none dark:text-white"
                          />
                        </div>
                        <div className="flex shrink-0 items-center gap-0.5">
                          <button type="button" disabled={index === 0} onClick={() => move(index, -1)} aria-label={t('move_up')} className="rounded-lg p-1.5 text-slate-500 hover:bg-white disabled:pointer-events-none disabled:opacity-30 dark:hover:bg-stone-800">
                            <ChevronUp className="size-4" aria-hidden="true" />
                          </button>
                          <button type="button" disabled={index === dayItems.length - 1} onClick={() => move(index, 1)} aria-label={t('move_down')} className="rounded-lg p-1.5 text-slate-500 hover:bg-white disabled:pointer-events-none disabled:opacity-30 dark:hover:bg-stone-800">
                            <ChevronDown className="size-4" aria-hidden="true" />
                          </button>
                          <button type="button" onClick={() => setItems((prev) => prev.filter((it) => it.id !== item.id))} aria-label={t('remove')} className="rounded-lg p-1.5 text-rose-500 hover:bg-rose-50">
                            <Trash2 className="size-4" aria-hidden="true" />
                          </button>
                        </div>
                      </div>

                      <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                        <label className="flex items-center gap-1.5">
                          <Clock className="size-4 shrink-0 text-slate-400" aria-hidden="true" />
                          <span className="sr-only">{t('start')}</span>
                          <input type="time" value={item.start_time} onChange={(e) => updateItem(item.id, 'start_time', e.target.value)} className={cn(inputClass, 'h-9 px-2 text-xs')} />
                        </label>
                        <label className="flex items-center gap-1.5">
                          <span className="text-slate-400" aria-hidden="true">–</span>
                          <span className="sr-only">{t('end')}</span>
                          <input type="time" value={item.end_time} onChange={(e) => updateItem(item.id, 'end_time', e.target.value)} className={cn(inputClass, 'h-9 px-2 text-xs')} />
                        </label>
                        <label className="flex items-center gap-1.5">
                          <Wallet className="size-4 shrink-0 text-emerald-600" aria-hidden="true" />
                          <span className="sr-only">{t('cost_per_person')}</span>
                          <input type="number" min={0} step={10000} title={t('cost_per_person')} value={item.estimated_cost} onChange={(e) => updateItem(item.id, 'estimated_cost', Math.max(0, Number(e.target.value) || 0))} className={cn(inputClass, 'h-9 px-2 text-xs font-semibold')} />
                        </label>
                        {totalDays > 1 && (
                          <label className="flex items-center gap-1.5">
                            <Calendar className="size-4 shrink-0 text-slate-400" aria-hidden="true" />
                            <span className="sr-only">{t('move_to_day')}</span>
                            <select value={item.day_number} onChange={(e) => moveToDay(item.id, Number(e.target.value))} className={cn(inputClass, 'h-9 px-2 text-xs')}>
                              {Array.from({ length: totalDays }, (_, i) => i + 1).map((d) => (
                                <option key={d} value={d}>
                                  {t('day_n', { day: d })}
                                </option>
                              ))}
                            </select>
                          </label>
                        )}
                      </div>

                      <input
                        aria-label={t('notes')}
                        value={item.notes}
                        onChange={(e) => updateItem(item.id, 'notes', e.target.value)}
                        placeholder={t('notes_placeholder')}
                        className={cn(inputClass, 'h-9 text-xs text-slate-600')}
                      />
                    </li>
                  ))}
                </ol>
              )}
            </section>
          </div>

          {/* Chi phí & bản đồ */}
          <div className="space-y-5 lg:sticky lg:top-24 lg:col-span-5">
            <section className={cn(cardClass, 'space-y-4')}>
              <div className="flex items-center justify-between border-b border-slate-100 pb-3 dark:border-stone-800">
                <h2 className="flex items-center gap-2 font-bold text-slate-900 dark:text-white">
                  <Wallet className="size-5 text-emerald-600" aria-hidden="true" /> {t('cost_title')}
                </h2>
                <span className="rounded-full bg-slate-100 px-2.5 py-1 text-xs font-bold text-slate-700 dark:bg-stone-800 dark:text-stone-300">{t('people', { adults, children })}</span>
              </div>
              <dl className="space-y-2 text-sm">
                <div className="flex justify-between text-slate-500">
                  <dt>{t('per_person')}</dt>
                  <dd className="font-semibold text-slate-700 dark:text-stone-300">{vnd(cost.perPerson)}</dd>
                </div>
                <div className="flex items-baseline justify-between">
                  <dt className="text-slate-600 dark:text-stone-300">{t('total')}</dt>
                  <dd className="text-xl font-bold text-orange-600">{vnd(cost.total)}</dd>
                </div>
                <div className="flex justify-between text-xs text-slate-500">
                  <dt>{t('your_budget')}</dt>
                  <dd className="font-bold text-slate-800 dark:text-stone-200">{vnd(budget)}</dd>
                </div>
              </dl>
              <div className="space-y-1">
                <div className="h-2.5 w-full overflow-hidden rounded-full bg-slate-100 dark:bg-stone-800" role="progressbar" aria-valuenow={Math.round(cost.percent)} aria-valuemin={0} aria-valuemax={100} aria-label={t('budget_used')}>
                  <div className={cn('h-full transition-all duration-500', cost.over ? 'bg-rose-500' : 'bg-linear-to-r from-emerald-500 to-teal-500')} style={{ width: `${cost.percent}%` }} />
                </div>
                <div className="flex items-center justify-between text-xs font-bold">
                  {cost.over ? (
                    <span className="flex items-center gap-1 text-rose-600">
                      <AlertTriangle className="size-3" aria-hidden="true" /> {t('over_budget', { amount: vnd(-cost.diff) })}
                    </span>
                  ) : (
                    <span className="flex items-center gap-1 text-emerald-600">
                      <CheckCircle2 className="size-3" aria-hidden="true" /> {t('under_budget', { amount: vnd(cost.diff) })}
                    </span>
                  )}
                  <span className="text-slate-400">{Math.round(cost.percent)}%</span>
                </div>
              </div>
              <p className="text-[11px] text-slate-400">{t('cost_note')}</p>
            </section>

            <section className={cn(cardClass, 'space-y-3 p-5')}>
              <h2 className="flex items-center gap-2 text-sm font-bold text-slate-900 dark:text-white">
                <MapPin className="size-4 text-orange-600" aria-hidden="true" /> {t('map_title', { day: activeDay, count: markers.length })}
              </h2>
              <div className="h-64 overflow-hidden rounded-xl border border-slate-200 dark:border-stone-800">
                <MapView markers={markers} className="h-full w-full" fitToMarkers={markers.length > 0} />
              </div>
              {dayItems.length > markers.length && <p className="text-center text-[11px] text-slate-400">{t('map_missing', { count: dayItems.length - markers.length })}</p>}
            </section>
          </div>
        </div>
      </div>

      {/* Nút lưu cố định trên điện thoại */}
      <div className="fixed inset-x-0 bottom-0 z-40 border-t border-slate-200 bg-white/95 p-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] backdrop-blur lg:hidden dark:border-stone-800 dark:bg-stone-900/95">
        <div className="mx-auto flex max-w-[1200px] items-center gap-3">
          <div className="min-w-0 flex-1">
            <span className="block text-[11px] text-slate-500">{t('total')}</span>
            <span className={cn('font-bold', cost.over ? 'text-rose-600' : 'text-orange-600')}>{vnd(cost.total)}</span>
          </div>
          <button type="button" onClick={save} disabled={isSaving} className="flex h-11 items-center gap-2 rounded-xl bg-orange-600 px-5 font-bold text-white disabled:opacity-60">
            {isSaving ? <Loader2 className="size-4 animate-spin" aria-hidden="true" /> : <Save className="size-4" aria-hidden="true" />}
            {t('save')}
          </button>
        </div>
      </div>

      {/* Bộ chọn điểm tham quan */}
      {pickerOpen && (
        <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/50 sm:items-center sm:p-4" onMouseDown={(e) => e.target === e.currentTarget && setPickerOpen(false)}>
          <div role="dialog" aria-modal="true" aria-labelledby="picker-title" className="flex max-h-[88vh] w-full max-w-lg flex-col space-y-4 rounded-t-2xl bg-white p-5 shadow-2xl sm:rounded-2xl dark:bg-stone-900">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3 dark:border-stone-800">
              <h2 id="picker-title" className="text-lg font-bold text-slate-900 dark:text-white">
                {t('picker_title', { day: activeDay })}
              </h2>
              <button type="button" onClick={() => setPickerOpen(false)} aria-label={t('close')} className="rounded-lg p-1 text-slate-400 hover:text-slate-600">
                <X className="size-5" aria-hidden="true" />
              </button>
            </div>

            <div className="relative">
              <Search className="absolute left-3 top-1/2 size-4 -translate-y-1/2 text-slate-400" aria-hidden="true" />
              <input autoFocus type="search" value={pickerQuery} onChange={(e) => setPickerQuery(e.target.value)} placeholder={t('picker_search')} aria-label={t('picker_search')} className={cn(inputClass, 'h-11 pl-9')} />
            </div>

            <ul className="-mx-1 min-h-0 flex-1 space-y-1 overflow-y-auto px-1">
              {filteredOptions.length === 0 && <li className="py-6 text-center text-sm text-slate-500">{t('picker_empty')}</li>}
              {filteredOptions.map((a) => {
                const added = activeItems.some((it) => it.attraction_id === a.id && it.day_number === activeDay);
                return (
                  <li key={a.id}>
                    <button
                      type="button"
                      onClick={() =>
                        addItem({ attraction_id: a.id, custom_title: a.name, estimated_cost: a.price, lat: a.lat, lng: a.lng, image: a.image })
                      }
                      className="group flex w-full items-center gap-3 rounded-xl p-2 text-left transition-colors hover:bg-orange-50/70 dark:hover:bg-stone-800"
                    >
                      <div className="relative size-11 shrink-0 overflow-hidden rounded-lg bg-orange-100">
                        {a.image && <Image src={a.image} alt="" fill sizes="44px" className="object-cover" />}
                      </div>
                      <div className="min-w-0 flex-1">
                        <span className="block truncate text-sm font-bold text-slate-900 group-hover:text-orange-600 dark:text-white">{a.name}</span>
                        <span className="text-xs text-slate-500">
                          {a.district && `${a.district} · `}
                          <span className="font-semibold text-orange-600">{a.price > 0 ? vnd(a.price) : t('free')}</span>
                        </span>
                      </div>
                      <span className={cn('shrink-0 text-xs font-bold', added ? 'text-emerald-600' : 'text-orange-600')}>{added ? t('added') : t('choose')}</span>
                    </button>
                  </li>
                );
              })}
            </ul>

            <form
              onSubmit={(e) => {
                e.preventDefault();
                if (customName.trim()) addItem({ custom_title: customName.trim() });
              }}
              className="space-y-2 border-t border-slate-100 pt-3 dark:border-stone-800"
            >
              <label htmlFor="custom-stop" className="text-xs font-bold text-slate-600 dark:text-stone-300">
                {t('custom_label')}
              </label>
              <div className="flex gap-2">
                <input id="custom-stop" value={customName} onChange={(e) => setCustomName(e.target.value)} placeholder={t('custom_placeholder')} className={inputClass} />
                <button type="submit" disabled={!customName.trim()} className="shrink-0 rounded-xl bg-slate-800 px-4 text-sm font-bold text-white hover:bg-slate-900 disabled:opacity-50">
                  {t('add')}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
