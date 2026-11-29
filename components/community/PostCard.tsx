'use client';

import { useLayoutEffect, useMemo, useRef, useState } from 'react';
import Image from 'next/image';
import { useLocale, useTranslations } from 'next-intl';
import { Bookmark, BookmarkCheck, CalendarRange, Check, Copy, Flag, Globe2, Link2, Loader2, MapPin, MessageCircle, Pencil, Pin, Share2, ShieldAlert, Trash2 } from 'lucide-react';
import { Link, useRouter } from '@/i18n/navigation';
import { cn } from '@/lib/utils';
import type { PostDTO } from '@/lib/community/posts';
import { ReportDialog } from '@/components/report/report-dialog';
import { CommentThread } from './CommentsSection';
import { MediaGrid } from './MediaGallery';
import { PostEditorDialog, type ComposerOptions } from './PostEditorDialog';
import { ActionMenu, LikeButton, ReactionIcons, type MenuItem, type Reaction } from './reactions';
import { RelativeTime, RichContent, UserAvatar, api, useRequireLogin } from './shared';

/** Dữ liệu bài viết qua JSON: ngày là chuỗi. */
export type PostView = Omit<PostDTO, 'created_at' | 'updated_at'> & { created_at: string | Date; updated_at: string | Date };

const TAG_COLOR: Record<string, string> = {
  attraction: 'bg-teal-50 text-teal-700 dark:bg-teal-950/40 dark:text-teal-300',
  specialty: 'bg-amber-50 text-amber-700 dark:bg-amber-950/40 dark:text-amber-300',
  culture: 'bg-violet-50 text-violet-700 dark:bg-violet-950/40 dark:text-violet-300',
  event: 'bg-rose-50 text-rose-700 dark:bg-rose-950/40 dark:text-rose-300',
};

