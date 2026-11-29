'use client';

import React, { useMemo, useState } from 'react';
import { Car, Check, Compass, Cross, Hotel, List, Map, Navigation, Utensils, type LucideIcon } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { MapView } from '@/components/map/map-view';
import { cn } from '@/lib/utils';
import type { ServiceItem } from '@/lib/data/services';
import { AMENITIES, DISTRICTS } from '@/lib/service-constants';
import { BookingRequestModal } from './BookingRequestModal';
import { ServiceCard, useVnd } from './ServiceCard';

export type { ServiceItem };

interface ServicesFilterViewProps {
  initialServices: ServiceItem[];
  initialKind?: string;
}

const KIND_TABS: { id: string; icon: LucideIcon }[] = [
  { id: 'all', icon: Compass },
  { id: 'stay', icon: Hotel },
  { id: 'food', icon: Utensils },
  { id: 'transport', icon: Car },
  { id: 'tour', icon: Compass },
  { id: 'essential', icon: Cross },
];


// Khoảng giá (VND) — so khớp nếu khoảng giá của cơ sở giao với khoảng đã chọn
const PRICE_RANGES: Record<string, [number, number]> = {
  under_500: [0, 500_000],
  '500_1500': [500_000, 1_500_000],
  over_1500: [1_500_000, Infinity],
};

const selectClass =
  'h-9 rounded-xl border border-slate-200 bg-slate-50 px-3 text-xs font-medium text-slate-800 focus:border-orange-500 focus:outline-none dark:border-stone-700 dark:bg-stone-800 dark:text-stone-200';

function distance(lat1: number, lng1: number, lat2: number, lng2: number) {
  const R = 6371;
  const dLat = ((lat2 - lat1) * Math.PI) / 180;
  const dLng = ((lng2 - lng1) * Math.PI) / 180;
  const a =
    Math.sin(dLat / 2) ** 2 + Math.cos((lat1 * Math.PI) / 180) * Math.cos((lat2 * Math.PI) / 180) * Math.sin(dLng / 2) ** 2;
  return Math.round(R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a)) * 10) / 10;
}

