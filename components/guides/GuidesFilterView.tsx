'use client';

import React, { useState, useMemo } from 'react';
import Image from 'next/image';
import { useFormatter, useTranslations } from 'next-intl';
import { Link } from '@/i18n/navigation';
import {
  Calendar,
  Languages,
  MapPin,
  Star,
  Award,
  ShieldCheck,
  ChevronRight,
} from 'lucide-react';

export interface GuideItem {
  id: string;
  user_id: string;
  full_name: string;
  slug: string;
  avatar_url?: string | null;
  phone: string;
  email?: string | null;
  card_number?: string | null;
  card_type?: string | null;
  languages: string[];
  areas: string[];
  specialties: string[];
  bio?: string | null;
  experience_years: number;
  daily_rate: number;
  half_day_rate: number;
  rating_avg: number;
  reviews_count: number;
  is_verified: boolean;
  busy_dates?: string[];
}

interface GuidesFilterViewProps {
  initialGuides: GuideItem[];
  locale: string;
}

const LANGUAGE_CODES = ['vi', 'en', 'zh', 'fr', 'ja', 'ko'] as const;

// Giá trị lọc khớp với dữ liệu HDV tự nhập (tên riêng) nên giữ nguyên, chỉ dịch mục "Tất cả"
const AREA_OPTIONS = [
  'TP Hà Tĩnh',
  'Nghi Xuân',
  'Can Lộc',
  'Cẩm Xuyên',
  'Thạch Hà',
  'Hương Sơn',
  'Kỳ Anh',
];

const SPECIALTY_OPTIONS = [
  'Văn hoá - Lịch sử',
  'Di tích Nguyễn Du',
  'Ngã ba Đồng Lộc',
  'Biển Thiên Cầm',
  'Ẩm thực Hà Tĩnh',
  'Du lịch sinh thái',
];

