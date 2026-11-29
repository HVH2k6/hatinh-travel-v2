'use client';

import { useCallback, useState } from 'react';
import Image from 'next/image';
import { useLocale, useTranslations } from 'next-intl';
import { Eye, Heart, Loader2, MessageCircle, Pencil, Plus, Trash2 } from 'lucide-react';
import { Link } from '@/i18n/navigation';
import { cn } from '@/lib/utils';
import type { PostView } from '@/components/community/PostCard';
import { PostEditorDialog, type ComposerOptions } from '@/components/community/PostEditorDialog';
import { RelativeTime, api } from '@/components/community/shared';

type PostStatus = 'published' | 'pending_review' | 'hidden';
type TabId = 'all' | PostStatus;

interface Counts {
  published: number;
  pending_review: number;
  hidden: number;
}

interface MyPostsClientProps {
  initialPosts: PostView[];
  initialCursor: string | null;
  initialCounts: Counts;
  editorOptions: ComposerOptions;
  locale: string;
}

const STATUS_BADGE: Record<PostStatus, { label: string; className: string }> = {
  published: { label: 'Đã đăng', className: 'bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-950/40 dark:text-emerald-300' },
  pending_review: { label: 'Chờ duyệt', className: 'bg-amber-50 text-amber-700 border-amber-200 dark:bg-amber-950/40 dark:text-amber-300' },
  hidden: { label: 'Bị ẩn', className: 'bg-slate-100 text-slate-700 border-slate-200 dark:bg-stone-800 dark:text-stone-300' },
};

const fmtNumber = (n: number) => (n >= 1000 ? `${(n / 1000).toFixed(1)}k` : String(n));

function PostRow({
  post,
  editorOptions,
  onDeleted,
  onEdit,
}: {
  post: PostView;
  editorOptions: ComposerOptions;
  onDeleted: (id: string) => void;
  onEdit: (post: PostView) => void;
}) {
  const t = useTranslations('community');
  const [deleting, setDeleting] = useState(false);

  const handleDelete = async () => {
    if (!window.confirm('Bạn có chắc chắn muốn xoá bài viết này?')) return;
    setDeleting(true);
    const res = await api(`/api/community/posts/${post.id}`, { method: 'DELETE' });
    setDeleting(false);
    if (res.ok) onDeleted(post.id);
  };

  const thumbnail = post.media[0]?.url;
  const excerpt = post.title || post.content.slice(0, 100);
  const status = post.status as PostStatus;
  const badge = STATUS_BADGE[status];
  const canEdit = status !== 'hidden';

  return (
    <article className={cn('flex gap-3 rounded-xl border border-slate-200 bg-white p-3 shadow-sm dark:border-stone-800 dark:bg-stone-900', deleting && 'opacity-50')}>
      {thumbnail ? (
        <div className="relative size-20 shrink-0 overflow-hidden rounded-lg bg-slate-100">
          <Image src={thumbnail} alt="" fill sizes="80px" className="object-cover" unoptimized />
        </div>
      ) : (
        <div className="flex size-20 shrink-0 items-center justify-center rounded-lg bg-slate-100 text-slate-400">
          <Image src="/placeholder.svg" alt="" width={80} height={80} className="opacity-30" />
        </div>
      )}

      <div className="min-w-0 flex-1 space-y-1.5">
        <div className="flex items-start justify-between gap-2">
          <h3 className="line-clamp-2 text-sm font-semibold text-slate-900 dark:text-white">{excerpt}</h3>
          <span className={cn('shrink-0 rounded-full border px-2 py-0.5 text-[10px] font-bold', badge.className)}>{badge.label}</span>
        </div>

        <div className="flex items-center gap-3 text-xs text-slate-500">
          <RelativeTime date={post.created_at} />
          <span className="flex items-center gap-1">
            <Heart className="size-3" aria-hidden="true" />
            {fmtNumber(post.likes_count)}
          </span>
          <span className="flex items-center gap-1">
            <MessageCircle className="size-3" aria-hidden="true" />
            {fmtNumber(post.comments_count)}
          </span>
        </div>

        <div className="flex items-center gap-2">
          <Link
            href={`/community/posts/${post.id}`}
            className="inline-flex items-center gap-1 rounded-lg bg-slate-100 px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-200 dark:bg-stone-800 dark:text-stone-300"
          >
            <Eye className="size-3" aria-hidden="true" />
            Xem
          </Link>
          {canEdit && (
            <button
              type="button"
              onClick={() => onEdit(post)}
              className="inline-flex items-center gap-1 rounded-lg bg-orange-50 px-2.5 py-1 text-xs font-medium text-orange-700 hover:bg-orange-100"
            >
              <Pencil className="size-3" aria-hidden="true" />
              Sửa
            </button>
          )}
          <button
            type="button"
            onClick={handleDelete}
            disabled={deleting}
            className="inline-flex items-center gap-1 rounded-lg bg-red-50 px-2.5 py-1 text-xs font-medium text-red-700 hover:bg-red-100 disabled:opacity-50"
          >
            <Trash2 className="size-3" aria-hidden="true" />
            Xoá
          </button>
        </div>
      </div>
    </article>
  );
}

