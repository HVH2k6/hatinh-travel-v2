'use client';

import { use, useCallback, useEffect, useRef, useState } from 'react';
import Image from 'next/image';
import { useFormatter, useLocale, useTranslations } from 'next-intl';
import { ArrowRight, Check, Clock, Loader2, Mic, Search, X } from 'lucide-react';
import { Link } from '@/i18n/navigation';
import { cn } from '@/lib/utils';

type ResultType = 'attraction' | 'specialty' | 'art' | 'event' | 'shop' | 'product';

interface SearchResult {
  id: string;
  name: string;
  slug: string;
  description: string;
  image: string;
  views: number;
  type: ResultType;
  link: string;
}

interface SuggestionItem {
  id: string;
  name: string;
  type: string;
  image: string;
  link: string;
}

const ALL_TYPES: ResultType[] = ['attraction', 'specialty', 'art', 'event', 'shop', 'product'];
const RECENT_KEY = 'hatinh_recent_searches';
const PAGE_SIZE = 12;
const FALLBACK_IMG = 'https://images.unsplash.com/photo-1506744038136-46273834b3fb?q=80&w=600';

const TYPE_COLOR: Record<string, string> = {
  attraction: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  specialty: 'bg-amber-50 text-amber-700 border-amber-200',
  art: 'bg-purple-50 text-purple-700 border-purple-200',
  event: 'bg-rose-50 text-rose-700 border-rose-200',
  shop: 'bg-blue-50 text-blue-700 border-blue-200',
  product: 'bg-teal-50 text-teal-700 border-teal-200',
};

const SPEECH_LANG: Record<string, string> = {
  vi: 'vi-VN', en: 'en-US', fr: 'fr-FR', de: 'de-DE', ru: 'ru-RU', zh: 'zh-CN', ja: 'ja-JP', ko: 'ko-KR', th: 'th-TH',
};

const stripHtml = (s: string) => s.replace(/<[^>]*>/g, '');

function readRecent(): string[] {
  try {
    return JSON.parse(localStorage.getItem(RECENT_KEY) || '[]');
  } catch {
    return [];
  }
}
function writeRecent(list: string[]) {
  try {
    if (list.length) localStorage.setItem(RECENT_KEY, JSON.stringify(list));
    else localStorage.removeItem(RECENT_KEY);
  } catch {
    // localStorage bị chặn (chế độ riêng tư) → chỉ giữ trong bộ nhớ
  }
}

