'use client';

import { useState } from 'react';
import { useTranslations } from 'next-intl';
import { BadgeCheck, CheckCircle2, Loader2, ThumbsUp, Trash2 } from 'lucide-react';
import { Link } from '@/i18n/navigation';
import { cn } from '@/lib/utils';
import { useAuth } from '@/providers/auth-provider';
import { ReportDialog } from '@/components/report/report-dialog';
import { RelativeTime, RichContent, UserAvatar, api, useRequireLogin } from './shared';

export interface AnswerView {
  id: string;
  content: string;
  helpful_count: number;
  created_at: string | Date;
  is_accepted: boolean;
  author: { id: string; username: string | null; avatar: string | null; is_guide: boolean; guide_slug: string | null };
  viewer: { is_author: boolean; marked_helpful: boolean };
}

function AnswerItem({
  answer,
  canAccept,
  onAccept,
  onDeleted,
}: {
  answer: AnswerView;
  canAccept: boolean;
  onAccept: (id: string | null) => void;
  onDeleted: (id: string) => void;
}) {
  const t = useTranslations('community');
  const requireLogin = useRequireLogin();
  const [helpful, setHelpful] = useState(answer.viewer.marked_helpful);
  const [count, setCount] = useState(answer.helpful_count);
  const [busy, setBusy] = useState(false);

  const toggleHelpful = async () => {
    if (!requireLogin()) return;
    const next = !helpful;
    setHelpful(next);
    setCount((n) => n + (next ? 1 : -1));
    const res = await api<{ helpful_count: number }>(`/api/community/answers/${answer.id}/helpful`, { method: next ? 'POST' : 'DELETE' });
    if (res.ok) setCount(res.data.helpful_count);
    else {
      setHelpful(!next);
      setCount((n) => n + (next ? -1 : 1));
    }
  };

  const remove = async () => {
    if (!window.confirm(t('delete_answer_confirm'))) return;
    setBusy(true);
    const res = await api(`/api/community/answers/${answer.id}`, { method: 'DELETE' });
    setBusy(false);
    if (res.ok) onDeleted(answer.id);
  };

  return (
    <li className={cn('flex gap-3 rounded-xl p-3', answer.is_accepted && 'border border-emerald-200 bg-emerald-50/60 dark:border-emerald-900/50 dark:bg-emerald-950/20')}>
      <Link href={`/community/users/${answer.author.id}`} className="shrink-0">
        <UserAvatar src={answer.author.avatar} name={answer.author.username} size={36} />
      </Link>
      <div className="min-w-0 flex-1 space-y-1.5">
        <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-sm">
          <Link href={`/community/users/${answer.author.id}`} className="font-semibold text-slate-900 hover:underline dark:text-white">
            {answer.author.username || t('anonymous')}
          </Link>
          {answer.author.is_guide && (
            <Link href={`/guides/${answer.author.guide_slug}`} className="flex items-center gap-0.5 rounded-full bg-teal-50 px-2 py-0.5 text-[11px] font-bold text-teal-700">
              <BadgeCheck className="size-3" aria-hidden="true" />
              {t('tour_guide')}
            </Link>
          )}
          {answer.is_accepted && (
            <span className="flex items-center gap-0.5 rounded-full bg-emerald-600 px-2 py-0.5 text-[11px] font-bold text-white">
              <CheckCircle2 className="size-3" aria-hidden="true" />
              {t('best_answer')}
            </span>
          )}
          <RelativeTime date={answer.created_at} className="text-xs text-slate-500" />
        </div>
        <RichContent text={answer.content} clamp={500} className="text-sm" />
        <div className="flex flex-wrap items-center gap-3 text-xs">
          <button
            type="button"
            onClick={toggleHelpful}
            disabled={answer.viewer.is_author}
            aria-pressed={helpful}
            className={cn('flex items-center gap-1 rounded-full border px-2.5 py-1 font-semibold transition-colors disabled:opacity-60', helpful ? 'border-orange-500 bg-orange-50 text-orange-700' : 'border-slate-200 text-slate-600 hover:border-orange-300')}
          >
            <ThumbsUp className={cn('size-3.5', helpful && 'fill-current')} aria-hidden="true" />
            {t('helpful')} {count > 0 && `· ${count}`}
          </button>
          {canAccept && (
            <button type="button" onClick={() => onAccept(answer.is_accepted ? null : answer.id)} className="font-semibold text-emerald-700 hover:underline">
              {answer.is_accepted ? t('unaccept') : t('accept')}
            </button>
          )}
          {answer.viewer.is_author ? (
            <button type="button" onClick={remove} disabled={busy} className="flex items-center gap-1 text-slate-500 hover:text-red-600">
              {busy ? <Loader2 className="size-3 animate-spin" aria-hidden="true" /> : <Trash2 className="size-3" aria-hidden="true" />}
              {t('delete')}
            </button>
          ) : (
            <ReportDialog targetType="answer" targetId={answer.id} trigger="link" />
          )}
        </div>
      </div>
    </li>
  );
}

