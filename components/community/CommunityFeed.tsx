'use client';

import { useCallback, useRef, useState } from 'react';
import { useLocale, useTranslations } from 'next-intl';
import { Hash, Loader2, Newspaper, X } from 'lucide-react';
import { Link, useRouter } from '@/i18n/navigation';
import { useAuth } from '@/providers/auth-provider';
import { cn } from '@/lib/utils';
import { EmptyState } from '@/components/layout/empty-state';
import { PostCard, type PostView } from './PostCard';
import { PostComposer, type ComposerOptions } from './PostComposer';
import { api, useInfiniteTrigger } from './shared';

export const FEED_TABS = ['latest', 'trending', 'following', 'featured', 'saved'] as const;
export type FeedTab = (typeof FEED_TABS)[number];

interface Props {
  initialTab: FeedTab;
  initialPosts: PostView[];
  initialCursor: string | null;
  filter: { hashtag?: string; tagType?: string; tagId?: string; tagName?: string; userId?: string };
  composer?: ComposerOptions | null;
  /** Ẩn thanh tab (vd. trang cá nhân chỉ hiện bài của một người) */
  hideTabs?: boolean;
}

export function CommunityFeed({ initialTab, initialPosts, initialCursor, filter, composer, hideTabs = false }: Props) {
  const t = useTranslations('community');
  const locale = useLocale();
  const router = useRouter();
  const { user } = useAuth();

  const [tab, setTab] = useState<FeedTab>(initialTab);
  const [posts, setPosts] = useState<PostView[]>(initialPosts);
  const [cursor, setCursor] = useState<string | null>(initialCursor);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(false);
  const requestId = useRef(0);

  const buildUrl = useCallback(
    (forTab: FeedTab, next: string | null) => {
      const params = new URLSearchParams({ locale, limit: '10' });
      if (next) params.set('cursor', next);
      if (forTab === 'saved') return `/api/community/saved?${params}`;
      params.set('tab', forTab);
      if (filter.hashtag) params.set('hashtag', filter.hashtag);
      if (filter.tagType && filter.tagId) {
        params.set('tag_type', filter.tagType);
        params.set('tag_id', filter.tagId);
      }
      if (filter.userId) params.set('user_id', filter.userId);
      return `/api/community/posts?${params}`;
    },
    [locale, filter],
  );

  const load = useCallback(
    async (forTab: FeedTab, next: string | null, replace: boolean) => {
      const id = ++requestId.current;
      setLoading(true);
      setError(false);
      const res = await api<{ data: PostView[]; next_cursor: string | null }>(buildUrl(forTab, next));
      if (id !== requestId.current) return; // đã đổi tab trong lúc chờ
      setLoading(false);
      if (!res.ok) return setError(true);
      setPosts((p) => (replace ? res.data.data : [...p, ...res.data.data.filter((x) => !p.some((y) => y.id === x.id))]));
      setCursor(res.data.next_cursor);
    },
    [buildUrl],
  );

  const switchTab = (next: FeedTab) => {
    if (next === tab) return;
    if ((next === 'following' || next === 'saved') && !user) {
      router.push(`/auth/login?next=${encodeURIComponent(`/community?tab=${next}`)}`);
      return;
    }
    setTab(next);
    setPosts([]);
    setCursor(null);
    // Giữ tab trên URL để tải lại / chia sẻ đúng
    const url = new URL(window.location.href);
    if (next === 'latest') url.searchParams.delete('tab');
    else url.searchParams.set('tab', next);
    window.history.replaceState(null, '', url);
    load(next, null, true);
  };

  const loadMore = useCallback(() => {
    if (!loading && cursor) load(tab, cursor, false);
  }, [loading, cursor, load, tab]);
  const sentinel = useInfiniteTrigger(loadMore, !!cursor && !loading && !error);

  const hasFilter = !!(filter.hashtag || filter.tagId);

  return (
    <div className="space-y-4">
      {composer && !hasFilter && (tab === 'latest' || tab === 'following') && (
        <PostComposer
          options={composer}
          onCreated={(post, pending) => {
            // Bài chờ duyệt vẫn hiện cho chính tác giả (kèm nhãn)
            setPosts((p) => [post, ...p]);
            if (pending) window.scrollTo({ top: 0, behavior: 'smooth' });
          }}
        />
      )}

      {!hideTabs && (
        <div role="tablist" aria-label={t('feed_tabs')} className="flex gap-1 overflow-x-auto rounded-xl border border-slate-200 bg-white p-1 dark:border-stone-800 dark:bg-stone-900">
          {FEED_TABS.map((id) => (
            <button
              key={id}
              type="button"
              role="tab"
              aria-selected={tab === id}
              onClick={() => switchTab(id)}
              className={cn(
                'shrink-0 rounded-lg px-4 py-2 text-sm font-semibold transition-colors',
                tab === id ? 'bg-orange-600 text-white' : 'text-slate-600 hover:bg-slate-100 dark:text-stone-300 dark:hover:bg-stone-800',
              )}
            >
              {t(`tab_${id}`)}
            </button>
          ))}
        </div>
      )}

      {hasFilter && (
        <div className="flex items-center gap-2 rounded-xl border border-orange-200 bg-orange-50 px-4 py-3 text-sm text-orange-800 dark:border-orange-900/40 dark:bg-orange-950/30 dark:text-orange-200">
          <Hash className="size-4 shrink-0" aria-hidden="true" />
          <span className="flex-1">{filter.hashtag ? t('filter_hashtag', { tag: filter.hashtag }) : t('filter_tag', { name: filter.tagName || '' })}</span>
          <Link href="/community" className="flex items-center gap-1 font-semibold hover:underline">
            <X className="size-4" aria-hidden="true" />
            {t('clear_filter')}
          </Link>
        </div>
      )}

      {posts.map((post) => (
        <PostCard key={post.id} post={post} editorOptions={composer} onDeleted={(id) => setPosts((p) => p.filter((x) => x.id !== id))} />
      ))}

      {loading && (
        <div className="flex justify-center py-6" role="status">
          <Loader2 className="size-6 animate-spin text-orange-600" aria-label={t('loading')} />
        </div>
      )}

      {error && (
        <div className="rounded-xl border border-red-200 bg-red-50 p-4 text-center text-sm text-red-700">
          {t('error_load')}{' '}
          <button type="button" onClick={() => load(tab, cursor, posts.length === 0)} className="font-semibold underline">
            {t('retry')}
          </button>
        </div>
      )}

      {!loading && !error && posts.length === 0 && (
        <EmptyState
          icon={<Newspaper className="size-6" aria-hidden="true" />}
          title={t(`empty_${tab}_title`)}
          description={t(`empty_${tab}_desc`)}
        />
      )}

      <div ref={sentinel} aria-hidden="true" />
      {!cursor && posts.length > 3 && <p className="py-4 text-center text-xs text-slate-400">{t('end_of_feed')}</p>}
    </div>
  );
}