export default function SearchPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const t = useTranslations('search');
  const locale = useLocale();
  const format = useFormatter();

  const params = use(searchParams);
  const [query, setQuery] = useState(typeof params.q === 'string' ? params.q : '');
  const [types, setTypes] = useState<ResultType[]>(() => {
    const raw = typeof params.types === 'string' ? params.types.split(',') : [];
    const valid = raw.filter((x): x is ResultType => ALL_TYPES.includes(x as ResultType));
    return valid.length ? valid : ALL_TYPES;
  });
  const [sort, setSort] = useState(params.sort === 'views_desc' ? 'views_desc' : 'latest');

  const [results, setResults] = useState<SearchResult[]>([]);
  const [total, setTotal] = useState<number | null>(null);
  const [page, setPage] = useState(1);
  const [hasMore, setHasMore] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(false);
  const searchAbort = useRef<AbortController | null>(null);

  const [suggestions, setSuggestions] = useState<SuggestionItem[]>([]);
  const [showSuggestions, setShowSuggestions] = useState(false);
  const [activeSuggestion, setActiveSuggestion] = useState(-1);
  const [isSuggesting, setIsSuggesting] = useState(false);
  const boxRef = useRef<HTMLDivElement>(null);

  const [recent, setRecent] = useState<string[]>([]);
  const [voiceSupported, setVoiceSupported] = useState(false);
  const [isListening, setIsListening] = useState(false);
  const recognitionRef = useRef<{ start: () => void; stop: () => void } | null>(null);

  useEffect(() => setRecent(readRecent()), []);

  const saveRecent = useCallback((text: string) => {
    const term = text.trim();
    if (!term) return;
    setRecent((prev) => {
      const next = [term, ...prev.filter((s) => s.toLowerCase() !== term.toLowerCase())].slice(0, 8);
      writeRecent(next);
      return next;
    });
  }, []);

  const removeRecent = (term: string) =>
    setRecent((prev) => {
      const next = prev.filter((s) => s !== term);
      writeRecent(next);
      return next;
    });

  // Gọi API tìm kiếm; huỷ request cũ để kết quả chậm không ghi đè kết quả mới
  const fetchResults = useCallback(
    async (q: string, nextPage: number) => {
      searchAbort.current?.abort();
      if (types.length === 0) {
        setResults([]);
        setTotal(0);
        setHasMore(false);
        return;
      }
      const controller = new AbortController();
      searchAbort.current = controller;

      const sp = new URLSearchParams({ types: types.join(','), sort, page: String(nextPage), limit: String(PAGE_SIZE), lang: locale });
      if (q.trim()) sp.set('q', q.trim());

      // Đồng bộ bộ lọc lên URL để chia sẻ / quay lại được
      const urlParams = new URLSearchParams();
      if (q.trim()) urlParams.set('q', q.trim());
      if (types.length < ALL_TYPES.length) urlParams.set('types', types.join(','));
      if (sort !== 'latest') urlParams.set('sort', sort);
      const qs = urlParams.toString();
      window.history.replaceState(null, '', `${window.location.pathname}${qs ? `?${qs}` : ''}`);

      setLoading(true);
      setError(false);
      try {
        const res = await fetch(`/api/search?${sp}`, { signal: controller.signal });
        if (!res.ok) throw new Error(String(res.status));
        const data = await res.json();
        setResults((prev) => (nextPage === 1 ? data.data || [] : [...prev, ...(data.data || [])]));
        setTotal(typeof data.total === 'number' ? data.total : null);
        setHasMore(nextPage < (data.last_page || 1));
        setPage(nextPage);
      } catch (e) {
        if ((e as Error).name !== 'AbortError') setError(true);
      } finally {
        if (searchAbort.current === controller) setLoading(false);
      }
    },
    [types, sort, locale],
  );

  // Bộ lọc đổi → tìm lại từ trang 1
  useEffect(() => {
    fetchResults(query, 1);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [types, sort]);

  const runSearch = useCallback(
    (term: string) => {
      setQuery(term);
      setShowSuggestions(false);
      saveRecent(term);
      fetchResults(term, 1);
    },
    [fetchResults, saveRecent],
  );

  // Gợi ý khi gõ (debounce 250ms, huỷ request cũ)
  useEffect(() => {
    const q = query.trim();
    if (q.length < 2) {
      setSuggestions([]);
      return;
    }
    const controller = new AbortController();
    const timer = setTimeout(async () => {
      setIsSuggesting(true);
      try {
        const res = await fetch(`/api/search/suggestions?q=${encodeURIComponent(q)}&lang=${locale}`, { signal: controller.signal });
        const data = await res.json();
        setSuggestions(data.success ? data.data || [] : []);
        setActiveSuggestion(-1);
      } catch {
        // bị huỷ hoặc lỗi mạng → giữ gợi ý cũ
      } finally {
        setIsSuggesting(false);
      }
    }, 250);
    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [query, locale]);

  // Đóng gợi ý khi bấm ra ngoài
  useEffect(() => {
    const onDown = (e: PointerEvent) => {
      if (boxRef.current && !boxRef.current.contains(e.target as Node)) setShowSuggestions(false);
    };
    document.addEventListener('pointerdown', onDown);
    return () => document.removeEventListener('pointerdown', onDown);
  }, []);

  // Web Speech API — ẩn nút nếu trình duyệt không hỗ trợ
  useEffect(() => {
    const w = window as unknown as { SpeechRecognition?: new () => any; webkitSpeechRecognition?: new () => any };
    const SR = w.SpeechRecognition || w.webkitSpeechRecognition;
    if (!SR) return;
    setVoiceSupported(true);
    const rec = new SR();
    rec.continuous = false;
    rec.interimResults = false;
    rec.lang = SPEECH_LANG[locale] || locale;
    rec.onresult = (event: any) => {
      const transcript = event.results?.[0]?.[0]?.transcript;
      if (transcript) runSearch(transcript);
    };
    rec.onerror = () => setIsListening(false);
    rec.onend = () => setIsListening(false);
    recognitionRef.current = rec;
    return () => rec.abort?.();
  }, [locale, runSearch]);

  const toggleVoice = () => {
    const rec = recognitionRef.current;
    if (!rec) return;
    if (isListening) {
      rec.stop();
      setIsListening(false);
    } else {
      try {
        rec.start();
        setIsListening(true);
      } catch {
        setIsListening(false);
      }
    }
  };

  const onInputKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (!showSuggestions || suggestions.length === 0) return;
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setActiveSuggestion((i) => (i + 1) % suggestions.length);
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setActiveSuggestion((i) => (i <= 0 ? suggestions.length - 1 : i - 1));
    } else if (e.key === 'Escape') {
      setShowSuggestions(false);
    } else if (e.key === 'Enter' && activeSuggestion >= 0) {
      e.preventDefault();
      document.getElementById(`suggestion-${activeSuggestion}`)?.click();
    }
  };

  const toggleType = (type: ResultType) =>
    setTypes((prev) => (prev.includes(type) ? prev.filter((x) => x !== type) : [...prev, type]));

  const typeLabel = (type: string) => (t.has(`type_${type}`) ? t(`type_${type}`) : type);
  const suggestionsOpen = showSuggestions && suggestions.length > 0;

  return (
    <div className="min-h-screen bg-slate-50 pb-16 dark:bg-stone-950">
      <div className="mx-auto max-w-[1200px] px-4 py-8 sm:px-6">
        <h1 className="text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl dark:text-white">{t('page_title')}</h1>
        <p className="mt-1 text-sm text-slate-600 dark:text-stone-400">{t('page_desc')}</p>

        {/* Ô tìm kiếm + gợi ý */}
        <div ref={boxRef} className="relative mt-6">
          <form
            role="search"
            onSubmit={(e) => {
              e.preventDefault();
              runSearch(query);
            }}
            className="flex items-center gap-2 rounded-2xl border border-slate-200 bg-white p-2 shadow-sm dark:border-stone-800 dark:bg-stone-900"
          >
            <Search className="ml-2 size-5 shrink-0 text-slate-400" aria-hidden="true" />
            <input
              type="search"
              role="combobox"
              aria-expanded={suggestionsOpen}
              aria-controls="search-suggestions"
              aria-activedescendant={activeSuggestion >= 0 ? `suggestion-${activeSuggestion}` : undefined}
              aria-label={t('placeholder')}
              placeholder={t('placeholder')}
              value={query}
              onChange={(e) => {
                setQuery(e.target.value);
                setShowSuggestions(true);
              }}
              onFocus={() => setShowSuggestions(true)}
              onKeyDown={onInputKeyDown}
              className="h-11 min-w-0 flex-1 bg-transparent text-base text-slate-900 placeholder:text-slate-400 focus:outline-none dark:text-white [&::-webkit-search-cancel-button]:hidden"
            />
            {query && (
              <button type="button" aria-label={t('clear')} onClick={() => setQuery('')} className="rounded-md p-1.5 text-slate-400 hover:text-slate-600">
                <X className="size-4" aria-hidden="true" />
              </button>
            )}
            {voiceSupported && (
              <button
                type="button"
                onClick={toggleVoice}
                aria-pressed={isListening}
                aria-label={isListening ? t('voice_stop') : t('voice_start')}
                className={cn(
                  'flex size-11 shrink-0 items-center justify-center rounded-xl border transition-colors',
                  isListening ? 'animate-pulse border-rose-300 bg-rose-50 text-rose-600' : 'border-slate-200 text-slate-600 hover:bg-orange-50 hover:text-orange-600 dark:border-stone-700',
                )}
              >
                <Mic className="size-5" aria-hidden="true" />
              </button>
            )}
            <button type="submit" className="flex h-11 shrink-0 items-center gap-2 rounded-xl bg-orange-600 px-4 font-bold text-white transition-colors hover:bg-orange-700 sm:px-6">
              <Search className="size-4 sm:hidden" aria-hidden="true" />
              <span className="hidden sm:inline">{t('button')}</span>
            </button>
          </form>

          {isListening && (
            <p role="status" className="mt-2 flex items-center gap-2 rounded-xl border border-rose-200 bg-rose-50 p-3 text-sm text-rose-700">
              <Mic className="size-4" aria-hidden="true" />
              {t('listening')}
            </p>
          )}

          {suggestionsOpen && (
            <div className="absolute inset-x-0 top-full z-30 mt-2 overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xl dark:border-stone-800 dark:bg-stone-900">
              <div className="flex items-center justify-between border-b border-slate-100 bg-slate-50 px-3 py-2 text-xs font-semibold text-slate-500 dark:border-stone-800 dark:bg-stone-950">
                {t('suggestions')}
                {isSuggesting && <Loader2 className="size-3 animate-spin text-orange-600" aria-hidden="true" />}
              </div>
              <ul id="search-suggestions" role="listbox" className="max-h-80 divide-y divide-slate-100 overflow-y-auto dark:divide-stone-800">
                {suggestions.map((s, i) => (
                  <li key={`${s.type}-${s.id}`} role="option" aria-selected={i === activeSuggestion}>
                    <Link
                      id={`suggestion-${i}`}
                      href={s.link}
                      onClick={() => {
                        saveRecent(s.name);
                        setShowSuggestions(false);
                      }}
                      className={cn('group flex items-center gap-3 p-3 transition-colors hover:bg-orange-50/60 dark:hover:bg-stone-800', i === activeSuggestion && 'bg-orange-50/60 dark:bg-stone-800')}
                    >
                      <div className="relative size-11 shrink-0 overflow-hidden rounded-lg bg-orange-100">
                        {s.image && <Image src={s.image} alt="" fill sizes="44px" className="object-cover" />}
                      </div>
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-sm font-semibold text-slate-800 group-hover:text-orange-600 dark:text-stone-100">{s.name}</p>
                        <span className="text-xs text-slate-500">{typeLabel(s.type)}</span>
                      </div>
                      <ArrowRight className="size-4 text-slate-400 transition-transform group-hover:translate-x-0.5 group-hover:text-orange-600" aria-hidden="true" />
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>

        {recent.length > 0 && (
          <div className="mt-3 flex flex-wrap items-center gap-2 text-xs">
            <span className="flex items-center gap-1 font-semibold text-slate-500">
              <Clock className="size-3.5" aria-hidden="true" /> {t('recent')}
            </span>
            {recent.map((term) => (
              <span key={term} className="inline-flex items-center rounded-full border border-slate-200 bg-white text-slate-700 dark:border-stone-700 dark:bg-stone-900 dark:text-stone-300">
                <button type="button" onClick={() => runSearch(term)} className="py-1 pl-3 pr-1 hover:text-orange-600">
                  {term}
                </button>
                <button type="button" aria-label={t('remove_recent', { term })} onClick={() => removeRecent(term)} className="rounded-full p-1 pr-2 text-slate-400 hover:text-slate-700">
                  <X className="size-3" aria-hidden="true" />
                </button>
              </span>
            ))}
            <button
              type="button"
              onClick={() => {
                setRecent([]);
                writeRecent([]);
              }}
              className="ml-1 text-slate-400 underline hover:text-slate-600"
            >
              {t('clear_recent')}
            </button>
          </div>
        )}

        {/* Bộ lọc: chip loại + sắp xếp (một hàng, cuộn ngang trên điện thoại) */}
        <div className="mt-6 flex flex-wrap items-center gap-3 border-b border-slate-200 pb-4 dark:border-stone-800">
          <div className="-mx-4 flex flex-1 gap-2 overflow-x-auto px-4 sm:mx-0 sm:flex-wrap sm:px-0" role="group" aria-label={t('filter_type')}>
            <button
              type="button"
              aria-pressed={types.length === ALL_TYPES.length}
              onClick={() => setTypes(ALL_TYPES)}
              className={cn(
                'shrink-0 rounded-full border px-3.5 py-1.5 text-xs font-semibold transition-colors',
                types.length === ALL_TYPES.length ? 'border-slate-900 bg-slate-900 text-white' : 'border-slate-200 bg-white text-slate-600 hover:border-slate-300 dark:border-stone-700 dark:bg-stone-900',
              )}
            >
              {t('type_all')}
            </button>
            {ALL_TYPES.map((type) => {
              const on = types.includes(type);
              return (
                <button
                  key={type}
                  type="button"
                  aria-pressed={on}
                  onClick={() => toggleType(type)}
                  className={cn(
                    'flex shrink-0 items-center gap-1 rounded-full border px-3.5 py-1.5 text-xs font-semibold transition-colors',
                    on ? 'border-orange-300 bg-orange-50 text-orange-700 dark:bg-stone-800 dark:text-amber-400' : 'border-slate-200 bg-white text-slate-500 hover:border-slate-300 dark:border-stone-700 dark:bg-stone-900',
                  )}
                >
                  {on && <Check className="size-3" aria-hidden="true" />}
                  {typeLabel(type)}
                </button>
              );
            })}
          </div>
          <label className="flex items-center gap-2 text-xs text-slate-500">
            {t('sort_by')}
            <select value={sort} onChange={(e) => setSort(e.target.value)} className="h-8 rounded-lg border border-slate-200 bg-white px-2 text-xs font-semibold text-slate-700 dark:border-stone-700 dark:bg-stone-900 dark:text-stone-200">
              <option value="latest">{t('sort_latest')}</option>
              <option value="views_desc">{t('sort_views')}</option>
            </select>
          </label>
        </div>

        <p className="mt-4 min-h-5 text-sm text-slate-500" aria-live="polite">
          {!loading && total !== null && types.length > 0 && (query.trim() ? t('result_count_query', { count: total, query: query.trim() }) : t('result_count', { count: total }))}
        </p>

        {error && <p className="mt-4 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">{t('error')}</p>}

        {types.length === 0 ? (
          <p className="mt-6 rounded-2xl border border-slate-200 bg-white p-10 text-center text-sm text-slate-500">{t('choose_type_hint')}</p>
        ) : (
          <div className="mt-4 grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
            {results.map((item) => (
              <Link
                key={`${item.type}-${item.id}`}
                href={item.link}
                className="group flex h-full flex-col overflow-hidden rounded-2xl border border-slate-200/80 bg-white shadow-xs transition-all hover:-translate-y-0.5 hover:shadow-md dark:border-stone-800 dark:bg-stone-900"
              >
                <div className="relative h-44 w-full overflow-hidden bg-slate-100">
                  <Image src={item.image || FALLBACK_IMG} alt={item.name} fill sizes="(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 25vw" className="object-cover transition-transform duration-500 group-hover:scale-105" />
                  <span className={cn('absolute left-3 top-3 rounded-full border px-2.5 py-1 text-xs font-bold', TYPE_COLOR[item.type] ?? 'border-slate-200 bg-slate-50 text-slate-700')}>
                    {typeLabel(item.type)}
                  </span>
                </div>
                <div className="flex grow flex-col p-4">
                  <h2 className="mb-1.5 line-clamp-2 text-base font-bold text-slate-900 transition-colors group-hover:text-orange-600 dark:text-white">{item.name}</h2>
                  {item.description && <p className="mb-3 line-clamp-2 text-xs leading-relaxed text-slate-500">{stripHtml(item.description)}</p>}
                  <div className="mt-auto flex items-center justify-between border-t border-slate-100 pt-3 text-xs text-slate-400 dark:border-stone-800">
                    <span>{item.views > 0 ? t('views_count', { count: item.views, formatted: format.number(item.views) }) : t('new')}</span>
                    <span className="flex items-center gap-1 font-semibold text-orange-600 transition-transform group-hover:translate-x-1">
                      {t('details')} <ArrowRight className="size-3" aria-hidden="true" />
                    </span>
                  </div>
                </div>
              </Link>
            ))}
            {loading &&
              Array.from({ length: results.length ? 4 : 8 }).map((_, i) => (
                <div key={`sk-${i}`} className="h-72 animate-pulse rounded-2xl bg-white dark:bg-stone-900" aria-hidden="true" />
              ))}
          </div>
        )}

        {types.length > 0 && !loading && !error && results.length === 0 && (
          <div className="mt-4 rounded-2xl border border-slate-200 bg-white p-12 text-center dark:border-stone-800 dark:bg-stone-900">
            <div className="mx-auto mb-4 flex size-16 items-center justify-center rounded-full bg-orange-50">
              <Search className="size-8 text-orange-400" aria-hidden="true" />
            </div>
            <h2 className="mb-1 text-lg font-bold text-slate-800 dark:text-stone-200">{t('no_results')}</h2>
            <p className="mx-auto max-w-md text-sm text-slate-500">{t('no_results_hint_accent')}</p>
          </div>
        )}

        {hasMore && !loading && (
          <div className="mt-8 flex justify-center">
            <button type="button" onClick={() => fetchResults(query, page + 1)} className="rounded-xl border border-slate-300 bg-white px-8 py-2.5 text-sm font-bold text-slate-700 hover:bg-slate-50 dark:border-stone-700 dark:bg-stone-900 dark:text-stone-200">
              {t('load_more')}
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