/** Gắn link cho #hashtag trong phần chữ của HTML đã lọc (không đụng vào bên trong thẻ / thuộc tính). */
function linkHashtags(html: string, locale: string) {
  return html.replace(/(^|[\s>(])#([\p{L}\p{N}_]{2,40})/gu, (_m, before: string, tag: string) =>
    `${before}<a class="hashtag" href="/${locale}/community?hashtag=${encodeURIComponent(tag.toLowerCase())}">#${tag}</a>`,
  );
}

/** Thân bài: HTML (TinyMCE) hoặc chữ thuần (bài cũ). Dài thì thu gọn + "Xem thêm" như Facebook. */
function PostBody({ post, detail }: { post: PostView; detail: boolean }) {
  const t = useTranslations('community');
  const locale = useLocale();
  const ref = useRef<HTMLDivElement>(null);
  const [overflow, setOverflow] = useState(false);
  const [expanded, setExpanded] = useState(detail);
  const html = useMemo(() => (post.content_html ? linkHashtags(post.content_html, locale) : null), [post.content_html, locale]);
  const short = !post.title && post.media.length === 0 && post.content.length < 90 && !html?.includes('<h');

  useLayoutEffect(() => {
    const el = ref.current;
    if (el && !detail) setOverflow(el.scrollHeight > el.clientHeight + 4);
  }, [html, detail]);

  if (!html && !post.content) return null;
  return (
    <div className="px-4 pb-3">
      <div ref={ref} className={cn('relative', !expanded && 'max-h-[260px] overflow-hidden')}>
        {html ? (
          <div className={cn('post-html', short && 'text-2xl')} dangerouslySetInnerHTML={{ __html: html }} />
        ) : (
          <RichContent text={post.content} className={short ? 'text-2xl' : undefined} />
        )}
        {!expanded && overflow && <div className="pointer-events-none absolute inset-x-0 bottom-0 h-16 bg-linear-to-t from-white dark:from-stone-900" />}
      </div>
      {!expanded && overflow && (
        <button type="button" onClick={() => setExpanded(true)} className="mt-1 text-sm font-semibold text-slate-600 hover:underline dark:text-stone-300">
          {t('show_more')}
        </button>
      )}
    </div>
  );
}

interface Props {
  post: PostView;
  /** Trang chi tiết: không thu gọn nội dung, mở sẵn bình luận */
  detail?: boolean;
  /** Bình luận cần làm nổi bật (link từ thông báo) */
  highlightCommentId?: string | null;
  /** Dữ liệu cho hộp thoại sửa bài (thẻ, lịch trình của tôi) */
  editorOptions?: ComposerOptions | null;
  onDeleted?: (id: string) => void;
}

export function PostCard({ post: initialPost, detail = false, highlightCommentId, editorOptions, onDeleted }: Props) {
  const t = useTranslations('community');
  const locale = useLocale();
  const router = useRouter();
  const requireLogin = useRequireLogin();

  const [post, setPost] = useState(initialPost);
  const [reaction, setReaction] = useState<Reaction | null>(initialPost.viewer.reaction);
  const [likes, setLikes] = useState(initialPost.likes_count);
  const [top, setTop] = useState<Reaction[]>(initialPost.top_reactions);
  const [saved, setSaved] = useState(initialPost.viewer.saved);
  const [comments, setComments] = useState(initialPost.comments_count);
  const [showComments, setShowComments] = useState(detail);
  const [focusComment, setFocusComment] = useState(false);
  const [copied, setCopied] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [editOpen, setEditOpen] = useState(false);
  const [editSession, setEditSession] = useState(0);
  const [reportOpen, setReportOpen] = useState(false);
  const [copyState, setCopyState] = useState<'idle' | 'busy' | 'done' | 'error'>('idle');
  const [error, setError] = useState('');

  const href = `/community/posts/${post.id}`;
  const published = post.status === 'published';
  const url = () => `${window.location.origin}/${locale}${href}`;

  const react = async (next: Reaction | null) => {
    if (!requireLogin()) return;
    const prev = { reaction, likes, top };
    setReaction(next);
    setLikes((n) => n + (next && !reaction ? 1 : !next && reaction ? -1 : 0));
    if (next && !top.includes(next)) setTop((l) => [next, ...l].slice(0, 3));
    const res = await api<{ likes_count: number; top_reactions: Reaction[]; reaction: Reaction | null }>(`/api/community/posts/${post.id}/like`, {
      method: next ? 'POST' : 'DELETE',
      ...(next ? { json: { reaction: next } } : {}),
    });
    if (res.ok) {
      setLikes(res.data.likes_count);
      setTop(res.data.top_reactions);
    } else {
      setReaction(prev.reaction);
      setLikes(prev.likes);
      setTop(prev.top);
    }
  };

  const toggleSave = async () => {
    if (!requireLogin()) return;
    const next = !saved;
    setSaved(next);
    const res = await api(`/api/community/posts/${post.id}/save`, { method: next ? 'POST' : 'DELETE' });
    if (!res.ok) setSaved(!next);
  };

  const copyLink = async () => {
    await navigator.clipboard?.writeText(url()).catch(() => {});
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const share = async () => {
    if (navigator.share) {
      try {
        await navigator.share({ title: post.title || t('share_title', { name: post.author.username || '' }), text: post.content.slice(0, 120), url: url() });
        return;
      } catch {
        // người dùng huỷ → sao chép link
      }
    }
    copyLink();
  };

  const remove = async () => {
    if (!window.confirm(t('delete_post_confirm'))) return;
    setDeleting(true);
    const res = await api(`/api/community/posts/${post.id}`, { method: 'DELETE' });
    setDeleting(false);
    if (!res.ok) return setError(t('error_generic'));
    onDeleted?.(post.id);
    if (detail) router.push('/community');
  };

  const copyItinerary = async () => {
    if (!post.itinerary || !requireLogin()) return;
    setCopyState('busy');
    const res = await api(`/api/itineraries/${post.itinerary.share_token}/copy`, { method: 'POST' });
    setCopyState(res.ok ? 'done' : 'error');
  };

  const openComments = () => {
    if (detail) {
      document.getElementById('comments')?.scrollIntoView({ behavior: 'smooth' });
      setFocusComment(true);
      return;
    }
    setShowComments(true);
    setFocusComment(true);
  };

  const menu: MenuItem[] = [
    ...(published
      ? [{ label: saved ? t('unsave_post') : t('save_post'), icon: saved ? <BookmarkCheck className="size-4" aria-hidden="true" /> : <Bookmark className="size-4" aria-hidden="true" />, onSelect: toggleSave }]
      : []),
    { label: t('copy_link'), icon: <Link2 className="size-4" aria-hidden="true" />, onSelect: copyLink },
    ...(post.viewer.is_author && post.status !== 'hidden' && editorOptions
      ? [{ label: t('edit_post'), icon: <Pencil className="size-4" aria-hidden="true" />, onSelect: () => (setEditSession((s) => s + 1), setEditOpen(true)) }]
      : []),
    ...(post.viewer.is_author ? [{ label: t('delete_post'), icon: <Trash2 className="size-4" aria-hidden="true" />, onSelect: remove, danger: true }] : []),
    ...(!post.viewer.is_author && published
      ? [{ label: t('report_post'), icon: <Flag className="size-4" aria-hidden="true" />, onSelect: () => requireLogin() && setReportOpen(true) }]
      : []),
  ];

  return (
    <article className={cn('rounded-2xl border border-slate-200 bg-white shadow-sm dark:border-stone-800 dark:bg-stone-900', deleting && 'opacity-50')}>
      <header className="flex items-start gap-2.5 p-4 pb-2">
        <Link href={`/community/users/${post.author.id}`} className="shrink-0">
          <UserAvatar src={post.author.avatar} name={post.author.username} size={40} />
        </Link>
        <div className="min-w-0 flex-1 leading-tight">
          <p className="text-[15px]">
            <Link href={`/community/users/${post.author.id}`} className="font-semibold text-slate-900 hover:underline dark:text-white">
              {post.author.username || t('anonymous')}
            </Link>
            {post.location_name && (
              <span className="text-slate-600 dark:text-stone-400">
                {' '}
                {t('at_location')} <span className="font-semibold text-slate-900 dark:text-white">{post.location_name}</span>
              </span>
            )}
          </p>
          <div className="mt-0.5 flex items-center gap-1 text-xs text-slate-500">
            <Link href={href} className="hover:underline">
              <RelativeTime date={post.created_at} />
            </Link>
            <span aria-hidden="true">·</span>
            <Globe2 className="size-3" aria-label={t('audience_public')} />
            {new Date(post.updated_at).getTime() - new Date(post.created_at).getTime() > 120_000 && <span>· {t('edited')}</span>}
          </div>
        </div>
        {post.is_featured && (
          <span className="flex items-center gap-1 rounded-full bg-orange-50 px-2 py-0.5 text-[11px] font-bold text-orange-700 dark:bg-orange-950/40 dark:text-orange-300">
            <Pin className="size-3" aria-hidden="true" />
            {t('featured')}
          </span>
        )}
        <ActionMenu items={menu} label={t('more_actions')} />
      </header>

      {!published && (
        <p className="mx-4 mb-2 flex items-start gap-2 rounded-lg border border-amber-200 bg-amber-50 p-2.5 text-xs text-amber-800">
          <ShieldAlert className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
          {post.status === 'pending_review' ? t('status_pending_review') : t('status_hidden')}
        </p>
      )}

      {post.title && (
        <h2 className="px-4 pb-1.5 text-lg font-bold leading-snug text-slate-900 dark:text-white">
          {detail ? post.title : <Link href={href} className="hover:underline">{post.title}</Link>}
        </h2>
      )}

      <PostBody key={post.updated_at.toString()} post={post} detail={detail} />

      {post.tags.length > 0 && (
        <div className="flex flex-wrap gap-1.5 px-4 pb-3">
          {post.tags.map((tag) => (
            <Link key={`${tag.type}:${tag.id}`} href={tag.href} className={cn('flex items-center gap-1.5 rounded-full py-0.5 pl-0.5 pr-2.5 text-xs font-semibold hover:opacity-80', TAG_COLOR[tag.type])}>
              {tag.image ? (
                <span className="relative size-5 overflow-hidden rounded-full">
                  <Image src={tag.image} alt="" fill sizes="20px" className="object-cover" unoptimized />
                </span>
              ) : (
                <MapPin className="ml-1.5 size-3" aria-hidden="true" />
              )}
              {tag.title}
            </Link>
          ))}
        </div>
      )}

      {post.media.length > 0 && (
        <div className="border-y border-slate-100 dark:border-stone-800">
          <MediaGrid media={post.media} />
        </div>
      )}

      {post.itinerary && (
        <div className="mx-4 mt-3 flex flex-wrap items-center gap-3 rounded-xl border border-orange-200 bg-orange-50/60 p-3 dark:border-orange-900/40 dark:bg-orange-950/20">
          <CalendarRange className="size-8 shrink-0 text-orange-600" aria-hidden="true" />
          <div className="min-w-0 flex-1">
            <p className="text-xs font-semibold uppercase text-orange-700">{t('itinerary_attached')}</p>
            <Link href={`/itinerary/share/${post.itinerary.share_token}`} className="block truncate font-semibold text-slate-900 hover:underline dark:text-white">
              {post.itinerary.title}
            </Link>
            <p className="text-xs text-slate-500">{t('itinerary_days', { count: post.itinerary.total_days })}</p>
          </div>
          {copyState === 'done' ? (
            <Link href="/itinerary" className="flex items-center gap-1 rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-bold text-white">
              <Check className="size-3.5" aria-hidden="true" />
              {t('itinerary_copied')}
            </Link>
          ) : (
            <button type="button" onClick={copyItinerary} disabled={copyState === 'busy'} className="flex items-center gap-1 rounded-lg bg-orange-600 px-3 py-1.5 text-xs font-bold text-white hover:bg-orange-700 disabled:opacity-60">
              {copyState === 'busy' ? <Loader2 className="size-3.5 animate-spin" aria-hidden="true" /> : <Copy className="size-3.5" aria-hidden="true" />}
              {t('itinerary_copy')}
            </button>
          )}
          {copyState === 'error' && <p className="w-full text-xs text-red-600">{t('error_generic')}</p>}
        </div>
      )}

      {/* Tóm tắt: cảm xúc · bình luận */}
      {(likes > 0 || comments > 0) && (
        <div className="flex items-center justify-between gap-2 px-4 pt-2.5 text-sm text-slate-500">
          <span className="flex items-center gap-1.5">
            {likes > 0 && (
              <>
                <ReactionIcons reactions={top.length ? top : ['like']} />
                <span>{reaction && likes > 1 ? t('you_and_others', { count: likes - 1 }) : likes}</span>
              </>
            )}
          </span>
          {comments > 0 && (
            <button type="button" onClick={() => (showComments && !detail ? setShowComments(false) : openComments())} className="hover:underline">
              {t('comments_count', { count: comments })}
            </button>
          )}
        </div>
      )}

      {/* Hành động */}
      <div className="mx-3 mt-2 flex items-center gap-1 border-t border-slate-200 py-1 dark:border-stone-800">
        <LikeButton reaction={reaction} onReact={react} disabled={!published} />
        <button
          type="button"
          onClick={openComments}
          disabled={!published}
          className="flex flex-1 items-center justify-center gap-1.5 rounded-lg py-2 text-sm font-semibold text-slate-600 hover:bg-slate-100 disabled:opacity-50 dark:text-stone-300 dark:hover:bg-stone-800"
        >
          <MessageCircle className="size-5" aria-hidden="true" />
          {t('comment')}
        </button>
        <button
          type="button"
          onClick={share}
          className="flex flex-1 items-center justify-center gap-1.5 rounded-lg py-2 text-sm font-semibold text-slate-600 hover:bg-slate-100 dark:text-stone-300 dark:hover:bg-stone-800"
        >
          {copied ? <Check className="size-5 text-emerald-600" aria-hidden="true" /> : <Share2 className="size-5" aria-hidden="true" />}
          {copied ? t('link_copied') : t('share')}
        </button>
      </div>

      {error && (
        <p role="alert" className="px-4 pb-2 text-xs text-red-600">
          {error}
        </p>
      )}

      {showComments && published && (
        <div id={detail ? 'comments' : undefined} className="scroll-mt-24 border-t border-slate-200 px-4 py-3 dark:border-stone-800">
          <CommentThread
            postId={post.id}
            postAuthorId={post.author.id}
            initialCount={comments}
            autoFocus={focusComment}
            highlightId={highlightCommentId}
            onCountChange={setComments}
          />
        </div>
      )}

      {editorOptions && post.viewer.is_author && (
        <PostEditorDialog
          key={editSession}
          open={editOpen}
          onOpenChange={setEditOpen}
          options={editorOptions}
          post={post}
          onSaved={(updated) => setPost(updated)}
        />
      )}
      {!post.viewer.is_author && <ReportDialog targetType="post" targetId={post.id} trigger="none" open={reportOpen} onOpenChange={setReportOpen} />}
    </article>
  );
}
