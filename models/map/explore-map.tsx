'use client';

import * as React from 'react';
import Image from 'next/image';
import { ImageIcon, List, LocateFixed, Loader2, Map as MapIcon, Search, Star } from 'lucide-react';
import { useLocale, useTranslations } from 'next-intl';
import { Link } from '@/i18n/navigation';
import { MapView } from '@/components/map/map-view';
import { GROUP_COLORS } from '@/components/map/types';
import type { MapPlace } from '@/lib/data/map-places';
import { distanceKm, formatDistance } from '@/lib/geo';
import { cn } from '@/lib/utils';

interface ExploreMapProps {
  places: MapPlace[];
  initialFocus: string | null;
}

type GeoState = 'idle' | 'locating' | 'denied' | 'unavailable';

export function ExploreMap({ places, initialFocus }: ExploreMapProps) {
  const t = useTranslations('map');
  const locale = useLocale();

  const layers = React.useMemo(() => {
    const seen = new Map<string, { id: string; label: string; count: number }>();
    for (const p of places) {
      const entry = seen.get(p.layer) ?? { id: p.layer, label: p.layerLabel, count: 0 };
      entry.count += 1;
      seen.set(p.layer, entry);
    }
    return [...seen.values()];
  }, [places]);

  const [activeLayers, setActiveLayers] = React.useState<Set<string>>(() => new Set(layers.map((l) => l.id)));
  const [query, setQuery] = React.useState('');
  const [selectedId, setSelectedId] = React.useState<string | null>(initialFocus);
  const [userLocation, setUserLocation] = React.useState<[number, number] | null>(null);
  const [geo, setGeo] = React.useState<GeoState>('idle');
  const [mobileView, setMobileView] = React.useState<'list' | 'map'>(initialFocus ? 'map' : 'list');
  const itemRefs = React.useRef(new Map<string, HTMLLIElement>());

  const visible = React.useMemo(() => {
    const q = query.trim().toLocaleLowerCase(locale);
    const list = places
      .filter((p) => activeLayers.has(p.layer))
      .filter((p) => !q || p.name.toLocaleLowerCase(locale).includes(q) || p.ward?.toLocaleLowerCase(locale).includes(q))
      .map((p) => ({ ...p, distance: userLocation ? distanceKm(userLocation, [p.lat, p.lng]) : null }));
    if (userLocation) list.sort((a, b) => (a.distance ?? 0) - (b.distance ?? 0));
    return list;
  }, [places, activeLayers, query, userLocation, locale]);

  // Màu ghim theo lớp, khớp với chấm màu ở bộ lọc
  const layerColor = (layer: string) => GROUP_COLORS[Math.max(0, layers.findIndex((l) => l.id === layer)) % GROUP_COLORS.length];

  const markers = React.useMemo(
    () =>
      visible.map((p) => ({
        id: p.id,
        lat: p.lat,
        lng: p.lng,
        title: p.name,
        subtitle: p.ward,
        href: `/${locale}${p.href}`,
        group: p.layer,
        color: layerColor(p.layer),
      })),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [visible, locale, layers],
  );

  const select = (id: string, from: 'list' | 'map') => {
    setSelectedId(id);
    if (from === 'map') itemRefs.current.get(id)?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    if (from === 'list') setMobileView('map');
  };

  const locate = () => {
    if (!('geolocation' in navigator)) {
      setGeo('unavailable');
      return;
    }
    setGeo('locating');
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setUserLocation([pos.coords.latitude, pos.coords.longitude]);
        setGeo('idle');
      },
      (err) => setGeo(err.code === err.PERMISSION_DENIED ? 'denied' : 'unavailable'),
      { enableHighAccuracy: false, timeout: 10000, maximumAge: 5 * 60 * 1000 },
    );
  };

  const toggleLayer = (id: string) =>
    setActiveLayers((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });

  return (
    <div className="flex h-[calc(100dvh-4rem)] flex-col bg-white">
      {/* Thanh công cụ */}
      <div className="flex flex-col gap-3 border-b border-slate-200 px-4 py-3 sm:px-6">
        <div className="flex flex-wrap items-center gap-2">
          <h1 className="mr-2 text-lg font-semibold text-slate-900">{t('title')}</h1>
          <label className="relative min-w-0 flex-1 sm:max-w-xs">
            <span className="sr-only">{t('search_label')}</span>
            <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-slate-400" aria-hidden="true" />
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder={t('search_placeholder')}
              className="h-10 w-full rounded-md border border-slate-200 pl-9 pr-3 text-sm outline-none focus-visible:ring-2 focus-visible:ring-orange-700/40"
            />
          </label>
          <button
            type="button"
            onClick={locate}
            disabled={geo === 'locating'}
            aria-pressed={!!userLocation}
            className={cn(
              'flex h-10 items-center gap-2 rounded-md border px-3 text-sm font-semibold transition-colors',
              userLocation ? 'border-blue-200 bg-blue-50 text-blue-800' : 'border-slate-200 text-slate-800 hover:bg-slate-50',
            )}
          >
            {geo === 'locating' ? <Loader2 className="size-4 animate-spin" aria-hidden="true" /> : <LocateFixed className="size-4" aria-hidden="true" />}
            {t('near_me')}
          </button>
        </div>
        <div className="flex gap-2 overflow-x-auto pb-1" role="group" aria-label={t('layers')}>
          {layers.map((layer) => {
            const on = activeLayers.has(layer.id);
            return (
              <button
                key={layer.id}
                type="button"
                aria-pressed={on}
                onClick={() => toggleLayer(layer.id)}
                className={cn(
                  'flex h-8 shrink-0 items-center gap-2 rounded-md border px-2.5 text-sm transition-colors',
                  on ? 'border-slate-300 bg-white text-slate-900' : 'border-slate-200 bg-slate-50 text-slate-400',
                )}
              >
                <span className="size-2.5 rounded-full" style={{ background: on ? layerColor(layer.id) : '#cbd5e1' }} aria-hidden="true" />
                {layer.label}
                <span className="text-xs text-slate-400">{layer.count}</span>
              </button>
            );
          })}
        </div>
        {(geo === 'denied' || geo === 'unavailable') && (
          <p role="alert" className="text-sm text-red-700">
            {geo === 'denied' ? t('geo_denied') : t('geo_unavailable')}
          </p>
        )}
      </div>

      <div className="relative flex min-h-0 flex-1">
        {/* Danh sách */}
        <div className={cn('min-h-0 w-full overflow-y-auto border-r border-slate-200 md:block md:w-[380px] md:shrink-0', mobileView === 'map' && 'hidden')}>
          <p className="px-4 py-3 text-sm text-slate-500" aria-live="polite">
            {t('result_count', { count: visible.length })}
          </p>
          {visible.length === 0 ? (
            <p className="px-4 py-10 text-center text-sm text-slate-500">{places.length === 0 ? t('no_places') : t('no_results')}</p>
          ) : (
            <ul className="flex flex-col pb-20 md:pb-4">
              {visible.map((p) => (
                <li
                  key={p.id}
                  ref={(el) => {
                    if (el) itemRefs.current.set(p.id, el);
                    else itemRefs.current.delete(p.id);
                  }}
                  className={cn('relative flex gap-3 border-b border-slate-100 px-4 py-3 transition-colors hover:bg-slate-50', selectedId === p.id && 'bg-orange-50/60')}
                >
                  <div className="relative size-16 shrink-0 overflow-hidden rounded-md bg-slate-100">
                    {p.image ? (
                      <Image src={p.image} alt="" fill sizes="64px" className="object-cover" />
                    ) : (
                      <ImageIcon className="m-auto mt-5 size-5 text-slate-400" aria-hidden="true" />
                    )}
                  </div>
                  <div className="flex min-w-0 flex-1 flex-col gap-1">
                    <button
                      type="button"
                      onClick={() => select(p.id, 'list')}
                      className="text-left text-sm font-semibold text-slate-900 after:absolute after:inset-0 hover:text-orange-700"
                    >
                      {p.name}
                    </button>
                    <span className="flex flex-wrap items-center gap-x-2 text-xs text-slate-500">
                      <span className="flex items-center gap-1">
                        <span className="size-2 rounded-full" style={{ background: layerColor(p.layer) }} aria-hidden="true" />
                        {p.layerLabel}
                      </span>
                      {p.ward && <span>· {p.ward}</span>}
                      {p.distance !== null && <span className="font-medium text-blue-800">· {formatDistance(p.distance, locale)}</span>}
                    </span>
                    <span className="flex items-center gap-3 text-xs">
                      {p.rating && p.rating.count > 0 && (
                        <span className="flex items-center gap-1 text-slate-700">
                          <Star className="size-3 fill-amber-500 text-amber-500" aria-hidden="true" />
                          {p.rating.avg.toFixed(1)} ({p.rating.count})
                        </span>
                      )}
                      <Link href={p.href} className="relative z-10 font-semibold text-orange-700 hover:underline">
                        {t('view_detail')}
                      </Link>
                    </span>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </div>

        {/* Bản đồ */}
        <div className={cn('min-h-0 flex-1 md:block', mobileView === 'list' && 'hidden')}>
          <MapView
            markers={markers}
            selectedId={selectedId}
            onSelect={(id) => select(id, 'map')}
            userLocation={userLocation}
            linkLabel={t('view_detail')}
            scrollWheelZoom
          />
        </div>

        {/* Nút chuyển danh sách / bản đồ trên điện thoại */}
        <button
          type="button"
          onClick={() => setMobileView((v) => (v === 'list' ? 'map' : 'list'))}
          className="absolute bottom-24 left-1/2 z-[500] flex h-11 -translate-x-1/2 items-center gap-2 rounded-full bg-slate-900 px-5 text-sm font-semibold text-white shadow-lg md:hidden"
        >
          {mobileView === 'list' ? <MapIcon className="size-4" aria-hidden="true" /> : <List className="size-4" aria-hidden="true" />}
          {mobileView === 'list' ? t('show_map') : t('show_list')}
        </button>
      </div>
    </div>
  );
}