export function ServicesFilterView({ initialServices, initialKind = 'all' }: ServicesFilterViewProps) {
  const t = useTranslations('services');
  const vnd = useVnd();

  const [kind, setKind] = useState(initialKind);
  const [district, setDistrict] = useState('');
  const [priceRange, setPriceRange] = useState('');
  const [amenities, setAmenities] = useState<string[]>([]);
  const [viewMode, setViewMode] = useState<'grid' | 'map'>('grid');
  const [userLocation, setUserLocation] = useState<[number, number] | null>(null);
  const [isLocating, setIsLocating] = useState(false);
  const [geoError, setGeoError] = useState('');
  const [bookingProvider, setBookingProvider] = useState<ServiceItem | null>(null);

  const handleNearMe = () => {
    setGeoError('');
    if (userLocation) {
      setUserLocation(null);
      return;
    }
    if (!navigator.geolocation) {
      setGeoError(t('geo_unsupported'));
      return;
    }
    setIsLocating(true);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setUserLocation([pos.coords.latitude, pos.coords.longitude]);
        setIsLocating(false);
      },
      () => {
        setGeoError(t('geo_failed'));
        setIsLocating(false);
      },
      { timeout: 10000 },
    );
  };

  const toggleAmenity = (id: string) =>
    setAmenities((prev) => (prev.includes(id) ? prev.filter((a) => a !== id) : [...prev, id]));

  const kindCounts = useMemo(() => {
    const counts: Record<string, number> = { all: initialServices.length };
    for (const s of initialServices) counts[s.kind] = (counts[s.kind] ?? 0) + 1;
    return counts;
  }, [initialServices]);

  const filtered = useMemo(() => {
    let result = initialServices.map((item) => ({
      ...item,
      distance_km:
        userLocation && item.lat !== null && item.lng !== null
          ? distance(userLocation[0], userLocation[1], item.lat, item.lng)
          : null,
    }));

    if (kind !== 'all') result = result.filter((s) => s.kind === kind);
    if (district) result = result.filter((s) => s.district?.includes(district));
    if (priceRange) {
      const [lo, hi] = PRICE_RANGES[priceRange];
      result = result.filter((s) => {
        if (!s.price_min && !s.price_max) return false; // "Liên hệ" — không xác định được giá
        const min = s.price_min || s.price_max;
        const max = s.price_max || s.price_min;
        return min < hi && max >= lo;
      });
    }
    if (amenities.length) {
      result = result.filter((s) =>
        amenities.every((a) => s.amenities.some((x) => x.toLowerCase().includes(a))),
      );
    }
    if (userLocation) result.sort((a, b) => (a.distance_km ?? 9999) - (b.distance_km ?? 9999));
    return result;
  }, [initialServices, kind, district, priceRange, amenities, userLocation]);

  const mapMarkers = useMemo(
    () =>
      filtered
        .filter((s) => s.lat !== null && s.lng !== null)
        .map((s) => ({
          id: s.id,
          lat: s.lat!,
          lng: s.lng!,
          title: s.name,
          subtitle: s.price_min ? `${s.address} • ${vnd(s.price_min)}` : s.address,
          href: `/services/${s.slug || s.id}`,
          group: s.kind,
        })),
    // vnd ổn định theo locale
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [filtered],
  );

  const hasFilters = kind !== 'all' || district || priceRange || amenities.length > 0 || userLocation;
  const resetFilters = () => {
    setKind('all');
    setDistrict('');
    setPriceRange('');
    setAmenities([]);
    setUserLocation(null);
  };

  return (
    <div className="space-y-5">
      {/* Tabs loại hình dịch vụ */}
      <div role="tablist" aria-label={t('kind_label')} className="-mx-4 flex gap-2 overflow-x-auto px-4 pb-1 sm:mx-0 sm:px-0">
        {KIND_TABS.map(({ id, icon: Icon }) => {
          const selected = kind === id;
          return (
            <button
              key={id}
              type="button"
              role="tab"
              aria-selected={selected}
              onClick={() => setKind(id)}
              className={cn(
                'flex shrink-0 items-center gap-2 rounded-full px-4 py-2 text-xs font-semibold transition-all',
                selected
                  ? 'bg-orange-600 text-white shadow-md shadow-orange-600/25'
                  : 'border border-slate-200 bg-white text-slate-700 hover:bg-slate-100 dark:border-stone-800 dark:bg-stone-900 dark:text-stone-300',
              )}
            >
              <Icon className="size-4" aria-hidden="true" />
              {t(`kind_${id}`)}
              <span className={cn('text-[10px]', selected ? 'text-orange-100' : 'text-slate-400')}>{kindCounts[id] ?? 0}</span>
            </button>
          );
        })}
      </div>

      {/* Bộ lọc */}
      <div className="space-y-3 rounded-2xl border border-slate-200 bg-white p-3.5 shadow-xs dark:border-stone-800 dark:bg-stone-900">
        <div className="flex flex-wrap items-center gap-2">
          <select aria-label={t('filter_area')} value={district} onChange={(e) => setDistrict(e.target.value)} className={selectClass}>
            <option value="">{t('area_all')}</option>
            {DISTRICTS.map((d) => (
              <option key={d} value={d}>
                {d}
              </option>
            ))}
          </select>

          <select aria-label={t('filter_price')} value={priceRange} onChange={(e) => setPriceRange(e.target.value)} className={selectClass}>
            <option value="">{t('price_any')}</option>
            {Object.keys(PRICE_RANGES).map((key) => (
              <option key={key} value={key}>
                {t(`price_${key}`)}
              </option>
            ))}
          </select>

          <button
            type="button"
            onClick={handleNearMe}
            disabled={isLocating}
            aria-pressed={!!userLocation}
            className={cn(
              'flex h-9 items-center gap-1.5 rounded-xl px-3 text-xs font-semibold transition-all disabled:opacity-60',
              userLocation
                ? 'bg-emerald-600 text-white'
                : 'border border-orange-200 bg-orange-50 text-orange-700 hover:bg-orange-100 dark:border-stone-700 dark:bg-stone-800 dark:text-amber-400',
            )}
          >
            <Navigation className={cn('size-3.5', isLocating && 'animate-spin')} aria-hidden="true" />
            {isLocating ? t('locating') : userLocation ? t('near_me_on') : t('near_me')}
          </button>

          <div className="ml-auto flex items-center rounded-xl bg-slate-100 p-1 dark:bg-stone-800">
            {(['grid', 'map'] as const).map((mode) => {
              const Icon = mode === 'grid' ? List : Map;
              return (
                <button
                  key={mode}
                  type="button"
                  aria-pressed={viewMode === mode}
                  onClick={() => setViewMode(mode)}
                  className={cn(
                    'flex items-center gap-1 rounded-lg px-3 py-1.5 text-xs font-semibold transition-all',
                    viewMode === mode
                      ? 'bg-white text-slate-900 shadow-xs dark:bg-stone-700 dark:text-white'
                      : 'text-slate-600 hover:text-slate-900 dark:text-stone-400',
                  )}
                >
                  <Icon className="size-3.5" aria-hidden="true" />
                  {t(mode === 'grid' ? 'view_list' : 'view_map')}
                </button>
              );
            })}
          </div>
        </div>

        {/* Tiện ích: cuộn ngang trên điện thoại thay vì ẩn */}
        <div className="-mx-1 flex gap-1.5 overflow-x-auto px-1">
          {AMENITIES.map((id) => {
            const active = amenities.includes(id);
            return (
              <button
                key={id}
                type="button"
                aria-pressed={active}
                onClick={() => toggleAmenity(id)}
                className={cn(
                  'flex shrink-0 items-center gap-1 rounded-lg px-2.5 py-1.5 text-xs font-medium transition-colors',
                  active
                    ? 'border border-orange-200 bg-orange-50 font-semibold text-orange-700 dark:border-stone-700 dark:bg-stone-800 dark:text-amber-400'
                    : 'border border-transparent bg-slate-50 text-slate-600 hover:bg-slate-100 dark:bg-stone-800/60 dark:text-stone-400',
                )}
              >
                {active && <Check className="size-3 text-orange-600" aria-hidden="true" />}
                {t(`amenity_${id}`)}
              </button>
            );
          })}
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-2.5 text-xs dark:border-stone-800">
          <span className="text-slate-500" aria-live="polite">
            {t.rich('found', { count: filtered.length, b: (c) => <b className="font-bold text-orange-600">{c}</b> })}
          </span>
          {geoError && <span className="text-red-600">{geoError}</span>}
          {hasFilters && (
            <button type="button" onClick={resetFilters} className="font-medium text-orange-600 underline hover:text-orange-700">
              {t('reset_filters')}
            </button>
          )}
        </div>
      </div>

      {/* Nội dung */}
      {viewMode === 'map' ? (
        <div className="relative h-[70vh] min-h-[420px] w-full overflow-hidden rounded-2xl border border-slate-200 shadow-sm dark:border-stone-800">
          <MapView markers={mapMarkers} userLocation={userLocation} fitToMarkers={mapMarkers.length > 0} className="h-full w-full" />
        </div>
      ) : filtered.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-slate-300 bg-white py-16 text-center dark:border-stone-800 dark:bg-stone-900/50">
          <Compass className="mx-auto mb-3 size-12 text-slate-400 opacity-60" aria-hidden="true" />
          <h2 className="text-base font-bold text-slate-800 dark:text-stone-200">{t('empty_title')}</h2>
          <p className="mt-1 text-xs text-slate-500">{t('empty_desc')}</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {filtered.map((service) => (
            <ServiceCard key={service.id} service={service} onBook={setBookingProvider} />
          ))}
        </div>
      )}

      {bookingProvider && (
        <BookingRequestModal
          isOpen
          onClose={() => setBookingProvider(null)}
          provider={{
            id: bookingProvider.id,
            name: bookingProvider.name,
            kind: bookingProvider.kind,
            phone: bookingProvider.phone,
            address: bookingProvider.address,
            room_types: bookingProvider.room_types,
            price_min: bookingProvider.price_min,
            price_max: bookingProvider.price_max,
          }}
        />
      )}
    </div>
  );
}
