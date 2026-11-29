'use client';

import { useMemo, useState } from 'react';
import Image from 'next/image';
import { useFormatter, useTranslations } from 'next-intl';
import { ArrowLeft, Check, Clock, Compass, Edit, MapPin, Printer, Share2, Sparkles, Users, Wallet } from 'lucide-react';
import { Link, useRouter } from '@/i18n/navigation';
import { MapView } from '@/components/map/map-view';
import { cn } from '@/lib/utils';
import type { SharedItinerary } from '@/lib/data/itineraries';

const cardClass = 'rounded-2xl border border-slate-200/90 bg-white p-5 shadow-xs sm:p-6 dark:border-stone-800 dark:bg-stone-900 print:border-none print:p-0 print:shadow-none';
const btnOutline =
  'flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 shadow-2xs transition-colors hover:text-orange-600 dark:border-stone-700 dark:bg-stone-900 dark:text-stone-200';

export default function ItineraryShareClient({ itinerary }: { itinerary: SharedItinerary }) {
  const t = useTranslations('planner');
  const format = useFormatter();
  const router = useRouter();
  const [copied, setCopied] = useState(false);
  const [dayFilter, setDayFilter] = useState<number | 'all'>('all');

  const vnd = (n: number) => format.number(n, { style: 'currency', currency: 'VND', maximumFractionDigits: 0 });

  const days = useMemo(
    () =>
      Array.from({ length: Math.max(1, itinerary.total_days) }, (_, i) => ({
        day: i + 1,
        items: itinerary.items.filter((it) => it.day_number === i + 1).sort((a, b) => a.order_index - b.order_index),
      })),
    [itinerary],
  );

  const markers = useMemo(
    () =>
      days
        .filter((d) => dayFilter === 'all' || d.day === dayFilter)
        .flatMap((d) =>
          d.items
            .filter((it) => it.lat !== null && it.lng !== null)
            .map((it, idx) => ({
              id: it.id,
              lat: it.lat!,
              lng: it.lng!,
              title: `${idx + 1}. ${it.title}`,
              subtitle: `${t('day_n', { day: d.day })}${it.start_time ? ` · ${it.start_time}–${it.end_time ?? ''}` : ''}`,
              group: t('day_n', { day: d.day }),
            })),
        ),
    [days, dayFilter, t],
  );

  const share = async () => {
    const url = window.location.href;
    if (navigator.share) {
      try {
        await navigator.share({ title: itinerary.title, url });
        return;
      } catch {
        // huỷ chia sẻ → sao chép link
      }
    }
    await navigator.clipboard.writeText(url);
    setCopied(true);
    setTimeout(() => setCopied(false), 2500);
  };

  const cloneToEdit = () => {
    try {
      sessionStorage.setItem(
        'hatinh_draft_itinerary',
        JSON.stringify({
          title: t('clone_title', { title: itinerary.title }),
          description: itinerary.description,
          total_days: itinerary.total_days,
          adults_count: itinerary.adults_count,
          children_count: itinerary.children_count,
          estimated_budget: itinerary.estimated_budget,
          places: itinerary.items.map((it) => ({
            day_number: it.day_number,
            order_index: it.order_index,
            attraction_id: it.attraction_id,
            custom_title: it.title,
            notes: it.notes,
            start_time: it.start_time,
            end_time: it.end_time,
            estimated_cost: it.estimated_cost,
            lat: it.lat,
            lng: it.lng,
          })),
        }),
      );
    } catch {
      // sessionStorage bị chặn → vẫn mở trang lập lịch trống
    }
    router.push('/itinerary/create');
  };

  const stats = [
    { icon: Users, cls: 'text-orange-600', label: t('stat_group'), value: t('people', { adults: itinerary.adults_count, children: itinerary.children_count }) },
    { icon: MapPin, cls: 'text-purple-600', label: t('stat_stops'), value: t('stops_count', { count: itinerary.items.length }) },
    { icon: Wallet, cls: 'text-emerald-600', label: t('stat_budget'), value: itinerary.estimated_budget > 0 ? vnd(itinerary.estimated_budget) : '—' },
    { icon: Sparkles, cls: 'text-amber-500', label: t('stat_cost'), value: itinerary.actual_cost > 0 ? vnd(itinerary.actual_cost) : '—' },
  ];

  return (
    <div className="min-h-screen bg-slate-50 py-6 dark:bg-stone-950 print:bg-white print:py-0">
      <div className="mx-auto max-w-[1200px] space-y-6 px-4 sm:px-6 print:max-w-none print:px-0">
        <div className="flex flex-wrap items-center justify-between gap-3 print:hidden">
          <Link href="/itinerary" className="inline-flex items-center gap-2 text-sm font-semibold text-slate-600 hover:text-orange-600 dark:text-stone-300">
            <ArrowLeft className="size-4" aria-hidden="true" /> {t('back_to_list')}
          </Link>
          <div className="flex flex-wrap items-center gap-2">
            <button type="button" onClick={share} className={btnOutline}>
              {copied ? <Check className="size-3.5 text-emerald-600" aria-hidden="true" /> : <Share2 className="size-3.5" aria-hidden="true" />}
              {copied ? t('link_copied') : t('share')}
            </button>
            <button type="button" onClick={() => window.print()} className={btnOutline}>
              <Printer className="size-3.5" aria-hidden="true" /> {t('print')}
            </button>
            <button type="button" onClick={cloneToEdit} className="flex items-center gap-1.5 rounded-xl bg-orange-600 px-3.5 py-2 text-xs font-bold text-white hover:bg-orange-700">
              <Edit className="size-3.5" aria-hidden="true" /> {t('customize')}
            </button>
          </div>
        </div>

        <header className={cn(cardClass, 'space-y-5')}>
          <div className="space-y-2.5">
            <div className="flex flex-wrap items-center gap-2 text-xs">
              <span className="rounded-full border border-orange-200 bg-orange-50 px-3 py-1 font-bold text-orange-700">
                {t('days_option', { days: itinerary.total_days, nights: itinerary.total_days - 1 })}
              </span>
              <span className="text-slate-400">
                {t('created_on', { date: format.dateTime(new Date(itinerary.created_at), { dateStyle: 'medium' }) })}
                {itinerary.author && ` · ${t('by_author', { name: itinerary.author })}`}
              </span>
            </div>
            <h1 className="text-2xl font-bold leading-tight text-slate-900 md:text-4xl dark:text-white">{itinerary.title}</h1>
            {itinerary.description && <p className="max-w-3xl text-sm leading-relaxed text-slate-600 md:text-base dark:text-stone-300">{itinerary.description}</p>}
          </div>
          <dl className="grid grid-cols-2 gap-3 border-t border-slate-100 pt-5 sm:grid-cols-4 dark:border-stone-800">
            {stats.map(({ icon: Icon, cls, label, value }) => (
              <div key={label} className="rounded-xl bg-slate-50 p-3.5 dark:bg-stone-950">
                <dt className="mb-1 flex items-center gap-1.5 text-xs text-slate-500">
                  <Icon className={cn('size-3.5', cls)} aria-hidden="true" /> {label}
                </dt>
                <dd className="text-base font-bold text-slate-900 dark:text-white">{value}</dd>
              </div>
            ))}
          </dl>
        </header>

        <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-12">
          <div className="space-y-6 lg:col-span-7">
            {days.map(({ day, items }) => (
              <section key={day} className={cn(cardClass, 'space-y-5 print:break-inside-avoid')}>
                <h2 className="flex items-center gap-2.5 border-b border-slate-100 pb-3 text-lg font-bold text-slate-900 dark:border-stone-800 dark:text-white">
                  <span className="flex size-8 items-center justify-center rounded-xl bg-orange-600 text-sm font-bold text-white">{day}</span>
                  {t('day_title', { day, count: items.length })}
                </h2>

                {items.length === 0 ? (
                  <p className="py-2 text-sm italic text-slate-400">{t('day_empty')}</p>
                ) : (
                  <ol className="relative space-y-5 pl-6 before:absolute before:bottom-3 before:left-2.5 before:top-3 before:w-0.5 before:bg-orange-200">
                    {items.map((item, idx) => (
                      <li key={item.id} className="group relative">
                        <span className="absolute -left-6 top-1.5 size-5 rounded-full border-4 border-orange-600 bg-white" aria-hidden="true" />
                        <div className="space-y-2 rounded-xl border border-slate-200/70 bg-slate-50 p-4 transition-colors group-hover:border-orange-300 dark:border-stone-800 dark:bg-stone-950">
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            {item.start_time && (
                              <span className="flex items-center gap-1 text-xs font-bold text-orange-600">
                                <Clock className="size-3.5" aria-hidden="true" />
                                {item.start_time}
                                {item.end_time && ` – ${item.end_time}`}
                              </span>
                            )}
                            {item.estimated_cost > 0 && (
                              <span className="rounded-md border border-emerald-200 bg-emerald-50 px-2 py-0.5 text-xs font-bold text-emerald-700">
                                {t('cost_each', { amount: vnd(item.estimated_cost) })}
                              </span>
                            )}
                          </div>
                          <div className="flex items-start gap-3">
                            {item.image && (
                              <div className="relative size-14 shrink-0 overflow-hidden rounded-lg print:hidden">
                                <Image src={item.image} alt="" fill sizes="56px" className="object-cover" />
                              </div>
                            )}
                            <div className="min-w-0 flex-1">
                              <h3 className="text-base font-bold text-slate-900 dark:text-white">
                                {idx + 1}. {item.title}
                              </h3>
                              {item.slug && (
                                <Link href={`/tourist-attractions/${item.slug}`} className="text-xs font-semibold text-orange-600 hover:underline print:hidden">
                                  {t('view_place')}
                                </Link>
                              )}
                            </div>
                          </div>
                          {item.notes && <p className="rounded-lg border border-slate-100 bg-white/80 p-2.5 text-sm leading-relaxed text-slate-600 dark:border-stone-800 dark:bg-stone-900 dark:text-stone-300">{item.notes}</p>}
                        </div>
                      </li>
                    ))}
                  </ol>
                )}
              </section>
            ))}
          </div>

          <aside className="space-y-4 lg:sticky lg:top-24 lg:col-span-5 print:hidden">
            <section className={cn(cardClass, 'space-y-4')}>
              <h2 className="flex items-center gap-2 font-bold text-slate-900 dark:text-white">
                <Compass className="size-5 text-orange-600" aria-hidden="true" /> {t('route_map')}
              </h2>
              <div className="flex gap-1.5 overflow-x-auto pb-1 text-xs">
                {(['all', ...days.map((d) => d.day)] as const).map((d) => (
                  <button
                    key={d}
                    type="button"
                    aria-pressed={dayFilter === d}
                    onClick={() => setDayFilter(d)}
                    className={cn(
                      'shrink-0 rounded-xl px-3 py-1.5 font-bold transition-colors',
                      dayFilter === d ? 'bg-orange-600 text-white' : 'bg-slate-100 text-slate-600 hover:bg-slate-200 dark:bg-stone-800 dark:text-stone-300',
                    )}
                  >
                    {d === 'all' ? t('all_days') : t('day_n', { day: d })}
                  </button>
                ))}
              </div>
              <div className="h-80 overflow-hidden rounded-xl border border-slate-200 dark:border-stone-800">
                <MapView markers={markers} className="h-full w-full" fitToMarkers={markers.length > 0} />
              </div>
              <button type="button" onClick={cloneToEdit} className="flex w-full items-center justify-center gap-2 rounded-xl bg-orange-600 py-2.5 text-sm font-bold text-white hover:bg-orange-700">
                <Edit className="size-4" aria-hidden="true" /> {t('clone_cta')}
              </button>
            </section>
          </aside>
        </div>
      </div>
    </div>
  );
}
