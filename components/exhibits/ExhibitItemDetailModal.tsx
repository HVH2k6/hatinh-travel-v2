'use client';

import React, { useState } from 'react';
import Image from 'next/image';
import { X, QrCode, Share2, Check, Calendar, Layers } from 'lucide-react';
import AudioPlayer from '@/components/audio/AudioPlayer';
import { useLocale, useTranslations } from 'next-intl';
import { audiosForLocale, type ExhibitAudio } from '@/lib/exhibit-audio';

const VOICE_PREF_KEY = 'hatinh_exhibit_voice';

function readVoicePref(): string | null {
  try {
    return window.localStorage.getItem(VOICE_PREF_KEY);
  } catch {
    return null;
  }
}

export interface ExhibitItemData {
  id: string;
  code: string;
  zone_id?: string | null;
  name: string;
  summary?: string;
  content_text: string;
  image_url: string;
  gallery_urls?: string[];
  period?: string | null;
  material?: string | null;
  audio_url?: string | null;
  voice_code?: string | null;
  voice_name?: string | null;
  audio_duration?: number | null;
  audios?: ExhibitAudio[];
}

interface ExhibitItemDetailModalProps {
  item: ExhibitItemData | null;
  onClose: () => void;
  zoneName?: string;
}

export default function ExhibitItemDetailModal({
  item,
  onClose,
  zoneName,
}: ExhibitItemDetailModalProps) {
  const t = useTranslations('exhibits');
  const ta = useTranslations('audio');
  const locale = useLocale();
  const [activeImage, setActiveImage] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  // Giọng người dùng chọn lần trước (voice_code), áp dụng cho các hiện vật khác nếu có cùng giọng.
  // Modal chỉ render ở client sau khi người dùng mở → đọc localStorage lúc khởi tạo không lệch hydrate.
  const [voicePref, setVoicePref] = useState<string | null>(() => (typeof window === 'undefined' ? null : readVoicePref()));

  if (!item) return null;

  const voices = audiosForLocale(item.audios || [], locale);
  const currentVoice =
    voices.find((v) => v.id === voicePref) || voices.find((v) => v.voice_code && v.voice_code === voicePref) || voices[0];
  const usingFallbackLang = !!currentVoice && currentVoice.language_code !== locale;

  const changeVoice = (id: string) => {
    const v = voices.find((x) => x.id === id);
    if (!v) return;
    const pref = v.voice_code || v.id;
    setVoicePref(pref);
    try {
      window.localStorage.setItem(VOICE_PREF_KEY, pref);
    } catch {
      /* chế độ riêng tư: chỉ nhớ trong phiên */
    }
  };

  const images = [item.image_url, ...(item.gallery_urls || [])].filter(Boolean);
  const currentImg = activeImage || item.image_url;

  const handleShare = () => {
    const url = window.location.href;
    navigator.clipboard.writeText(url);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-2 sm:p-4 backdrop-blur-sm animate-in fade-in duration-200">
      {/* Backdrop click */}
      <div className="absolute inset-0" onClick={onClose} />

      {/* Main Container */}
      <div className="relative z-10 flex max-h-[92vh] w-full max-w-4xl flex-col overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-2xl md:flex-row dark:border-stone-800 dark:bg-stone-900">
        
        {/* Close Button Mobile/Desktop */}
        <button
          onClick={onClose}
          className="absolute right-3 top-3 z-20 flex size-9 items-center justify-center rounded-full bg-slate-100 text-slate-600 hover:bg-slate-200 hover:text-slate-900 transition-colors dark:bg-stone-800 dark:text-stone-300 dark:hover:bg-stone-700 dark:hover:text-white"
        >
          <X className="size-5" />
        </button>

        {/* Left Side: Images */}
        <div className="flex flex-col justify-between bg-slate-50 p-4 sm:p-5 md:w-1/2 border-b md:border-b-0 md:border-r border-slate-200 dark:bg-stone-950 dark:border-stone-800">
          {/* Main Photo Showcase */}
          <div className="relative aspect-square w-full overflow-hidden rounded-2xl border border-slate-200 bg-white p-2 flex items-center justify-center shadow-xs dark:border-stone-800 dark:bg-stone-900">
            <Image
              src={currentImg}
              alt={item.name}
              fill
              className="object-contain p-2"
              sizes="(max-width: 768px) 100vw, 50vw"
              priority
            />
            {/* Tag mã hiện vật */}
            <div className="absolute left-3 top-3 flex items-center gap-1.5 rounded-full bg-orange-600 px-3 py-1 text-xs font-bold text-white shadow-md">
              <QrCode className="size-3.5" />
              <span>{item.code}</span>
            </div>
          </div>

          {/* Thumbnails */}
          {images.length > 1 && (
            <div className="mt-3 flex gap-2 overflow-x-auto pb-1">
              {images.map((img, idx) => (
                <button
                  key={idx}
                  onClick={() => setActiveImage(img)}
                  className={`relative size-14 shrink-0 overflow-hidden rounded-xl border-2 transition-all ${
                    currentImg === img
                      ? 'border-orange-500 scale-105 shadow-xs'
                      : 'border-slate-200 bg-white opacity-60 hover:opacity-100 dark:border-stone-800 dark:bg-stone-900'
                  }`}
                >
                  <Image src={img} alt="" fill className="object-cover" />
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Right Side: Details & Audio */}
        <div className="flex flex-1 flex-col overflow-y-auto p-5 sm:p-7 text-slate-800 scrollbar-thin scrollbar-thumb-slate-200 dark:text-stone-200 dark:scrollbar-thumb-stone-800">
          
          {/* Header Info */}
          <div className="mb-4">
            {zoneName && (
              <span className="inline-block rounded-md bg-orange-50 border border-orange-200/80 px-2.5 py-0.5 text-xs font-semibold text-orange-700 mb-2 dark:bg-stone-800 dark:text-amber-400 dark:border-stone-700">
                {zoneName}
              </span>
            )}
            <h2 className="text-xl sm:text-2xl font-bold text-slate-900 font-sans leading-snug dark:text-stone-100">
              {item.name}
            </h2>
            {item.summary && (
              <p className="mt-1 text-sm text-slate-500 dark:text-stone-400 italic">
                {item.summary}
              </p>
            )}
          </div>

          {/* Meta Badges */}
          <div className="mb-5 grid grid-cols-2 gap-2 text-xs">
            {item.period && (
              <div className="flex items-center gap-2 rounded-xl bg-slate-50 p-2.5 border border-slate-200/80 dark:bg-stone-800/80 dark:border-stone-800">
                <Calendar className="size-4 text-orange-600 dark:text-amber-400 shrink-0" />
                <div>
                  <span className="text-slate-400 block text-[10px] uppercase font-semibold">{t('historical_period')}</span>
                  <span className="font-semibold text-slate-800 dark:text-stone-200">{item.period}</span>
                </div>
              </div>
            )}
            {item.material && (
              <div className="flex items-center gap-2 rounded-xl bg-slate-50 p-2.5 border border-slate-200/80 dark:bg-stone-800/80 dark:border-stone-800">
                <Layers className="size-4 text-orange-600 dark:text-amber-400 shrink-0" />
                <div>
                  <span className="text-slate-400 block text-[10px] uppercase font-semibold">{t('material')}</span>
                  <span className="font-semibold text-slate-800 dark:text-stone-200">{item.material}</span>
                </div>
              </div>
            )}
          </div>

          {/* Audio Player Component */}
          <div className="mb-5">
            <AudioPlayer
              audioUrl={currentVoice?.audio_url}
              title={item.name}
              voiceName={currentVoice?.voice_name}
              contentText={item.content_text}
              duration={currentVoice?.audio_duration}
              voices={voices.map((v, i) => ({
                id: v.id,
                label: v.voice_name || ta('voice_n', { n: i + 1 }),
                badge: v.language_code !== locale ? v.language_code : null,
              }))}
              selectedVoiceId={currentVoice?.id}
              onVoiceChange={changeVoice}
            />
            {usingFallbackLang && (
              <p className="mt-1.5 px-1 text-[11px] text-slate-500 dark:text-stone-400">
                {ta(currentVoice.language_code === 'en' ? 'fallback_en' : 'fallback_vi')}
              </p>
            )}
          </div>

          {/* Full Text Story */}
          <div className="space-y-2 border-t border-slate-100 pt-4 dark:border-stone-800">
            <h3 className="text-xs font-bold uppercase tracking-wider text-orange-600 dark:text-amber-400 flex items-center gap-1.5">
              <span>Lịch sử & Câu chuyện</span>
            </h3>
            <div className="text-sm leading-relaxed text-slate-700 whitespace-pre-line font-normal dark:text-stone-300">
              {item.content_text}
            </div>
          </div>

          {/* Footer Actions */}
          <div className="mt-6 flex items-center justify-between border-t border-slate-100 pt-4 dark:border-stone-800">
            <button
              onClick={handleShare}
              className="flex items-center gap-1.5 rounded-lg border border-slate-200 bg-slate-100 px-3.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-200 hover:text-slate-900 transition-colors dark:border-stone-700 dark:bg-stone-800 dark:text-stone-300 dark:hover:bg-stone-700 dark:hover:text-white"
            >
              {copied ? <Check className="size-3.5 text-green-600" /> : <Share2 className="size-3.5" />}
              <span>{copied ? 'Đã sao chép link!' : 'Chia sẻ hiện vật'}</span>
            </button>

            <span className="text-[11px] text-slate-400 dark:text-stone-500">
              Quét mã QR tại di tích để nghe thuyết minh
            </span>
          </div>

        </div>

      </div>
    </div>
  );
}
