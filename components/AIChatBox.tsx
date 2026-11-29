'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import Image from 'next/image';
import { Bot, CalendarPlus, ExternalLink, Loader2, MapPin, MessageCircle, RotateCcw, Send, Sparkles, X } from 'lucide-react';
import { useLocale, useTranslations } from 'next-intl';
import { Turnstile, type TurnstileInstance } from '@marsidev/react-turnstile';
import { Link, useRouter } from '@/i18n/navigation';
import { cn } from '@/lib/utils';

const TURNSTILE_SITE_KEY = process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY;
const CHAT_STORAGE_KEY = 'hatinh_ai_chat_history_v3';
const MAX_STORED = 20;

interface PlaceCardData {
  id: string;
  name: string;
  image: string;
  link: string;
  price: string;
}

interface SuggestedItineraryData {
  title: string;
  total_days: number;
  places: unknown[];
}

interface Message {
  id: string;
  role: 'user' | 'ai';
  content: string;
  places?: PlaceCardData[];
  suggested_itinerary?: SuggestedItineraryData | null;
  error?: boolean;
}

const QUICK_PROMPTS = ['prompt_places', 'prompt_food', 'prompt_itinerary'] as const;

// Link trong câu trả lời AI: chỉ cho phép đường dẫn nội bộ "/..." hoặc http(s) — chặn javascript:, data:...
function safeHref(href: string): { internal: boolean; href: string } | null {
  const h = href.trim();
  if (/^\/(?!\/)/.test(h)) return { internal: true, href: h };
  try {
    const url = new URL(h);
    return url.protocol === 'http:' || url.protocol === 'https:' ? { internal: false, href: url.href } : null;
  } catch {
    return null;
  }
}

function renderContent(text: string) {
  const parts: React.ReactNode[] = [];
  const linkRe = /\[([^\]]+)\]\(([^)\s]+)\)/g;
  let last = 0;
  let m: RegExpExecArray | null;
  while ((m = linkRe.exec(text)) !== null) {
    if (m.index > last) parts.push(text.slice(last, m.index));
    const target = safeHref(m[2]);
    const cls = 'inline-flex items-center gap-0.5 font-semibold text-orange-600 underline underline-offset-2 hover:text-orange-700';
    if (!target) parts.push(m[1]);
    else if (target.internal)
      parts.push(
        <Link key={m.index} href={target.href} className={cls}>
          {m[1]}
        </Link>,
      );
    else
      parts.push(
        <a key={m.index} href={target.href} target="_blank" rel="noopener noreferrer nofollow" className={cls}>
          {m[1]}
          <ExternalLink className="inline size-3" aria-hidden="true" />
        </a>,
      );
    last = m.index + m[0].length;
  }
  if (last < text.length) parts.push(text.slice(last));
  return parts;
}