/** Danh sách câu trả lời + ô trả lời. Người hỏi chọn được câu trả lời hay nhất. */
export function AnswerThread({
  questionId,
  initialAnswers,
  isQuestionAuthor,
  onCountChange,
}: {
  questionId: string;
  initialAnswers: AnswerView[];
  isQuestionAuthor: boolean;
  onCountChange?: (n: number) => void;
}) {
  const t = useTranslations('community');
  const { user } = useAuth();
  const requireLogin = useRequireLogin();
  const [answers, setAnswers] = useState(initialAnswers);
  const [text, setText] = useState('');
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<{ type: 'error' | 'info'; text: string } | null>(null);

  const update = (next: AnswerView[]) => {
    setAnswers(next);
    onCountChange?.(next.length);
  };

  const accept = async (id: string | null) => {
    const res = await api(`/api/community/questions/${questionId}`, { method: 'PATCH', json: { accepted_answer_id: id } });
    if (!res.ok) return setMessage({ type: 'error', text: t('error_generic') });
    const marked = answers.map((a) => ({ ...a, is_accepted: a.id === id }));
    update(id ? [...marked.filter((a) => a.id === id), ...marked.filter((a) => a.id !== id)] : marked);
  };

  const submit = async () => {
    if (!requireLogin() || text.trim().length < 2) return;
    setBusy(true);
    setMessage(null);
    const res = await api<{ data: AnswerView; pending_review: boolean }>(`/api/community/questions/${questionId}/answers`, { method: 'POST', json: { content: text } });
    setBusy(false);
    if (!res.ok) {
      return setMessage({ type: 'error', text: res.status === 429 ? t('err_rate_limited') : res.data.code === 'banned' ? t('err_banned') : t('error_generic') });
    }
    setText('');
    if (res.data.pending_review) setMessage({ type: 'info', text: t('answer_pending_notice') });
    else update([...answers, res.data.data]);
  };

  return (
    <div className="space-y-3">
      {answers.length > 0 ? (
        <ul className="space-y-2">
          {answers.map((a) => (
            <AnswerItem key={a.id} answer={a} canAccept={isQuestionAuthor} onAccept={accept} onDeleted={(id) => update(answers.filter((x) => x.id !== id))} />
          ))}
        </ul>
      ) : (
        <p className="text-sm text-slate-500">{t('no_answers')}</p>
      )}

      <div className="flex gap-2.5">
        <UserAvatar src={user?.avatar} name={user?.username} size={34} />
        <div className="min-w-0 flex-1 space-y-2">
          <textarea
            value={text}
            onChange={(e) => setText(e.target.value.slice(0, 2000))}
            onFocus={() => !user && requireLogin()}
            rows={2}
            placeholder={t('answer_placeholder')}
            aria-label={t('answer_placeholder')}
            className="w-full resize-y rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm focus:border-orange-500 focus:outline-none dark:border-stone-700 dark:bg-stone-950"
          />
          {message && (
            <p role={message.type === 'error' ? 'alert' : 'status'} className={cn('text-xs', message.type === 'error' ? 'text-red-600' : 'text-amber-700')}>
              {message.text}
            </p>
          )}
          <button
            type="button"
            onClick={submit}
            disabled={busy || text.trim().length < 2}
            className="flex items-center gap-1.5 rounded-xl bg-orange-600 px-4 py-2 text-sm font-bold text-white hover:bg-orange-700 disabled:opacity-50"
          >
            {busy && <Loader2 className="size-4 animate-spin" aria-hidden="true" />}
            {t('post_answer')}
          </button>
        </div>
      </div>
    </div>
  );
}
