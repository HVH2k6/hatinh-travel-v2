'use client';

import { useTransition } from 'react';
import { useSearchParams } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { useRouter } from '@/i18n/navigation';
import { cn } from '@/lib/utils';

interface Option {
  value: string;
  label: string;
}

interface FilterProps {
  types: Option[];
  categories: Option[];
  wards: Option[];
}

const BASE_PATH = '/tourist-attractions';

// Đổi một tham số trên URL, luôn quay về trang 1
function useQueryUpdater() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const [isPending, startTransition] = useTransition();

  const update = (changes: Record<string, string | null>) => {
    const params = new URLSearchParams(searchParams.toString());
    for (const [key, value] of Object.entries(changes)) {
      if (value) params.set(key, value);
      else params.delete(key);
    }
    params.delete('page');
    const qs = params.toString();
    startTransition(() => router.push(qs ? `${BASE_PATH}?${qs}` : BASE_PATH, { scroll: false }));
  };

  return { searchParams, update, isPending };
}

const selectClass =
  'h-10 w-full rounded-md border border-slate-200 bg-white px-3 text-sm text-slate-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-orange-700/30';

export function AttractionFilters({ types, categories, wards }: FilterProps) {
  const t = useTranslations('attractions_list');
  const { searchParams, update, isPending } = useQueryUpdater();
  const hasFilters = ['q', 'type', 'category', 'ward', 'price'].some((key) => searchParams.get(key));

  const select = (key: string, label: string, options: Option[]) =>
    options.length > 0 && (
      <div className="flex flex-col gap-1.5">
        <label htmlFor={`f-${key}`} className="text-sm font-medium text-slate-900">{label}</label>
        <select
          id={`f-${key}`}
          value={searchParams.get(key) ?? ''}
          onChange={(e) => update({ [key]: e.target.value || null })}
          className={selectClass}
        >
          <option value="">{t('all')}</option>
          {options.map((o) => (
            <option key={o.value} value={o.value}>{o.label}</option>
          ))}
        </select>
      </div>
    );

  const price = searchParams.get('price') ?? '';
  const priceOptions = [
    { value: '', label: t('all') },
    { value: 'free', label: t('price_free') },
    { value: 'paid', label: t('price_paid') },
  ];

  return (
    <aside
      aria-label={t('filters')}
      aria-busy={isPending}
      className={cn('flex flex-col gap-5 rounded-xl border border-slate-200 bg-white p-5', isPending && 'opacity-70')}
    >
      <div className="flex items-center justify-between">
        <h2 className="text-base font-semibold text-slate-900">{t('filters')}</h2>
        {hasFilters && (
          <button
            type="button"
            onClick={() => update({ q: null, type: null, category: null, ward: null, price: null })}
            className="text-sm font-medium text-orange-700 hover:text-orange-800"
          >
            {t('clear')}
          </button>
        )}
      </div>
      {select('type', t('type'), types)}
      {select('category', t('category'), categories)}
      {select('ward', t('area'), wards)}
      <fieldset className="flex flex-col gap-2">
        <legend className="mb-1.5 text-sm font-medium text-slate-900">{t('price')}</legend>
        {priceOptions.map((o) => (
          <label key={o.value || 'all'} className="flex cursor-pointer items-center gap-2 text-sm text-slate-700">
            <input
              type="radio"
              name="price"
              value={o.value}
              checked={price === o.value}
              onChange={() => update({ price: o.value || null })}
              className="size-4 accent-orange-700"
            />
            {o.label}
          </label>
        ))}
      </fieldset>
    </aside>
  );
}

export function AttractionSortSelect() {
  const t = useTranslations('attractions_list');
  const { searchParams, update } = useQueryUpdater();
  const sorts = [
    { value: 'featured', label: t('sort_featured') },
    { value: 'views', label: t('sort_views') },
    { value: 'newest', label: t('sort_newest') },
    { value: 'price', label: t('sort_price') },
  ];

  return (
    <div className="flex items-center gap-2">
      <label htmlFor="f-sort" className="text-sm text-slate-600">{t('sort')}</label>
      <select
        id="f-sort"
        value={searchParams.get('sort') ?? 'featured'}
        onChange={(e) => update({ sort: e.target.value === 'featured' ? null : e.target.value })}
        className={cn(selectClass, 'w-auto')}
      >
        {sorts.map((s) => (
          <option key={s.value} value={s.value}>{s.label}</option>
        ))}
      </select>
    </div>
  );
}
