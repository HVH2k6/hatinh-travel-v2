'use client';

import React, { memo, useCallback, useEffect, useId, useMemo, useRef, useState } from 'react';
import { FileText, Headphones, Loader2, Pause, Play, RotateCcw, RotateCw, Volume2, VolumeX } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { cn } from '@/lib/utils';

export interface AudioVoiceOption {
  id: string;
  label: string;
  /** Mã ngôn ngữ hiển thị cạnh tên giọng (vd. "EN" khi đang dùng giọng tiếng Anh thay thế) */
  badge?: string | null;
}

interface AudioPlayerProps {
  audioUrl?: string | null;
  title: string;
  voiceName?: string | null;
  contentText?: string;
  duration?: number | null;
  /** Nhiều giọng thuyết minh: hiện hàng chọn giọng khi có từ 2 giọng trở lên */
  voices?: AudioVoiceOption[];
  selectedVoiceId?: string;
  onVoiceChange?: (id: string) => void;
}

const BARS = 52;
const SPEEDS = [1, 1.25, 1.5, 0.75];
const MAX_WAVEFORM_BYTES = 8 * 1024 * 1024; // file quá lớn → giữ sóng giả lập, không tải thêm
const PLAY_EVENT = 'hatinh:audio-play';

// Sóng giả lập theo nhịp giọng đọc, hiển thị ngay khi chưa có dữ liệu thật
function fallbackWaveform(seed: string): number[] {
  let hash = 0;
  for (let i = 0; i < seed.length; i++) hash = (hash * 31 + seed.charCodeAt(i)) | 0;
  return Array.from({ length: BARS }, (_, i) => {
    const t = i / BARS;
    const envelope = Math.sin(t * Math.PI) * 0.55 + 0.45;
    const raw =
      (0.42 + Math.sin(i * 0.42 + (hash % 17)) * 0.28 + Math.cos(i * 0.88 + ((hash >> 3) % 19)) * 0.22 + Math.sin(i * 1.6 + ((hash >> 5) % 13)) * 0.15) *
      envelope;
    return Math.max(0.18, Math.min(0.96, raw));
  });
}

// Cache theo URL: mở lại cùng hiện vật không phải tải/giải mã lại
const waveformCache = new Map<string, Promise<number[] | null>>();

function loadWaveform(url: string): Promise<number[] | null> {
  const cached = waveformCache.get(url);
  if (cached) return cached;

  const job = (async () => {
    try {
      const res = await fetch(url, { mode: 'cors' });
      const size = Number(res.headers.get('content-length') || 0);
      if (!res.ok || size > MAX_WAVEFORM_BYTES) return null;
      const buf = await res.arrayBuffer();
      // OfflineAudioContext: giải mã không cần mở thiết bị âm thanh, không phải close()
      const ctx = new OfflineAudioContext(1, 1, 44100);
      const decoded = await ctx.decodeAudioData(buf);
      const data = decoded.getChannelData(0);
      const step = Math.floor(data.length / BARS);
      const peaks: number[] = [];
      for (let i = 0; i < BARS; i++) {
        let sum = 0;
        for (let j = i * step, end = j + step; j < end; j += 16) sum += Math.abs(data[j]);
        peaks.push(sum / (step / 16));
      }
      const max = Math.max(...peaks, 0.001);
      return peaks.map((p) => Math.max(0.18, Math.min(1, (p / max) * 0.85 + 0.15)));
    } catch {
      return null; // CORS / định dạng không giải mã được → giữ sóng giả lập
    }
  })();

  waveformCache.set(url, job);
  return job;
}

const formatTime = (secs: number) => {
  if (!Number.isFinite(secs) || secs < 0) return '0:00';
  const m = Math.floor(secs / 60);
  const s = Math.floor(secs % 60);
  return `${m}:${s.toString().padStart(2, '0')}`;
};

