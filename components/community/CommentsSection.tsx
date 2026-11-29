'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { useTranslations } from 'next-intl';
import { CornerDownRight, Flag, Loader2, Pencil, Send, ThumbsUp, Trash2 } from 'lucide-react';
import { Link } from '@/i18n/navigation';
import { useAuth } from '@/providers/auth-provider';
import { cn } from '@/lib/utils';
import { ReportDialog } from '@/components/report/report-dialog';
import { ActionMenu, type MenuItem } from './reactions';
import { RelativeTime, RichContent, UserAvatar, api, useRequireLogin } from './shared';

export interface CommentView {
  id: string;
  parent_id: string | null;
  depth: number;
  content: string;
  status: string;
  likes_count: number;
  replies_count: number;
  created_at: string;
  edited: boolean;
  author: { id: string; username: string | null; avatar: string | null };
  reply_to: { id: string; username: string | null } | null;
  viewer: { is_author: boolean; liked: boolean };
}

type Page = { data: CommentView[]; total: number; next_cursor: string | null };

const MAX_LENGTH = 2000;
/** Số cấp được thụt lề; sâu hơn hiển thị thẳng hàng + "▸ Tên người được trả lời" (giống Facebook). */
const MAX_INDENT = 3;

/* ---------------------------------------------------------------- ô nhập */

function CommentInput({
  postId,
  parentId,
  placeholder,
  autoFocus,
  initial = '',
  onDone,
  onCancel,
  editId,
  compact,
}: {
  postId: string;
  parentId?: string;
  placeholder: string;
  autoFocus?: boolean;
  initial?: string;
  onDone: (c: CommentView, pending: boolean) => void;
  onCancel?: () => void;
  editId?: string;
  compact?: boolean;
}) {
  const t = useTranslations('community');
  const { user } = useAuth();
  const requireLogin = useRequireLogin();
  const [text, setText] = useState(initial);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const ref = useRef<HTMLTextAreaElement>(null);

  // Ô nhập tự giãn theo nội dung
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    el.style.height = 'auto';
    el.style.height = `${Math.min(el.scrollHeight, 200)}px`;
  }, [text]);

  useEffect(() => {
    if (autoFocus && ref.current) {
      ref.current.focus();
      const len = ref.current.value.length;
      ref.current.setSelectionRange(len, len);
    }
  }, [autoFocus]);

  const submit = async () => {
    if (!requireLogin() || !text.trim() || busy) return;
    setBusy(true);
    setError('');
    const res = editId
      ? await api<{ data: CommentView; pending_review: boolean }>(`/api/community/comments/${editId}`, { method: 'PATCH', json: { content: text } })
      : await api<{ data: CommentView; pending_review: boolean }>(`/api/community/posts/${postId}/comments`, { method: 'POST', json: { content: text, parent_id: parentId } });
    setBusy(false);
    if (!res.ok) {
      setError(res.status === 429 ? t('err_rate_limited') : res.data.code === 'banned' ? t('err_banned') : t('error_generic'));
      return;
    }
    setText('');
    onDone({ ...res.data.data, created_at: String(res.data.data.created_at) }, res.data.pending_review);
  };

  return (
    <div className="flex gap-2">
      {!editId && <UserAvatar src={user?.avatar} name={user?.username} size={compact ? 28 : 34} />}
      <div className="min-w-0 flex-1">
        <div className="flex items-end gap-1 rounded-2xl bg-slate-100 px-3 py-1.5 focus-within:ring-2 focus-within:ring-orange-500/30 dark:bg-stone-800">
          <textarea
            ref={ref}
            value={text}
            rows={1}
            onChange={(e) => setText(e.target.value.slice(0, MAX_LENGTH))}
            onFocus={() => !user && requireLogin()}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && !e.shiftKey) {
                e.preventDefault();
                submit();
              }
              if (e.key === 'Escape') onCancel?.();
            }}
            placeholder={placeholder}
            aria-label={placeholder}
            className="max-h-[200px] min-h-7 flex-1 resize-none bg-transparent py-1 text-sm text-slate-900 placeholder:text-slate-500 focus:outline-none dark:text-stone-100"
          />
          <button type="button" onClick={submit} disabled={busy || !text.trim()} aria-label={t('send')} className="mb-0.5 rounded-full p-1.5 text-orange-600 hover:bg-orange-100 disabled:text-slate-400 disabled:hover:bg-transparent dark:hover:bg-stone-700">
            {busy ? <Loader2 className="size-4 animate-spin" aria-hidden="true" /> : <Send className="size-4" aria-hidden="true" />}
          </button>
        </div>
        <div className="flex gap-3 px-3 pt-0.5 text-[11px] text-slate-400">
          {editId ? (
            <span>
              {t('edit_hint')}{' '}
              <button type="button" onClick={onCancel} className="font-semibold text-orange-700 hover:underline">
                {t('cancel')}
              </button>
            </span>
          ) : (
            text && <span>{t('enter_to_send')}</span>
          )}
        </div>
        {error && (
          <p role="alert" className="px-3 text-xs text-red-600">
            {error}
          </p>
        )}
      </div>
    </div>
  );
}

