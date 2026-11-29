'use client';

import React, { useState, useEffect } from 'react';
import Image from 'next/image';
import { useSearchParams, useRouter } from 'next/navigation';
import { QrCode, Headphones, Sparkles, Compass, MapPin, ChevronRight, ArrowLeft } from 'lucide-react';
import ExhibitItemDetailModal, { ExhibitItemData } from './ExhibitItemDetailModal';
import { useLocale, useTranslations } from 'next-intl';
import { audiosForLocale } from '@/lib/exhibit-audio';
import { Link } from '@/i18n/navigation';

export interface ExhibitZoneData {
  id: string;
  name: string;
  description?: string;
  position: number;
}

export interface ExhibitSpaceData {
  id: string;
  slug: string;
  cover_image?: string | null;
  name: string;
  description?: string;
  attraction: {
    id: string;
    name: string;
  };
  zones: ExhibitZoneData[];
  items: ExhibitItemData[];
}

interface ExhibitShowcaseProps {
  space: ExhibitSpaceData;
}

export default function ExhibitShowcase({ space }: ExhibitShowcaseProps) {
  const t = useTranslations('exhibits');
  const locale = useLocale();
  const searchParams = useSearchParams();
  const router = useRouter();
  const initialItemCode = searchParams.get('item');

  const [selectedZone, setSelectedZone] = useState<string>('all');
  const [selectedItem, setSelectedItem] = useState<ExhibitItemData | null>(null);

  // Tự động mở modal nếu có query param ?item=code (do quét QR hoặc link chia sẻ)
  useEffect(() => {
    if (initialItemCode && space.items.length > 0) {
      const found = space.items.find(
        (i) => i.code.toLowerCase() === initialItemCode.toLowerCase()
      );
      if (found) {
        setSelectedItem(found);
      }
    }
  }, [initialItemCode, space.items]);

  const handleSelectItem = (item: ExhibitItemData) => {
    setSelectedItem(item);
    // Cập nhật URL ?item=code để người dùng có thể copy link
    const url = new URL(window.location.href);
    url.searchParams.set('item', item.code);
    window.history.replaceState({}, '', url.toString());
  };

  const handleCloseModal = () => {
    setSelectedItem(null);
    const url = new URL(window.location.href);
    url.searchParams.delete('item');
    window.history.replaceState({}, '', url.toString());
  };

  const filteredItems =
    selectedZone === 'all'
      ? space.items
      : space.items.filter((i) => i.zone_id === selectedZone);

  const getZoneName = (zoneId?: string | null) => {
    if (!zoneId) return undefined;
    return space.zones.find((z) => z.id === zoneId)?.name;
  };

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 pb-20 dark:bg-stone-950 dark:text-stone-100">

      {/* 1. HERO BANNER: Không gian nhà trưng bày */}
      <div className="relative min-h-[300px] sm:min-h-[360px] w-full overflow-hidden bg-gradient-to-br from-amber-700 via-orange-700 to-slate-900 text-white shadow-inner">
        {space.cover_image && (
          <Image
            src={space.cover_image}
            alt={space.name}
            fill
            className="object-cover opacity-25 brightness-90 mix-blend-overlay"
            priority
          />
        )}

        <div className="absolute inset-0 bg-gradient-to-t from-slate-950/70 via-transparent to-black/20" />

        <div className="relative mx-auto flex h-full max-w-7xl flex-col justify-between px-4 pb-8 pt-8 sm:pt-10 sm:px-6 lg:px-8">
          <nav className="flex items-center gap-2 text-xs font-medium text-white/80">
            <Link href="/" className="hover:text-white transition-colors">
              Trang chủ
            </Link>
            <ChevronRight className="size-3 text-white/50" />
            <Link href="/exhibits" className="hover:text-white transition-colors">
              {t('title')}
            </Link>
            <ChevronRight className="size-3 text-white/50" />
            <span className="text-amber-200 font-semibold truncate max-w-xs">{space.name}</span>
          </nav>

          <div className="mt-6">
            <div className="inline-flex items-center gap-2 rounded-full bg-white/15 px-3 py-1 text-xs font-semibold tracking-wider text-amber-200 border border-white/20 backdrop-blur-md uppercase">
              <Compass className="size-3.5" />
              <span>{t('space_badge')} • {space.attraction.name}</span>
            </div>

            <h1 className="mt-3 text-2xl sm:text-4xl lg:text-5xl font-bold font-sans text-white leading-tight">
              {space.name}
            </h1>

            {space.description && (
              <p className="mt-3 max-w-2xl text-sm sm:text-base text-amber-100/90 font-normal leading-relaxed line-clamp-3">
                {space.description}
              </p>
            )}

            <div className="mt-4 flex items-center gap-4 text-xs text-white/80">
              <span>🏛️ {t('zones_count', { count: space.zones.length })}</span>
              <span>•</span>
              <span>🏺 {t('items_count', { count: space.items.length })}</span>
              <span>•</span>
              <span className="flex items-center gap-1 font-semibold text-amber-300">
                <Headphones className="size-3.5" /> {t('audio_guide')}
              </span>
            </div>
          </div>
        </div>
      </div>

      {/* 2. NAVIGATION TABS: Các gian trưng bày */}
      <div className="sticky top-16 z-30 border-b border-slate-200 bg-white/95 backdrop-blur-md shadow-xs dark:border-stone-800 dark:bg-stone-950/90">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="flex items-center gap-2 overflow-x-auto py-3 scrollbar-none">
            <button
              onClick={() => setSelectedZone('all')}
              className={`rounded-full px-4 py-1.5 text-xs font-medium transition-all shrink-0 ${selectedZone === 'all'
                ? 'bg-orange-600 text-white font-bold shadow-md shadow-orange-600/20'
                : 'bg-white text-slate-700 hover:bg-slate-100 hover:text-slate-900 border border-slate-200 dark:bg-stone-900 dark:text-stone-400 dark:hover:bg-stone-800 dark:border-stone-800'
                }`}
            >
              {t('all_items')} ({space.items.length})
            </button>

            {space.zones.map((zone) => {
              const count = space.items.filter((i) => i.zone_id === zone.id).length;
              const isSelected = selectedZone === zone.id;
              return (
                <button
                  key={zone.id}
                  onClick={() => setSelectedZone(zone.id)}
                  className={`rounded-full px-4 py-1.5 text-xs font-medium transition-all shrink-0 ${isSelected
                    ? 'bg-orange-600 text-white font-bold shadow-md shadow-orange-600/20'
                    : 'bg-white text-slate-700 hover:bg-slate-100 hover:text-slate-900 border border-slate-200 dark:bg-stone-900 dark:text-stone-400 dark:hover:bg-stone-800 dark:border-stone-800'
                    }`}
                >
                  {zone.name} ({count})
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* 3. SHOWCASE GALLERY: Lưới tủ kính hiện vật */}
      <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">

        {filteredItems.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-slate-300 bg-white py-16 text-center text-slate-500 dark:border-stone-800 dark:bg-stone-900/50 dark:text-stone-400">
            <p>Chưa có hiện vật nào trong gian trưng bày này.</p>
          </div>
        ) : (
          <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4 sm:gap-6">
            {filteredItems.map((item) => (
              <div
                key={item.id}
                onClick={() => handleSelectItem(item)}
                className="group relative cursor-pointer overflow-hidden rounded-2xl border border-slate-200 bg-white p-3 sm:p-4 shadow-sm transition-all duration-300 hover:-translate-y-1 hover:border-orange-500/60 hover:shadow-xl dark:border-stone-800 dark:bg-stone-900 flex flex-col justify-between"
              >
                <div>
                  {/* Khung ảnh hiện vật (Tủ kính) */}
                  <div className="relative aspect-square w-full overflow-hidden rounded-xl border border-slate-100 bg-slate-50 p-2 flex items-center justify-center dark:border-stone-800 dark:bg-stone-950">
                    <Image
                      src={item.image_url}
                      alt={item.name}
                      fill
                      className="object-contain p-2 transition-transform duration-500 group-hover:scale-105"
                      sizes="(max-width: 640px) 50vw, (max-width: 1024px) 33vw, 25vw"
                    />

                    {/* Tag mã QR góc trên */}
                    <span className="absolute left-2 top-2 rounded-md bg-slate-900/80 px-1.5 py-0.5 text-[10px] font-mono font-bold text-white border border-white/20 shadow-xs dark:bg-stone-900/90 dark:text-amber-400">
                      {item.code}
                    </span>

                    {/* Icon audio nếu có voice */}
                    {audiosForLocale(item.audios || [], locale).length > 0 && (
                      <span className="absolute right-2 top-2 flex size-6 items-center justify-center rounded-full bg-orange-600 text-white shadow-md">
                        <Headphones className="size-3.5" />
                      </span>
                    )}
                  </div>

                  {/* Thông tin thẻ */}
                  <div className="mt-3">
                    <h3 className="line-clamp-2 text-sm font-semibold font-sans text-slate-900 group-hover:text-orange-600 transition-colors dark:text-stone-100 dark:group-hover:text-amber-400">
                      {item.name}
                    </h3>

                    {item.period && (
                      <p className="mt-1 text-xs text-slate-500 line-clamp-1 dark:text-stone-400">
                        Niên đại: <span className="font-medium text-slate-700 dark:text-stone-300">{item.period}</span>
                      </p>
                    )}
                  </div>
                </div>

                {/* Footer thẻ */}
                <div className="mt-3 flex items-center justify-between border-t border-slate-100 pt-2 text-[11px] text-slate-500 dark:border-stone-800">
                  <span className="truncate max-w-[90px] sm:max-w-[120px]">{item.material || 'Hiện vật gốc'}</span>
                  <span className="flex items-center text-orange-600 font-semibold group-hover:translate-x-0.5 transition-transform dark:text-amber-400">
                    Chi tiết <ChevronRight className="size-3" />
                  </span>
                </div>

              </div>
            ))}
          </div>
        )}

      </div>

      {/* 4. MODAL CHI TIẾT HIỆN VẬT */}
      {selectedItem && (
        <ExhibitItemDetailModal
          item={selectedItem}
          onClose={handleCloseModal}
          zoneName={getZoneName(selectedItem.zone_id)}
        />
      )}

    </div>
  );
}