export function MyPostsClient({ initialPosts, initialCursor, initialCounts, editorOptions, locale }: MyPostsClientProps) {
  const t = useTranslations('account');
  const [activeTab, setActiveTab] = useState<TabId>('all');
  const [posts, setPosts] = useState<PostView[]>(initialPosts);
  const [cursor, setCursor] = useState<string | null>(initialCursor);
  const [counts, setCounts] = useState<Counts>(initialCounts);
  const [loading, setLoading] = useState(false);
  const [editingPost, setEditingPost] = useState<PostView | null>(null);

  const fetchPosts = useCallback(
    async (tab: TabId, cur: string | null, replace: boolean) => {
      setLoading(true);
      const params = new URLSearchParams({ locale, limit: '12' });
      if (tab !== 'all') params.set('status', tab);
      if (cur) params.set('cursor', cur);
      const res = await api<{ data: PostView[]; next_cursor: string | null; counts?: Counts }>(`/api/community/posts/mine?${params}`);
      setLoading(false);
      if (!res.ok) return;
      if (replace) setPosts(res.data.data);
      else setPosts((p) => [...p, ...res.data.data]);
      setCursor(res.data.next_cursor);
      if (res.data.counts) setCounts(res.data.counts);
    },
    [locale],
  );

  const switchTab = (tab: TabId) => {
    if (tab === activeTab) return;
    setActiveTab(tab);
    setPosts([]);
    setCursor(null);
    fetchPosts(tab, null, true);
  };

  const loadMore = () => {
    if (!loading && cursor) fetchPosts(activeTab, cursor, false);
  };

  const handleDeleted = (id: string) => {
    setPosts((p) => p.filter((x) => x.id !== id));
    // Cập nhật count
    const deleted = posts.find((p) => p.id === id);
    if (deleted) {
      const status = deleted.status as PostStatus;
      setCounts((c) => ({ ...c, [status]: Math.max(0, c[status] - 1) }));
    }
  };

  const handleSaved = (updated: PostView) => {
    setPosts((p) => p.map((x) => (x.id === updated.id ? updated : x)));
    setEditingPost(null);
  };

  const total = counts.published + counts.pending_review + counts.hidden;
  const TABS: { id: TabId; label: string; count: number }[] = [
    { id: 'all', label: 'Tất cả', count: total },
    { id: 'published', label: 'Đã đăng', count: counts.published },
    { id: 'pending_review', label: 'Chờ duyệt', count: counts.pending_review },
    { id: 'hidden', label: 'Bị ẩn', count: counts.hidden },
  ];

  return (
    <div className="space-y-4">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-2xl font-bold text-slate-900 dark:text-white">Bài viết của tôi</h2>
          <p className="mt-1 text-sm text-slate-500">Quản lý các bài viết bạn đã đăng trong cộng đồng</p>
        </div>
        <Link
          href="/community"
          className="inline-flex items-center gap-1.5 rounded-xl bg-orange-600 px-4 py-2 text-sm font-semibold text-white hover:bg-orange-700"
        >
          <Plus className="size-4" aria-hidden="true" />
          Viết bài
        </Link>
      </div>

      {/* Tabs */}
      <nav className="flex gap-1 overflow-x-auto rounded-xl border border-slate-200 bg-white p-1 dark:border-stone-800 dark:bg-stone-900" role="tablist">
        {TABS.map((tab) => (
          <button
            key={tab.id}
            type="button"
            role="tab"
            aria-selected={activeTab === tab.id}
            onClick={() => switchTab(tab.id)}
            className={cn(
              'shrink-0 rounded-lg px-4 py-2 text-sm font-semibold transition-colors',
              activeTab === tab.id
                ? 'bg-orange-100 text-orange-700 dark:bg-orange-950/40 dark:text-orange-300'
                : 'text-slate-600 hover:bg-slate-50 dark:text-stone-400 dark:hover:bg-stone-800',
            )}
          >
            {tab.label} <span className="ml-1 text-xs opacity-70">({tab.count})</span>
          </button>
        ))}
      </nav>

      {/* Posts list */}
      {loading && posts.length === 0 ? (
        <div className="flex items-center justify-center py-12">
          <Loader2 className="size-6 animate-spin text-orange-600" aria-hidden="true" />
        </div>
      ) : posts.length === 0 ? (
        <div className="rounded-xl border border-slate-200 bg-white p-8 text-center dark:border-stone-800 dark:bg-stone-900">
          <p className="text-slate-500">Chưa có bài viết nào.</p>
          <Link href="/community" className="mt-3 inline-block text-sm font-medium text-orange-600 hover:underline">
            Viết bài đầu tiên →
          </Link>
        </div>
      ) : (
        <div className="space-y-3">
          {posts.map((post) => (
            <PostRow key={post.id} post={post} editorOptions={editorOptions} onDeleted={handleDeleted} onEdit={setEditingPost} />
          ))}
        </div>
      )}

      {/* Load more */}
      {cursor && (
        <div className="flex justify-center pt-2">
          <button
            type="button"
            onClick={loadMore}
            disabled={loading}
            className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-50 dark:border-stone-800 dark:bg-stone-900 dark:text-stone-300"
          >
            {loading ? (
              <>
                <Loader2 className="size-4 animate-spin" aria-hidden="true" />
                Đang tải...
              </>
            ) : (
              'Xem thêm'
            )}
          </button>
        </div>
      )}

      {/* Edit dialog */}
      {editingPost && (
        <PostEditorDialog
          open={!!editingPost}
          onOpenChange={(open) => !open && setEditingPost(null)}
          options={editorOptions}
          post={editingPost}
          onSaved={handleSaved}
        />
      )}
    </div>
  );
}