/* ---------------------------------------------------------------- một bình luận (đệ quy) */

function CommentNode({
  comment: initial,
  postId,
  postAuthorId,
  highlightId,
  onRemoved,
}: {
  comment: CommentView;
  postId: string;
  postAuthorId: string;
  highlightId?: string | null;
  onRemoved: (id: string) => void;
}) {
  const t = useTranslations('community');
  const { user } = useAuth();
  const requireLogin = useRequireLogin();
  const [comment, setComment] = useState(initial);
  const [liked, setLiked] = useState(initial.viewer.liked);
  const [likes, setLikes] = useState(initial.likes_count);
  const [children, setChildren] = useState<CommentView[]>([]);
  const [childCursor, setChildCursor] = useState<string | null>(null);
  const [childLoaded, setChildLoaded] = useState(0); // số trả lời đã có trên màn hình
  const [loadingChildren, setLoadingChildren] = useState(false);
  const [replying, setReplying] = useState(false);
  const [editing, setEditing] = useState(false);
  const [reportOpen, setReportOpen] = useState(false);
  const [notice, setNotice] = useState('');
  const ref = useRef<HTMLDivElement>(null);

  const pending = comment.status === 'pending_review';
  const highlighted = highlightId === comment.id;
  const canDelete = comment.viewer.is_author || user?.id === postAuthorId;
  const remaining = Math.max(0, comment.replies_count - childLoaded);

  useEffect(() => {
    if (highlighted) ref.current?.scrollIntoView({ behavior: 'smooth', block: 'center' });
  }, [highlighted]);

  const loadChildren = async () => {
    setLoadingChildren(true);
    const params = new URLSearchParams({ parent_id: comment.id, limit: '10' });
    if (childCursor) params.set('cursor', childCursor);
    const res = await api<Page>(`/api/community/posts/${postId}/comments?${params}`);
    setLoadingChildren(false);
    if (!res.ok) return;
    const fresh = res.data.data.filter((c) => !children.some((x) => x.id === c.id));
    setChildren((list) => [...list, ...fresh]);
    setChildLoaded((n) => n + fresh.length);
    setChildCursor(res.data.next_cursor);
    // Hết trang mà số đếm vẫn lệch (vd. trả lời bị xoá) → khớp lại để không còn nút "Xem thêm"
    if (!res.data.next_cursor) setComment((c) => ({ ...c, replies_count: childLoaded + fresh.length }));
  };

  const toggleLike = async () => {
    if (!requireLogin()) return;
    const next = !liked;
    setLiked(next);
    setLikes((n) => n + (next ? 1 : -1));
    const res = await api<{ likes_count: number }>(`/api/community/comments/${comment.id}/like`, { method: next ? 'POST' : 'DELETE' });
    if (res.ok) setLikes(res.data.likes_count);
    else {
      setLiked(!next);
      setLikes((n) => n + (next ? -1 : 1));
    }
  };

  const remove = async () => {
    if (!window.confirm(comment.replies_count > 0 ? t('delete_comment_thread_confirm') : t('delete_comment_confirm'))) return;
    const res = await api(`/api/community/comments/${comment.id}`, { method: 'DELETE' });
    if (res.ok) onRemoved(comment.id);
  };

  const menu: MenuItem[] = [
    ...(comment.viewer.is_author && !pending ? [{ label: t('edit'), icon: <Pencil className="size-4" aria-hidden="true" />, onSelect: () => setEditing(true) }] : []),
    ...(canDelete ? [{ label: t('delete'), icon: <Trash2 className="size-4" aria-hidden="true" />, onSelect: remove, danger: true }] : []),
    ...(!comment.viewer.is_author && !pending
      ? [{ label: t('report'), icon: <Flag className="size-4" aria-hidden="true" />, onSelect: () => requireLogin() && setReportOpen(true) }]
      : []),
  ];

  const indentChildren = comment.depth + 1 < MAX_INDENT;

  return (
    <div ref={ref} id={`comment-${comment.id}`} className="scroll-mt-28">
      <div className="group flex gap-2">
        <Link href={`/community/users/${comment.author.id}`} className="shrink-0">
          <UserAvatar src={comment.author.avatar} name={comment.author.username} size={comment.depth === 0 ? 34 : 28} />
        </Link>
        <div className="min-w-0 flex-1">
          {editing ? (
            <CommentInput
              postId={postId}
              editId={comment.id}
              initial={comment.content}
              placeholder={t('comment_placeholder')}
              autoFocus
              onCancel={() => setEditing(false)}
              onDone={(c, isPending) => {
                setComment((old) => ({ ...old, content: c.content, status: c.status, edited: true }));
                setEditing(false);
                if (isPending) setNotice(t('comment_pending_notice'));
              }}
            />
          ) : (
            <div className="flex items-center gap-1">
              <div className={cn('relative inline-block max-w-full rounded-2xl bg-slate-100 px-3 py-2 dark:bg-stone-800', highlighted && 'ring-2 ring-orange-400')}>
                <Link href={`/community/users/${comment.author.id}`} className="text-[13px] font-semibold text-slate-900 hover:underline dark:text-white">
                  {comment.author.username || t('anonymous')}
                </Link>
                {comment.depth >= MAX_INDENT && comment.reply_to && (
                  <span className="ml-1 text-[13px] text-slate-500">▸ {comment.reply_to.username || t('anonymous')}</span>
                )}
                <RichContent text={comment.content} clamp={400} className="text-sm" />
                {likes > 0 && (
                  <span className="absolute -bottom-2.5 right-1 flex items-center gap-0.5 rounded-full bg-white px-1.5 py-0.5 text-[11px] font-semibold text-slate-600 shadow ring-1 ring-slate-100 dark:bg-stone-900 dark:text-stone-300 dark:ring-stone-700">
                    <span className="flex size-3.5 items-center justify-center rounded-full bg-blue-600 text-white">
                      <ThumbsUp className="size-2 fill-current" aria-hidden="true" />
                    </span>
                    {likes}
                  </span>
                )}
              </div>
              <ActionMenu items={menu} label={t('more_actions')} size="sm" className="sm:opacity-0 sm:group-hover:opacity-100 sm:focus-within:opacity-100" />
            </div>
          )}

          {!editing && (
            <div className="mt-1 flex flex-wrap items-center gap-x-3 px-3 text-xs font-semibold text-slate-500">
              <RelativeTime date={comment.created_at} className="font-normal" />
              {pending ? (
                <span className="text-amber-700">{t('comment_pending')}</span>
              ) : (
                <>
                  <button type="button" onClick={toggleLike} className={cn('hover:underline', liked && 'text-blue-600')}>
                    {t('like')}
                  </button>
                  <button type="button" onClick={() => requireLogin() && setReplying(true)} className="hover:underline">
                    {t('reply')}
                  </button>
                </>
              )}
              {comment.edited && <span className="font-normal">{t('edited')}</span>}
            </div>
          )}
          {notice && <p className="px-3 pt-1 text-xs text-amber-700">{notice}</p>}
        </div>
      </div>

      {/* Nhánh trả lời (đệ quy) */}
      {(children.length > 0 || remaining > 0 || replying) && (
        <div className={cn('mt-2 space-y-3', indentChildren && 'ml-[18px] border-l-2 border-slate-100 pl-4 dark:border-stone-800')}>
          {children.map((c) => (
            <CommentNode
              key={c.id}
              comment={c}
              postId={postId}
              postAuthorId={postAuthorId}
              highlightId={highlightId}
              onRemoved={(id) => {
                setChildren((list) => list.filter((x) => x.id !== id));
                setChildLoaded((n) => Math.max(0, n - 1));
                setComment((cm) => ({ ...cm, replies_count: Math.max(0, cm.replies_count - 1) }));
              }}
            />
          ))}
          {remaining > 0 && (
            <button type="button" onClick={loadChildren} disabled={loadingChildren} className="flex items-center gap-1.5 text-[13px] font-semibold text-slate-600 hover:underline dark:text-stone-300">
              {loadingChildren ? <Loader2 className="size-3.5 animate-spin" aria-hidden="true" /> : <CornerDownRight className="size-3.5" aria-hidden="true" />}
              {childLoaded === 0 ? t('view_replies', { count: remaining }) : t('view_more_replies', { count: remaining })}
            </button>
          )}
          {replying && (
            <CommentInput
              postId={postId}
              parentId={comment.id}
              compact
              autoFocus
              placeholder={t('reply_placeholder', { name: comment.author.username || t('anonymous') })}
              onCancel={() => setReplying(false)}
              onDone={(c, isPending) => {
                setReplying(false);
                if (isPending) setNotice(t('comment_pending_notice'));
                setChildren((list) => [...list, c]);
                setChildLoaded((n) => n + 1);
                setComment((cm) => ({ ...cm, replies_count: cm.replies_count + 1 }));
              }}
            />
          )}
        </div>
      )}

      <ReportDialog targetType="comment" targetId={comment.id} trigger="none" open={reportOpen} onOpenChange={setReportOpen} />
    </div>
  );
}

