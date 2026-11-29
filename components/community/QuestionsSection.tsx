'use client';

import { useCallback, useEffect, useState } from 'react';
import { useLocale, useTranslations } from 'next-intl';
import { ChevronDown, ChevronUp, Loader2, MessageCircleQuestion, Send } from 'lucide-react';
import { Link } from '@/i18n/navigation';
import { useAuth } from '@/providers/auth-provider';
import { cn } from '@/lib/utils';
import { ReportDialog } from '@/components/report/report-dialog';
import { AnswerThread, type AnswerView } from './AnswerThread';
import { RelativeTime, UserAvatar, api, useRequireLogin } from './shared';

interface QuestionView {
  id: string;
  content: string;
  answers_count: number;
  created_at: string;
  author: { id: string; username: string | null; avatar: string | null };
  top_answer: AnswerView | null;
  viewer: { is_author: boolean };
}

interface Props {
  targetType: 'attraction' | 'service';
  targetId: string;
  targetName: string;
  className?: string;
}

/** Khối "Hỏi đáp" trên trang địa điểm / dịch vụ: hỏi, xem câu trả lời nổi bật, mở rộng để trả lời. */
export function QuestionsSection({ targetType, targetId, targetName, className }: Props) {
  const t = useTranslations('community');
  const locale = useLocale();
  const { user } = useAuth();
  const requireLogin = useRequireLogin();

  const [questions, setQuestions] = useState<QuestionView[] | null>(null);
  const [cursor, setCursor] = useState<string | null>(null);
  const [loadingMore, setLoadingMore] = useState(false);
  const [text, setText] = useState('');
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<{ type: 'error' | 'info'; text: string } | null>(null);
  const [open, setOpen] = useState<Record<string, AnswerView[] | 'loading'>>({});

  const fetchPage = useCallback(
    (next: string | null) => {
      const params = new URLSearchParams({ target_type: targetType, target_id: targetId, limit: '5', locale });
      if (next) params.set('cursor', next);
      return api<{ data: QuestionView[]; next_cursor: string | null }>(`/api/community/questions?${params}`).then((res) => {
        setLoadingMore(false);
        if (!res.ok) return setQuestions((q) => q ?? []);
        setQuestions((q) => (next && q ? [...q, ...res.data.data] : res.data.data));
        setCursor(res.data.next_cursor);
      });
    },
    [targetType, targetId, locale],
  );

  useEffect(() => {
    fetchPage(null);
  }, [fetchPage]);

  const ask = async () => {
    if (!requireLogin() || text.trim().length < 5) return;
    setBusy(true);
    setMessage(null);
    const res = await api<{ data: QuestionView; pending_review: boolean }>('/api/community/questions', {
      method: 'POST',
      json: { target_type: targetType, target_id: targetId, content: text },
    });
    setBusy(false);
    if (!res.ok) {
      return setMessage({ type: 'error', text: res.status === 429 ? t('err_rate_limited') : res.data.code === 'banned' ? t('err_banned') : t('error_generic') });
    }
    setText('');
    if (res.data.pending_review) setMessage({ type: 'info', text: t('question_pending_notice') });
    else {
      setQuestions((q) => [{ ...res.data.data, created_at: String(res.data.data.created_at) }, ...(q || [])]);
      setMessage({ type: 'info', text: t('question_posted') });
    }
  };

  const toggle = async (q: QuestionView) => {
    if (open[q.id]) {
      setOpen((o) => {
        const next = { ...o };
        delete next[q.id];
        return next;
      });
      return;
    }
    setOpen((o) => ({ ...o, [q.id]: 'loading' }));
    const res = await api<{ data: { answers: AnswerView[] } }>(`/api/community/questions/${q.id}?locale=${locale}`);
    setOpen((o) => ({ ...o, [q.id]: res.ok ? res.data.data.answers : [] }));
  };

  return (
    <section className={cn('mx-auto max-w-[1200px] px-4 py-10 sm:px-6', className)} aria-labelledby={`qa-${targetId}`}>
      <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6 dark:border-stone-800 dark:bg-stone-900">
        <h2 id={`qa-${targetId}`} className="flex items-center gap-2 text-xl font-bold text-slate-900 dark:text-white">
          <MessageCircleQuestion className="size-6 text-orange-600" aria-hidden="true" />
          {t('qa_title')}
        </h2>
        <p className="mt-1 text-sm text-slate-500">{t('qa_desc', { name: targetName })}</p>

        <div className="mt-4 flex gap-2.5">
          <UserAvatar src={user?.avatar} name={user?.username} size={38} />
          <div className="min-w-0 flex-1 space-y-2">
            <div className="flex items-end gap-2 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 focus-within:border-orange-500 focus-within:bg-white dark:border-stone-700 dark:bg-stone-950">
              <textarea
                value={text}
                rows={2}
                onChange={(e) => setText(e.target.value.slice(0, 500))}
                onFocus={() => !user && requireLogin()}
                placeholder={t('ask_placeholder', { name: targetName })}
                aria-label={t('ask_placeholder', { name: targetName })}
                className="flex-1 resize-none bg-transparent text-sm focus:outline-none"
              />
              <button
                type="button"
                onClick={ask}
                disabled={busy || text.trim().length < 5}
                className="flex items-center gap-1.5 rounded-lg bg-orange-600 px-3 py-1.5 text-xs font-bold text-white hover:bg-orange-700 disabled:opacity-50"
              >
                {busy ? <Loader2 className="size-3.5 animate-spin" aria-hidden="true" /> : <Send className="size-3.5" aria-hidden="true" />}
                {t('ask')}
              </button>
            </div>
            {message && (
              <p role={message.type === 'error' ? 'alert' : 'status'} className={cn('text-xs', message.type === 'error' ? 'text-red-600' : 'text-emerald-700')}>
                {message.text}
              </p>
            )}
          </div>
        </div>

        <div className="mt-5">
          {questions === null ? (
            <div className="flex justify-center py-6" role="status">
              <Loader2 className="size-6 animate-spin text-orange-600" aria-label={t('loading')} />
            </div>
          ) : questions.length === 0 ? (
            <p className="rounded-xl bg-slate-50 p-5 text-center text-sm text-slate-500 dark:bg-stone-950">{t('qa_empty')}</p>
          ) : (
            <ul className="divide-y divide-slate-100 dark:divide-stone-800">
              {questions.map((q) => {
                const thread = open[q.id];
                return (
                  <li key={q.id} className="space-y-3 py-4">
                    <div className="flex gap-3">
                      <span className="flex size-8 shrink-0 items-center justify-center rounded-full bg-orange-100 text-sm font-bold text-orange-700">{t('q_letter')}</span>
                      <div className="min-w-0 flex-1">
                        <Link href={`/community/questions/${q.id}`} className="font-semibold text-slate-900 hover:text-orange-700 dark:text-white">
                          {q.content}
                        </Link>
                        <p className="mt-0.5 flex flex-wrap items-center gap-x-2 text-xs text-slate-500">
                          <span>{q.author.username || t('anonymous')}</span>·<RelativeTime date={q.created_at} />
                          {!q.viewer.is_author && <ReportDialog targetType="question" targetId={q.id} trigger="link" />}
                        </p>
                      </div>
                    </div>

                    {!thread && q.top_answer && (
                      <div className="ml-11 rounded-xl bg-slate-50 p-3 text-sm dark:bg-stone-950">
                        <p className="mb-1 text-xs font-semibold text-slate-500">
                          {q.top_answer.is_accepted ? t('best_answer') : t('top_answer')} · {q.top_answer.author.username || t('anonymous')}
                          {q.top_answer.author.is_guide && ` · ${t('tour_guide')}`}
                        </p>
                        <p className="line-clamp-3 text-slate-700 dark:text-stone-300">{q.top_answer.content}</p>
                      </div>
                    )}

                    <div className="ml-11">
                      <button type="button" onClick={() => toggle(q)} aria-expanded={!!thread} className="flex items-center gap-1 text-sm font-semibold text-orange-700 hover:underline">
                        {thread ? <ChevronUp className="size-4" aria-hidden="true" /> : <ChevronDown className="size-4" aria-hidden="true" />}
                        {thread ? t('hide_answers') : q.answers_count > 0 ? t('view_answers', { count: q.answers_count }) : t('be_first_to_answer')}
                      </button>
                      {thread === 'loading' && <Loader2 className="mt-3 size-5 animate-spin text-orange-600" aria-label={t('loading')} />}
                      {Array.isArray(thread) && (
                        <div className="mt-3">
                          <AnswerThread
                            questionId={q.id}
                            initialAnswers={thread}
                            isQuestionAuthor={q.viewer.is_author}
                            onCountChange={(n) => setQuestions((list) => list?.map((x) => (x.id === q.id ? { ...x, answers_count: n } : x)) ?? null)}
                          />
                        </div>
                      )}
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
          {cursor && (
            <button
              type="button"
              disabled={loadingMore}
              onClick={() => {
                setLoadingMore(true);
                fetchPage(cursor);
              }}
              className="mt-2 w-full rounded-lg py-2 text-sm font-semibold text-slate-600 hover:bg-slate-50 disabled:opacity-60 dark:text-stone-300 dark:hover:bg-stone-800"
            >
              {t('load_more_questions')}
            </button>
          )}
        </div>
      </div>
    </section>
  );
}