// Các thanh sóng chỉ render lại khi dữ liệu sóng đổi, không render theo tiến trình phát
const WaveBars = memo(function WaveBars({ data, className }: { data: number[]; className: string }) {
  return (
    <div className="pointer-events-none absolute inset-0 flex items-center gap-[2px] px-2.5 sm:gap-[3px]" aria-hidden="true">
      {data.map((amp, i) => (
        <div key={i} className="flex h-full flex-1 items-center justify-center">
          <div className={cn('w-full max-w-[4px] rounded-full', className)} style={{ height: `${Math.round(amp * 100)}%`, minHeight: 6 }} />
        </div>
      ))}
    </div>
  );
});

export default function AudioPlayer({
  audioUrl,
  title,
  voiceName,
  contentText,
  duration,
  voices,
  selectedVoiceId,
  onVoiceChange,
}: AudioPlayerProps) {
  const t = useTranslations('audio');
  const playerId = useId();
  const audioRef = useRef<HTMLAudioElement>(null);
  const trackRef = useRef<HTMLDivElement>(null);
  const rafRef = useRef<number>(0);
  const draggingRef = useRef(false);
  // Đổi giọng khi đang phát → phát tiếp giọng mới ngay khi tải xong
  const resumeOnLoadRef = useRef(false);

  const selectVoice = (id: string) => {
    if (id === selectedVoiceId) return;
    resumeOnLoadRef.current = !!audioRef.current && !audioRef.current.paused;
    onVoiceChange?.(id);
  };

  const [isPlaying, setIsPlaying] = useState(false);
  const [isBuffering, setIsBuffering] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [total, setTotal] = useState(duration || 0);
  const [speed, setSpeed] = useState(1);
  const [isMuted, setIsMuted] = useState(false);
  const [showTranscript, setShowTranscript] = useState(false);
  const [hover, setHover] = useState<number | null>(null);

  const fallback = useMemo(() => fallbackWaveform(title + (audioUrl || '')), [title, audioUrl]);
  // Sóng thật gắn với URL đã giải mã; đổi file thì tự quay về sóng giả lập cho tới khi có dữ liệu mới
  const [realWave, setRealWave] = useState<{ url: string; data: number[] } | null>(null);
  const wave = realWave && realWave.url === audioUrl ? realWave.data : fallback;

  // Tiến trình ghi thẳng vào CSS variable → không re-render React mỗi khung hình
  const paint = useCallback((time: number, dur: number) => {
    trackRef.current?.style.setProperty('--progress', String(dur > 0 ? Math.min(1, time / dur) : 0));
  }, []);

  // Lấy sóng thật lúc trình duyệt rảnh (không tranh băng thông với lúc tải trang)
  useEffect(() => {
    if (!audioUrl) return;

    let cancelled = false;
    const start = () => loadWaveform(audioUrl).then((data) => !cancelled && data && setRealWave({ url: audioUrl, data }));
    const idle = window.requestIdleCallback?.(start, { timeout: 3000 }) ?? window.setTimeout(start, 1200);
    return () => {
      cancelled = true;
      if (window.cancelIdleCallback) window.cancelIdleCallback(idle);
      else window.clearTimeout(idle);
    };
  }, [audioUrl]);

  // Vòng rAF chỉ chạy khi đang phát
  useEffect(() => {
    if (!isPlaying) return;
    const tick = () => {
      const a = audioRef.current;
      if (a && !draggingRef.current) paint(a.currentTime, a.duration || total);
      rafRef.current = requestAnimationFrame(tick);
    };
    rafRef.current = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafRef.current);
  }, [isPlaying, total, paint]);

  // Chỉ một trình phát thuyết minh được phát tại một thời điểm
  useEffect(() => {
    const onOtherPlay = (e: Event) => {
      if ((e as CustomEvent<string>).detail !== playerId) audioRef.current?.pause();
    };
    window.addEventListener(PLAY_EVENT, onOtherPlay);
    return () => window.removeEventListener(PLAY_EVENT, onOtherPlay);
  }, [playerId]);

  const togglePlay = () => {
    const a = audioRef.current;
    if (!a) return;
    if (a.paused) {
      a.playbackRate = speed;
      a.play().catch(() => setIsPlaying(false));
    } else {
      a.pause();
    }
  };

  const seekTo = useCallback(
    (ratio: number) => {
      const a = audioRef.current;
      const dur = a?.duration || total;
      if (!a || !dur) return;
      const time = Math.max(0, Math.min(1, ratio)) * dur;
      a.currentTime = time;
      setCurrentTime(time);
      paint(time, dur);
    },
    [total, paint],
  );

  const ratioFromEvent = (e: React.PointerEvent) => {
    const rect = trackRef.current!.getBoundingClientRect();
    return Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width));
  };

  // Pointer events: chuột, cảm ứng và bút đều kéo tua được
  const onPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    draggingRef.current = true;
    e.currentTarget.setPointerCapture(e.pointerId);
    seekTo(ratioFromEvent(e));
  };
  const onPointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const r = ratioFromEvent(e);
    if (e.pointerType === 'mouse') setHover(r);
    if (draggingRef.current) seekTo(r);
  };
  const endDrag = () => {
    draggingRef.current = false;
  };

  const skip = (secs: number) => {
    const a = audioRef.current;
    if (!a) return;
    const dur = a.duration || total;
    seekTo(dur ? (a.currentTime + secs) / dur : 0);
  };

  const onKeyDown = (e: React.KeyboardEvent) => {
    const keys: Record<string, () => void> = {
      ArrowRight: () => skip(5),
      ArrowLeft: () => skip(-5),
      PageUp: () => skip(30),
      PageDown: () => skip(-30),
      Home: () => seekTo(0),
      End: () => seekTo(1),
    };
    if (keys[e.key]) {
      e.preventDefault();
      keys[e.key]();
    }
  };

  const changeSpeed = () => {
    const next = SPEEDS[(SPEEDS.indexOf(speed) + 1) % SPEEDS.length];
    setSpeed(next);
    if (audioRef.current) audioRef.current.playbackRate = next;
  };

  const toggleMute = () => {
    const a = audioRef.current;
    if (!a) return;
    a.muted = !a.muted;
    setIsMuted(a.muted);
  };

  if (!audioUrl) {
    return (
      <div className="rounded-2xl border border-dashed border-amber-300 bg-amber-50/70 p-4 text-center text-xs text-amber-800 dark:border-amber-900/40 dark:bg-amber-950/20 dark:text-amber-300">
        <p className="flex items-center justify-center gap-1.5 font-medium">
          <Headphones className="size-4 text-amber-600" aria-hidden="true" />
          {t('no_audio')}
        </p>
      </div>
    );
  }

  return (
    <div className="rounded-2xl border border-slate-200 bg-white/95 p-4 shadow-sm dark:border-stone-800 dark:bg-stone-900/95">
      <audio
        ref={audioRef}
        src={audioUrl}
        preload="metadata"
        onPlay={() => {
          setIsPlaying(true);
          window.dispatchEvent(new CustomEvent(PLAY_EVENT, { detail: playerId }));
          if ('mediaSession' in navigator) {
            navigator.mediaSession.metadata = new MediaMetadata({ title, artist: voiceName || 'Hà Tĩnh Travel' });
          }
        }}
        onPause={() => setIsPlaying(false)}
        onEnded={() => {
          setIsPlaying(false);
          paint(1, 1);
        }}
        // Đổi file (src mới) → trình duyệt phát "emptied": đưa trạng thái về đầu
        onEmptied={() => {
          setIsPlaying(false);
          setIsBuffering(false);
          setCurrentTime(0);
          setTotal(duration || 0);
          paint(0, 1);
        }}
        onWaiting={() => setIsBuffering(true)}
        onPlaying={() => setIsBuffering(false)}
        onCanPlay={(e) => {
          setIsBuffering(false);
          if (resumeOnLoadRef.current) {
            resumeOnLoadRef.current = false;
            e.currentTarget.playbackRate = speed;
            e.currentTarget.play().catch(() => setIsPlaying(false));
          }
        }}
        onTimeUpdate={(e) => !draggingRef.current && setCurrentTime(e.currentTarget.currentTime)}
        onLoadedMetadata={(e) => Number.isFinite(e.currentTarget.duration) && setTotal(e.currentTarget.duration)}
      />

      <div className="flex items-center justify-between gap-3 border-b border-slate-100 pb-3 dark:border-stone-800">
        <div className="min-w-0 flex-1">
          <p className="flex items-center gap-1.5 truncate text-[11px] font-bold uppercase tracking-wider text-orange-600 dark:text-amber-400">
            <span className={cn('size-1.5 rounded-full bg-orange-500', isPlaying && 'animate-pulse')} aria-hidden="true" />
            {t('ai_narration')}
            {voiceName ? ` • ${voiceName}` : ''}
          </p>
          <h4 className="truncate text-sm font-semibold text-slate-800 dark:text-stone-100">{title}</h4>
        </div>
        {contentText && (
          <button
            type="button"
            aria-expanded={showTranscript}
            onClick={() => setShowTranscript((v) => !v)}
            className={cn(
              'flex shrink-0 items-center gap-1.5 rounded-lg px-2.5 py-1 text-xs font-medium transition-colors',
              showTranscript ? 'bg-orange-600 text-white' : 'bg-slate-100 text-slate-600 hover:bg-slate-200 dark:bg-stone-800 dark:text-stone-300',
            )}
          >
            <FileText className="size-3.5" aria-hidden="true" />
            {t('transcript')}
          </button>
        )}
      </div>

      {voices && voices.length > 1 && (
        <div role="radiogroup" aria-label={t('choose_voice')} className="-mx-1 mt-3 flex gap-1.5 overflow-x-auto px-1 pb-0.5">
          {voices.map((v) => {
            const active = v.id === selectedVoiceId;
            return (
              <button
                key={v.id}
                type="button"
                role="radio"
                aria-checked={active}
                onClick={() => selectVoice(v.id)}
                className={cn(
                  'flex shrink-0 items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-medium transition-colors',
                  active
                    ? 'border-orange-500 bg-orange-600 text-white shadow-sm'
                    : 'border-slate-200 bg-white text-slate-600 hover:border-orange-300 hover:text-orange-700 dark:border-stone-700 dark:bg-stone-800 dark:text-stone-300',
                )}
              >
                <Headphones className="size-3.5" aria-hidden="true" />
                <span className="max-w-40 truncate">{v.label}</span>
                {v.badge && (
                  <span className={cn('rounded px-1 text-[10px] font-bold uppercase', active ? 'bg-white/20' : 'bg-slate-100 dark:bg-stone-700')}>
                    {v.badge}
                  </span>
                )}
              </button>
            );
          })}
        </div>
      )}

      {/* Thanh sóng âm: lớp xám nền + lớp cam phủ lên, cắt theo --progress */}
      <div className="mt-3.5 space-y-1.5">
        <div
          ref={trackRef}
          role="slider"
          tabIndex={0}
          aria-label={t('seek')}
          aria-valuemin={0}
          aria-valuemax={Math.round(total)}
          aria-valuenow={Math.round(currentTime)}
          aria-valuetext={`${formatTime(currentTime)} / ${formatTime(total)}`}
          onPointerDown={onPointerDown}
          onPointerMove={onPointerMove}
          onPointerUp={endDrag}
          onPointerCancel={endDrag}
          onPointerLeave={() => setHover(null)}
          onKeyDown={onKeyDown}
          style={{ '--progress': 0 } as React.CSSProperties}
          className="group relative h-14 w-full cursor-pointer touch-none select-none rounded-xl bg-slate-50 transition-colors hover:bg-slate-100/80 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-orange-500/50 dark:bg-stone-950/60"
        >
          <WaveBars data={wave} className="bg-slate-200 group-hover:bg-slate-300 dark:bg-stone-800" />
          <div className="absolute inset-0" style={{ clipPath: 'inset(0 calc((1 - var(--progress)) * 100%) 0 0)' }}>
            <WaveBars data={wave} className="bg-linear-to-t from-orange-600 to-amber-500" />
          </div>
          {hover !== null && (
            <>
              <div className="pointer-events-none absolute inset-y-1 w-px bg-orange-400/70" style={{ left: `${hover * 100}%` }} aria-hidden="true" />
              <div
                className="pointer-events-none absolute -top-7 z-10 -translate-x-1/2 rounded bg-slate-900 px-2 py-0.5 font-mono text-[10px] font-medium text-white shadow-md dark:bg-stone-100 dark:text-stone-900"
                style={{ left: `${hover * 100}%` }}
                aria-hidden="true"
              >
                {formatTime(hover * total)}
              </div>
            </>
          )}
        </div>

        <div className="flex justify-between px-1 font-mono text-[11px] font-medium tabular-nums text-slate-500 dark:text-stone-400">
          <span>{formatTime(currentTime)}</span>
          <span>{formatTime(total)}</span>
        </div>
      </div>

      <div className="mt-2.5 flex items-center justify-between">
        <button
          type="button"
          onClick={changeSpeed}
          aria-label={t('speed', { speed })}
          className="min-w-12 rounded-lg border border-orange-200 bg-orange-50 px-2 py-1 text-xs font-bold tabular-nums text-orange-700 transition-colors hover:bg-orange-100 dark:border-stone-700 dark:bg-stone-800 dark:text-amber-400"
        >
          {speed}x
        </button>

        <div className="flex items-center gap-2">
          <button type="button" onClick={() => skip(-10)} aria-label={t('back_10')} className="rounded-full p-2 text-slate-600 transition-colors hover:bg-slate-100 dark:text-stone-300 dark:hover:bg-stone-800">
            <RotateCcw className="size-4" aria-hidden="true" />
          </button>
          <button
            type="button"
            onClick={togglePlay}
            aria-label={isPlaying ? t('pause') : t('play')}
            className="flex size-11 items-center justify-center rounded-full bg-linear-to-tr from-orange-600 to-amber-500 text-white shadow-md shadow-orange-500/30 transition-transform hover:scale-105 active:scale-95"
          >
            {isBuffering && isPlaying ? (
              <Loader2 className="size-5 animate-spin" aria-hidden="true" />
            ) : isPlaying ? (
              <Pause className="size-5 fill-current" aria-hidden="true" />
            ) : (
              <Play className="ml-0.5 size-5 fill-current" aria-hidden="true" />
            )}
          </button>
          <button type="button" onClick={() => skip(10)} aria-label={t('forward_10')} className="rounded-full p-2 text-slate-600 transition-colors hover:bg-slate-100 dark:text-stone-300 dark:hover:bg-stone-800">
            <RotateCw className="size-4" aria-hidden="true" />
          </button>
        </div>

        <button
          type="button"
          onClick={toggleMute}
          aria-label={isMuted ? t('unmute') : t('mute')}
          aria-pressed={isMuted}
          className="rounded-lg p-2 text-slate-500 transition-colors hover:bg-slate-100 dark:text-stone-400 dark:hover:bg-stone-800"
        >
          {isMuted ? <VolumeX className="size-4 text-red-500" aria-hidden="true" /> : <Volume2 className="size-4" aria-hidden="true" />}
        </button>
      </div>

      {showTranscript && contentText && (
        <div className="mt-3.5 max-h-48 overflow-y-auto rounded-xl border border-slate-200 bg-slate-50 p-3 text-sm leading-relaxed text-slate-700 dark:border-stone-800 dark:bg-stone-950/80 dark:text-stone-300">
          <p className="whitespace-pre-line">{contentText}</p>
        </div>
      )}
    </div>
  );
}