export function GuidesFilterView({ initialGuides }: GuidesFilterViewProps) {
  const t = useTranslations('tour_guides');
  const format = useFormatter();
  const vnd = (amount: number) => format.number(amount, { style: 'currency', currency: 'VND', maximumFractionDigits: 0 });

  const [selectedDate, setSelectedDate] = useState<string>('');
  const [selectedLanguage, setSelectedLanguage] = useState<string>('all');
  const [selectedArea, setSelectedArea] = useState<string>('');
  const [selectedSpecialty, setSelectedSpecialty] = useState<string>('');
  const [sortBy, setSortBy] = useState<string>('rating'); // 'rating', 'experience', 'price_asc', 'price_desc'

  const filteredGuides = useMemo(() => {
    let result = [...initialGuides];

    // 1. Lọc theo ngày rảnh (Tiêu chí 3: loại bỏ các HDV đã kín lịch trong ngày này)
    if (selectedDate) {
      result = result.filter((guide) => {
        const isBusy = guide.busy_dates && guide.busy_dates.includes(selectedDate);
        return !isBusy;
      });
    }

    // 2. Lọc theo ngôn ngữ
    if (selectedLanguage !== 'all') {
      result = result.filter((guide) =>
        guide.languages.some((l) => l.toLowerCase() === selectedLanguage.toLowerCase())
      );
    }

    // 3. Lọc theo khu vực
    if (selectedArea) {
      result = result.filter((guide) =>
        guide.areas.some((a) => a.toLowerCase().includes(selectedArea.toLowerCase()))
      );
    }

    // 4. Lọc theo chủ đề
    if (selectedSpecialty) {
      result = result.filter((guide) =>
        guide.specialties.some((s) => s.toLowerCase().includes(selectedSpecialty.toLowerCase()))
      );
    }

    // 5. Sắp xếp
    if (sortBy === 'rating') {
      result.sort((a, b) => b.rating_avg - a.rating_avg || b.reviews_count - a.reviews_count);
    } else if (sortBy === 'experience') {
      result.sort((a, b) => b.experience_years - a.experience_years);
    } else if (sortBy === 'price_asc') {
      result.sort((a, b) => a.daily_rate - b.daily_rate);
    } else if (sortBy === 'price_desc') {
      result.sort((a, b) => b.daily_rate - a.daily_rate);
    }

    return result;
  }, [initialGuides, selectedDate, selectedLanguage, selectedArea, selectedSpecialty, sortBy]);

  return (
    <div className="space-y-6">
      
      {/* 1. THANH BỘ LỌC NGÀY RẢNH, NGÔN NGỮ, KHU VỰC, CHỦ ĐỀ */}
      <div className="rounded-3xl border border-slate-200 bg-white p-5 shadow-xs dark:border-stone-800 dark:bg-stone-900 space-y-4">
        
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
          
          {/* Lọc theo ngày rảnh */}
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1.5 dark:text-stone-300">
              <Calendar className="inline size-3.5 mr-1 text-orange-600" /> {t('filter_date')}
            </label>
            <input
              type="date"
              value={selectedDate}
              min={new Date().toISOString().slice(0, 10)}
              onChange={(e) => setSelectedDate(e.target.value)}
              className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-medium text-slate-800 focus:border-orange-500 focus:outline-none dark:border-stone-700 dark:bg-stone-800 dark:text-stone-200"
            />
          </div>

          {/* Lọc ngôn ngữ */}
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1.5 dark:text-stone-300">
              <Languages className="inline size-3.5 mr-1 text-orange-600" /> {t('filter_language')}
            </label>
            <select
              value={selectedLanguage}
              onChange={(e) => setSelectedLanguage(e.target.value)}
              className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-medium text-slate-800 focus:border-orange-500 focus:outline-none dark:border-stone-700 dark:bg-stone-800 dark:text-stone-200"
            >
              <option value="all">{t('lang_all')}</option>
              {LANGUAGE_CODES.map((code) => (
                <option key={code} value={code}>
                  {t(`lang_${code}`)}
                </option>
              ))}
            </select>
          </div>

          {/* Lọc khu vực */}
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1.5 dark:text-stone-300">
              <MapPin className="inline size-3.5 mr-1 text-orange-600" /> {t('filter_area')}
            </label>
            <select
              value={selectedArea}
              onChange={(e) => setSelectedArea(e.target.value)}
              className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-medium text-slate-800 focus:border-orange-500 focus:outline-none dark:border-stone-700 dark:bg-stone-800 dark:text-stone-200"
            >
              <option value="">{t('area_all')}</option>
              {AREA_OPTIONS.map((a) => (
                <option key={a} value={a}>
                  {a}
                </option>
              ))}
            </select>
          </div>

          {/* Lọc chủ đề / thế mạnh */}
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1.5 dark:text-stone-300">
              <Award className="inline size-3.5 mr-1 text-orange-600" /> {t('filter_specialty')}
            </label>
            <select
              value={selectedSpecialty}
              onChange={(e) => setSelectedSpecialty(e.target.value)}
              className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-medium text-slate-800 focus:border-orange-500 focus:outline-none dark:border-stone-700 dark:bg-stone-800 dark:text-stone-200"
            >
              <option value="">{t('specialty_all')}</option>
              {SPECIALTY_OPTIONS.map((s) => (
                <option key={s} value={s}>
                  {s}
                </option>
              ))}
            </select>
          </div>

        </div>

        {/* Thanh sắp xếp & Reset */}
        <div className="flex flex-wrap items-center justify-between border-t border-slate-100 pt-3 text-xs dark:border-stone-800">
          <span className="text-slate-500">
            {t.rich('found', {
              count: filteredGuides.length,
              b: (chunks) => <b className="text-orange-600 font-bold">{chunks}</b>,
            })}
            {selectedDate && t('found_for_date', { date: format.dateTime(new Date(selectedDate), { dateStyle: 'medium' }) })}
          </span>

          <div className="flex items-center gap-2">
            <span className="text-slate-500">{t('sort_label')}</span>
            <select
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value)}
              className="rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1 text-xs font-semibold text-slate-800 dark:border-stone-700 dark:bg-stone-800 dark:text-stone-200"
            >
              <option value="rating">{t('sort_rating')}</option>
              <option value="experience">{t('sort_experience')}</option>
              <option value="price_asc">{t('sort_price_asc')}</option>
              <option value="price_desc">{t('sort_price_desc')}</option>
            </select>

            {(selectedDate || selectedLanguage !== 'all' || selectedArea || selectedSpecialty) && (
              <button
                onClick={() => {
                  setSelectedDate('');
                  setSelectedLanguage('all');
                  setSelectedArea('');
                  setSelectedSpecialty('');
                }}
                className="text-xs text-orange-600 underline font-medium hover:text-orange-700 ml-2"
              >
                {t('reset_filters')}
              </button>
            )}
          </div>
        </div>

      </div>

      {/* 2. LƯỚI CARD HƯỚNG DẪN VIÊN */}
      {filteredGuides.length === 0 ? (
        <div className="rounded-3xl border border-dashed border-slate-300 bg-white py-16 text-center text-slate-500 dark:border-stone-800 dark:bg-stone-900/50">
          <Languages className="mx-auto size-12 text-slate-400 opacity-60 mb-3" />
          <h4 className="text-base font-bold text-slate-800 dark:text-stone-200">{t('empty_title')}</h4>
          <p className="mt-1 text-xs text-slate-500">{t('empty_desc')}</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {filteredGuides.map((guide) => (
            <div
              key={guide.id}
              className="group flex flex-col justify-between overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-sm transition-all duration-300 hover:-translate-y-1 hover:border-orange-500/60 hover:shadow-xl dark:border-stone-800 dark:bg-stone-900"
            >
              <div className="p-6 space-y-4">
                
                {/* Header card: Avatar & Thẻ nghề */}
                <div className="flex items-start gap-4">
                  <div className="relative size-16 shrink-0 overflow-hidden rounded-2xl border-2 border-orange-500/30 bg-slate-100 shadow-xs">
                    <Image
                      src={
                        guide.avatar_url ||
                        'https://images.unsplash.com/photo-1534528741775-53994a69daeb?q=80&w=400'
                      }
                      alt={guide.full_name}
                      fill
                      sizes="64px"
                      className="object-cover"
                    />
                  </div>

                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-1.5">
                      <h3 className="truncate text-base font-bold text-slate-900 group-hover:text-orange-600 transition-colors dark:text-white">
                        <Link href={`/guides/${guide.slug}`}>{guide.full_name}</Link>
                      </h3>
                      {guide.is_verified && (
                        <span title={t('verified_tooltip')}>
                          <ShieldCheck className="size-4 text-blue-600 shrink-0" />
                        </span>
                      )}
                    </div>

                    <span className="inline-block rounded-md bg-slate-100 px-2 py-0.5 text-[11px] font-semibold text-slate-700 mt-1 dark:bg-stone-800 dark:text-stone-300">
                      {guide.card_type || t('card_default')}
                    </span>

                    <div className="mt-1 flex items-center gap-2 text-xs text-slate-500">
                      <span className="flex items-center gap-1 font-bold text-amber-500">
                        <Star className="size-3.5 fill-current" />
                        {guide.rating_avg.toFixed(1)}
                      </span>
                      <span>{t('reviews_short', { count: guide.reviews_count })}</span>
                      <span>•</span>
                      <span>{t('experience_short', { years: guide.experience_years })}</span>
                    </div>
                  </div>
                </div>

                {/* Ngôn ngữ thuyết minh */}
                <div className="space-y-1">
                  <span className="text-[11px] uppercase font-semibold text-slate-400 block">{t('label_languages')}</span>
                  <div className="flex flex-wrap gap-1">
                    {guide.languages.map((lang, idx) => (
                      <span
                        key={idx}
                        className="rounded-md bg-orange-50 px-2 py-0.5 text-[11px] font-semibold text-orange-700 border border-orange-200/80 uppercase dark:bg-stone-800 dark:text-amber-400 dark:border-stone-700"
                      >
                        {lang}
                      </span>
                    ))}
                  </div>
                </div>

                {/* Khu vực hoạt động */}
                {guide.areas.length > 0 && (
                  <div className="space-y-1">
                    <span className="text-[11px] uppercase font-semibold text-slate-400 block">{t('label_areas')}</span>
                    <div className="flex flex-wrap gap-1 text-xs text-slate-600 dark:text-stone-300">
                      {guide.areas.slice(0, 3).map((area, idx) => (
                        <span key={idx} className="rounded-md bg-slate-100 px-2 py-0.5 text-[11px] dark:bg-stone-800">
                          {area}
                        </span>
                      ))}
                      {guide.areas.length > 3 && (
                        <span className="text-[11px] text-slate-400 self-center">+{guide.areas.length - 3}</span>
                      )}
                    </div>
                  </div>
                )}

                {/* Giới thiệu ngắn */}
                {guide.bio && (
                  <p className="line-clamp-2 text-xs leading-relaxed text-slate-600 dark:text-stone-400">
                    {guide.bio}
                  </p>
                )}

                {/* Biểu phí */}
                <div className="rounded-2xl bg-slate-50 p-3.5 border border-slate-100 dark:bg-stone-950 dark:border-stone-800 flex items-center justify-between">
                  <div>
                    <span className="block text-[11px] text-slate-400">{t('daily_rate')}</span>
                    <span className="text-base font-bold text-orange-600">
                      {guide.daily_rate > 0 ? vnd(guide.daily_rate) : t('contact')}
                    </span>
                  </div>

                  {guide.half_day_rate > 0 && (
                    <div className="text-right">
                      <span className="block text-[11px] text-slate-400">{t('half_day_rate')}</span>
                      <span className="text-sm font-semibold text-slate-700 dark:text-stone-300">
                        {vnd(guide.half_day_rate)}
                      </span>
                    </div>
                  )}
                </div>

              </div>

              {/* Nút xem hồ sơ & Đặt lịch */}
              <div className="border-t border-slate-100 p-4 dark:border-stone-800">
                <Link
                  href={`/guides/${guide.slug}`}
                  className="flex w-full items-center justify-center gap-1.5 rounded-2xl bg-orange-600 py-3 text-xs font-bold text-white shadow-md hover:bg-orange-700 transition-colors"
                >
                  <span>{t('view_profile')}</span>
                  <ChevronRight className="size-4" />
                </Link>
              </div>

            </div>
          ))}
        </div>
      )}

    </div>
  );
}