export default function AIChatBox() {
  const t = useTranslations('chat');
  const locale = useLocale();
  const router = useRouter();

  const [isOpen, setIsOpen] = useState(false);
  const [messages, setMessages] = useState<Message[]>([]);
  const [input, setInput] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [captchaToken, setCaptchaToken] = useState<string | null>(null);
  const scrollRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);
  const turnstileRef = useRef<TurnstileInstance>(null);

  // Lịch sử chat lưu cục bộ (không lưu lời chào để đổi ngôn ngữ là lời chào đổi theo)
  useEffect(() => {
    try {
      const saved = JSON.parse(localStorage.getItem(CHAT_STORAGE_KEY) || '[]');
      if (Array.isArray(saved)) setMessages(saved);
    } catch {
      // bỏ qua dữ liệu hỏng
    }
  }, []);

  const persist = (msgs: Message[]) => {
    try {
      localStorage.setItem(CHAT_STORAGE_KEY, JSON.stringify(msgs.slice(-MAX_STORED)));
    } catch {
      // localStorage bị chặn
    }
  };

  const update = (msgs: Message[]) => {
    setMessages(msgs);
    persist(msgs);
  };

  useEffect(() => {
    if (isOpen) scrollRef.current?.scrollTo({ top: scrollRef.current.scrollHeight, behavior: 'smooth' });
  }, [messages, isOpen, isLoading]);

  // Mở bằng sự kiện từ trang khác (nút "Hỏi trợ lý AI"), Esc để đóng
  useEffect(() => {
    const onOpen = (e: Event) => {
      const question = (e as CustomEvent<{ question?: string }>).detail?.question;
      setIsOpen(true);
      if (question) setInput(question);
    };
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && setIsOpen(false);
    window.addEventListener('open-ai-chat', onOpen);
    window.addEventListener('keydown', onKey);
    return () => {
      window.removeEventListener('open-ai-chat', onOpen);
      window.removeEventListener('keydown', onKey);
    };
  }, []);

  useEffect(() => {
    if (isOpen) inputRef.current?.focus();
  }, [isOpen]);

  const send = useCallback(
    async (text: string) => {
      const content = text.trim();
      if (!content || isLoading) return;
      if (TURNSTILE_SITE_KEY && !captchaToken) return;

      const userMsg: Message = { id: crypto.randomUUID(), role: 'user', content };
      const withUser = [...messages, userMsg];
      update(withUser);
      setInput('');
      setIsLoading(true);

      try {
        const res = await fetch('/api/ai-consult', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            message: content,
            // Không gửi tin lỗi cục bộ cho mô hình
            messages: withUser.filter((m) => !m.error).map((m) => ({ role: m.role, content: m.content })),
            locale,
            turnstileToken: captchaToken,
          }),
        });
        const data = await res.json();
        const reply: Message = data.success
          ? { id: crypto.randomUUID(), role: 'ai', content: data.data, places: data.places || [], suggested_itinerary: data.suggested_itinerary || null }
          : { id: crypto.randomUUID(), role: 'ai', content: t('error_reply'), error: true };
        update([...withUser, reply]);
      } catch {
        update([...withUser, { id: crypto.randomUUID(), role: 'ai', content: t('error_network'), error: true }]);
      } finally {
        setCaptchaToken(null);
        turnstileRef.current?.reset();
        setIsLoading(false);
      }
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [messages, isLoading, captchaToken, locale, t],
  );

  const saveToItinerary = (data: SuggestedItineraryData) => {
    try {
      sessionStorage.setItem('hatinh_draft_itinerary', JSON.stringify(data));
    } catch {
      // bỏ qua
    }
    setIsOpen(false);
    router.push('/itinerary/create');
  };

  const waitingCaptcha = !!TURNSTILE_SITE_KEY && !captchaToken;

  return (
    <div className="fixed bottom-20 right-4 z-50 flex flex-col items-end lg:bottom-6 lg:right-6">
      {isOpen && (
        <section
          role="dialog"
          aria-label={t('title')}
          className="fixed inset-0 flex flex-col overflow-hidden bg-white sm:static sm:mb-3 sm:h-[min(600px,calc(100dvh-120px))] sm:w-[400px] sm:rounded-2xl sm:border sm:border-slate-200 sm:shadow-2xl dark:bg-stone-900 sm:dark:border-stone-800"
        >
          <header className="flex items-center justify-between bg-linear-to-r from-orange-600 to-amber-600 p-4 text-white">
            <div className="flex items-center gap-2.5">
              <div className="flex size-9 items-center justify-center rounded-full border border-white/30 bg-white/20">
                <Sparkles className="size-5" aria-hidden="true" />
              </div>
              <div>
                <h2 className="flex items-center gap-1.5 text-sm font-bold leading-tight">
                  {t('title')}
                  <span className="size-2 rounded-full bg-emerald-400" aria-hidden="true" />
                </h2>
                <p className="text-xs text-orange-100">{t('subtitle')}</p>
              </div>
            </div>
            <div className="flex items-center gap-1">
              {messages.length > 0 && (
                <button type="button" onClick={() => update([])} aria-label={t('reset')} title={t('reset')} className="rounded-lg p-2 text-orange-100 hover:bg-white/10 hover:text-white">
                  <RotateCcw className="size-4" aria-hidden="true" />
                </button>
              )}
              <button type="button" onClick={() => setIsOpen(false)} aria-label={t('close')} className="rounded-lg p-2 text-orange-100 hover:bg-white/10 hover:text-white">
                <X className="size-5" aria-hidden="true" />
              </button>
            </div>
          </header>

          <div ref={scrollRef} className="flex-1 space-y-4 overflow-y-auto overscroll-contain bg-slate-50/60 p-4 dark:bg-stone-950/60" aria-live="polite">
            {/* Lời chào + câu hỏi gợi ý khi chưa có hội thoại */}
            <div className="flex gap-2">
              <div className="flex size-8 shrink-0 items-center justify-center rounded-full border border-orange-200 bg-orange-100">
                <Bot className="size-4 text-orange-600" aria-hidden="true" />
              </div>
              <div className="max-w-[85%] rounded-2xl rounded-tl-xs border border-slate-200/70 bg-white p-3.5 text-sm leading-relaxed text-slate-800 shadow-xs dark:border-stone-800 dark:bg-stone-900 dark:text-stone-200">
                {t('welcome')}
              </div>
            </div>
            {messages.length === 0 && (
              <div className="flex flex-wrap gap-2 pl-10">
                {QUICK_PROMPTS.map((key) => (
                  <button
                    key={key}
                    type="button"
                    disabled={waitingCaptcha}
                    onClick={() => send(t(key))}
                    className="rounded-full border border-orange-200 bg-white px-3 py-1.5 text-xs font-medium text-orange-700 hover:bg-orange-50 disabled:opacity-50 dark:border-stone-700 dark:bg-stone-900 dark:text-amber-400"
                  >
                    {t(key)}
                  </button>
                ))}
              </div>
            )}

            {messages.map((msg) => (
              <div key={msg.id} className={cn('flex gap-2', msg.role === 'user' ? 'justify-end' : 'justify-start')}>
                {msg.role === 'ai' && (
                  <div className="flex size-8 shrink-0 items-center justify-center rounded-full border border-orange-200 bg-orange-100">
                    <Bot className="size-4 text-orange-600" aria-hidden="true" />
                  </div>
                )}
                <div className="flex max-w-[85%] flex-col gap-2">
                  <div
                    className={cn(
                      'whitespace-pre-wrap break-words rounded-2xl p-3.5 text-sm leading-relaxed',
                      msg.role === 'user'
                        ? 'rounded-tr-xs bg-orange-600 text-white'
                        : msg.error
                          ? 'rounded-tl-xs border border-red-200 bg-red-50 text-red-700'
                          : 'rounded-tl-xs border border-slate-200/70 bg-white text-slate-800 shadow-xs dark:border-stone-800 dark:bg-stone-900 dark:text-stone-200',
                    )}
                  >
                    {msg.role === 'ai' ? renderContent(msg.content) : msg.content}
                  </div>

                  {msg.role === 'ai' && !!msg.places?.length && (
                    <div className="space-y-2">
                      <p className="flex items-center gap-1 text-[11px] font-bold uppercase tracking-wider text-slate-500">
                        <MapPin className="size-3 text-orange-600" aria-hidden="true" /> {t('suggested_places')}
                      </p>
                      {msg.places.map((place) => (
                        <Link
                          key={place.id}
                          href={place.link}
                          className="group flex items-center gap-3 rounded-xl border border-slate-200 bg-white p-2.5 transition-all hover:border-orange-500/60 dark:border-stone-800 dark:bg-stone-900"
                        >
                          <div className="relative size-12 shrink-0 overflow-hidden rounded-lg bg-orange-100">
                            {place.image && <Image src={place.image} alt="" fill sizes="48px" className="object-cover" />}
                          </div>
                          <div className="min-w-0 flex-1">
                            <h3 className="truncate text-xs font-bold text-slate-900 group-hover:text-orange-600 dark:text-white">{place.name}</h3>
                            {place.price && <p className="text-[11px] font-semibold text-orange-600">{place.price}</p>}
                          </div>
                        </Link>
                      ))}
                    </div>
                  )}

                  {msg.role === 'ai' && msg.suggested_itinerary && (
                    <button
                      type="button"
                      onClick={() => saveToItinerary(msg.suggested_itinerary!)}
                      className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-linear-to-r from-orange-600 to-amber-600 px-3 py-2 text-xs font-bold text-white shadow-sm hover:from-orange-700 hover:to-amber-700"
                    >
                      <CalendarPlus className="size-3.5" aria-hidden="true" />
                      {t('save_itinerary')}
                    </button>
                  )}
                </div>
              </div>
            ))}

            {isLoading && (
              <div className="flex gap-2" role="status">
                <div className="flex size-8 shrink-0 items-center justify-center rounded-full border border-orange-200 bg-orange-100">
                  <Bot className="size-4 text-orange-600" aria-hidden="true" />
                </div>
                <div className="flex items-center gap-2 rounded-2xl rounded-tl-xs border border-slate-200 bg-white p-3.5 text-xs text-slate-700 dark:border-stone-800 dark:bg-stone-900 dark:text-stone-300">
                  <Loader2 className="size-4 animate-spin text-orange-600" aria-hidden="true" />
                  {t('thinking')}
                </div>
              </div>
            )}
          </div>

          <div className="border-t border-slate-200/80 bg-white p-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] dark:border-stone-800 dark:bg-stone-900">
            <form
              onSubmit={(e) => {
                e.preventDefault();
                send(input);
              }}
              className="flex items-end gap-2"
            >
              <textarea
                ref={inputRef}
                rows={1}
                value={input}
                maxLength={1000}
                aria-label={t('placeholder')}
                placeholder={t('placeholder')}
                onChange={(e) => setInput(e.target.value)}
                onKeyDown={(e) => {
                  // Enter gửi, Shift+Enter xuống dòng
                  if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) {
                    e.preventDefault();
                    send(input);
                  }
                }}
                className="max-h-32 min-h-11 flex-1 resize-none rounded-2xl border border-slate-200 bg-slate-50 px-4 py-3 text-sm focus:border-orange-500 focus:outline-none focus:ring-2 focus:ring-orange-500/30 dark:border-stone-700 dark:bg-stone-800 dark:text-white [field-sizing:content]"
              />
              <button
                type="submit"
                aria-label={t('send')}
                disabled={!input.trim() || isLoading || waitingCaptcha}
                className="flex size-11 shrink-0 items-center justify-center rounded-full bg-orange-600 text-white transition-colors hover:bg-orange-700 disabled:cursor-not-allowed disabled:opacity-50"
              >
                <Send className="size-4" aria-hidden="true" />
              </button>
            </form>
            {TURNSTILE_SITE_KEY && (
              <Turnstile
                ref={turnstileRef}
                siteKey={TURNSTILE_SITE_KEY}
                options={{ appearance: 'interaction-only', size: 'flexible', language: locale }}
                onSuccess={setCaptchaToken}
                onExpire={() => setCaptchaToken(null)}
                onError={() => setCaptchaToken(null)}
              />
            )}
            <p className="mt-1.5 text-center text-[10px] text-slate-400">{t('disclaimer')}</p>
          </div>
        </section>
      )}

      {!isOpen && (
        <button
          type="button"
          onClick={() => setIsOpen(true)}
          aria-label={t('open')}
          className="group flex size-14 items-center justify-center rounded-full bg-linear-to-r from-orange-600 to-amber-600 text-white shadow-2xl transition-transform hover:scale-105 focus:outline-none focus:ring-4 focus:ring-orange-500/30"
        >
          <MessageCircle className="size-7 transition-transform group-hover:rotate-12" aria-hidden="true" />
        </button>
      )}
    </div>
  );
}