/* ---------------------------------------------------------------- toàn bộ bình luận của bài */

interface Props {
  postId: string;
  postAuthorId: string;
  initialCount: number;
  /** Đặt con trỏ vào ô bình luận ngay (bấm "Bình luận" trên bảng tin) */
  autoFocus?: boolean;
  /** Bình luận cần làm nổi bật (link thông báo ?comment=…) */
  highlightId?: string | null;
  onCountChange?: (n: number) => void;
}

export function CommentThread({ postId, postAuthorId, initialCount, autoFocus, highlightId, onCountChange }: Props) {
  const t = useTranslations('community');
  const [sort, setSort] = useState<'top' | 'newest' | 'oldest'>('top');
  const [roots, setRoots] = useState<CommentView[] | null>(null);
  const [cursor, setCursor] = useState<string | null>(null);
  const [total, setTotal] = useState(initialCount);
  const [loadingMore, setLoadingMore] = useState(false);
  const [notice, setNotice] = useState('');

  const fetchPage = useCallback(
    (next: string | null, forSort: string) => {
      const params = new URLSearchParams({ sort: forSort, limit: '15' });
      if (next) params.set('cursor', next);
      return api<Page>(`/api/community/posts/${postId}/comments?${params}`).then((res) => {
        setLoadingMore(false);
        if (!res.ok) return setRoots((r) => r ?? []);
        setRoots((r) => (next && r ? [...r, ...res.data.data.filter((c) => !r.some((x) => x.id === c.id))] : res.data.data));
        setCursor(res.data.next_cursor);
      });
    },
    [postId],
  );

  useEffect(() => {
    fetchPage(null, sort);
  }, [fetchPage, sort]);

  const changeTotal = (d: number) => {
    const next = Math.max(0, total + d);
    setTotal(next);
    onCountChange?.(next);
  };

  return (
    <div className="space-y-3">
      {roots && roots.length > 1 && (
        <div className="flex justify-end">
          <label className="flex items-center gap-1.5 text-xs font-semibold text-slate-500">
            <span className="sr-only">{t('sort_comments')}</span>
            <select
              value={sort}
              onChange={(e) => {
                setRoots(null);
                setSort(e.target.value as typeof sort);
              }}
              className="rounded-lg bg-transparent px-1 py-0.5 font-semibold text-slate-700 hover:bg-slate-100 focus:outline-none dark:text-stone-200 dark:hover:bg-stone-800"
            >
              <option value="top">{t('sort_top')}</option>
              <option value="newest">{t('sort_newest')}</option>
              <option value="oldest">{t('sort_oldest')}</option>
            </select>
          </label>
        </div>
      )}

      {roots === null ? (
        <div className="flex justify-center py-3" role="status">
          <Loader2 className="size-5 animate-spin text-orange-600" aria-label={t('loading')} />
        </div>
      ) : (
        <div className="space-y-3">
          {roots.map((c) => (
            <CommentNode
              key={c.id}
              comment={c}
              postId={postId}
              postAuthorId={postAuthorId}
              highlightId={highlightId}
              onRemoved={(id) => {
                setRoots((list) => list?.filter((x) => x.id !== id) ?? null);
                changeTotal(-1);
              }}
            />
          ))}
          {cursor && (
            <button
              type="button"
              disabled={loadingMore}
              onClick={() => {
                setLoadingMore(true);
                fetchPage(cursor, sort);
              }}
              className="flex items-center gap-1.5 text-sm font-semibold text-slate-600 hover:underline dark:text-stone-300"
            >
              {loadingMore && <Loader2 className="size-4 animate-spin" aria-hidden="true" />}
              {t('load_more_comments')}
            </button>
          )}
          {roots.length === 0 && <p className="py-1 text-center text-sm text-slate-500">{t('no_comments')}</p>}
        </div>
      )}

      {notice && (
        <p role="status" className="rounded-lg bg-amber-50 p-2 text-xs text-amber-800">
          {notice}
        </p>
      )}
      <CommentInput
        postId={postId}
        autoFocus={autoFocus}
        placeholder={t('comment_placeholder')}
        onDone={(c, pending) => {
          if (pending) setNotice(t('comment_pending_notice'));
          else changeTotal(1);
          setRoots((list) => [...(list || []), c]);
        }}
      />
    </div>
  );
}

/** Tương thích chỗ gọi cũ (trang chi tiết bài viết). */
export const CommentsSection = CommentThread;
