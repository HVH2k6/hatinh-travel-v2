'use client';

import { useCallback, useEffect, useState } from 'react';
import { useFormatter, useTranslations } from 'next-intl';
import { Award, BadgeCheck, CalendarDays, Loader2, MapPinned, UserCheck, UserPlus } from 'lucide-react';
import { Link } from '@/i18n/navigation';
import { cn } from '@/lib/utils';
import type { PublicProfile } from '@/lib/community/queries';
import { CommunityFeed } from './CommunityFeed';
import type { PostView } from './PostCard';
import { UserAvatar, api, useRequireLogin } from './shared';

type ProfileData = Omit<PublicProfile, 'joined_at' | 'badges'> & {
  joined_at: string | Date;
  badges: (Omit<PublicProfile['badges'][number], 'awarded_at'> & { awarded_at: string | Date })[];
};

interface Connection {
  id: string;
  username: string | null;
  avatar: string | null;
  viewer_follows: boolean;
  is_self: boolean;
}

export function FollowButton({ userId, initial, onChange, size = 'md' }: { userId: string; initial: boolean; onChange?: (following: boolean, followers: number) => void; size?: 'sm' | 'md' }) {
  const t = useTranslations('community');
  const requireLogin = useRequireLogin();
  const [following, setFollowing] = useState(initial);
  const [busy, setBusy] = useState(false);

  const toggle = async () => {
    if (!requireLogin()) return;
    setBusy(true);
    const res = await api<{ following: boolean; followers_count: number }>(`/api/community/users/${userId}/follow`, { method: following ? 'DELETE' : 'POST' });
    setBusy(false);
    if (res.ok) {
      setFollowing(res.data.following);
      onChange?.(res.data.following, res.data.followers_count);
    }
  };

  return (
    <button
      type="button"
      onClick={toggle}
      disabled={busy}
      aria-pressed={following}
      className={cn(
        'flex items-center gap-1.5 rounded-xl font-bold transition-colors disabled:opacity-60',
        size === 'sm' ? 'px-3 py-1.5 text-xs' : 'px-5 py-2.5 text-sm',
        following
          ? 'border border-slate-300 bg-white text-slate-700 hover:border-red-300 hover:text-red-600 dark:border-stone-700 dark:bg-stone-900 dark:text-stone-200'
          : 'bg-orange-600 text-white hover:bg-orange-700',
      )}
    >
      {busy ? (
        <Loader2 className="size-4 animate-spin" aria-hidden="true" />
      ) : following ? (
        <UserCheck className="size-4" aria-hidden="true" />
      ) : (
        <UserPlus className="size-4" aria-hidden="true" />
      )}
      {following ? t('following') : t('follow')}
    </button>
  );
}

function ConnectionsList({ userId, type }: { userId: string; type: 'followers' | 'following' }) {
  const t = useTranslations('community');
  const [items, setItems] = useState<Connection[] | null>(null);
  const [cursor, setCursor] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const fetchPage = useCallback(
    (next: string | null) => {
      const params = new URLSearchParams({ type, limit: '30' });
      if (next) params.set('cursor', next);
      return api<{ data: Connection[]; next_cursor: string | null }>(`/api/community/users/${userId}/connections?${params}`).then((res) => {
        setBusy(false);
        if (!res.ok) return setItems((l) => l ?? []);
        setItems((l) => (next && l ? [...l, ...res.data.data] : res.data.data));
        setCursor(res.data.next_cursor);
      });
    },
    [userId, type],
  );

  useEffect(() => {
    fetchPage(null);
  }, [fetchPage]);

  const load = (next: string | null) => {
    setBusy(true);
    fetchPage(next);
  };

  if (items === null) {
    return (
      <div className="flex justify-center py-8" role="status">
        <Loader2 className="size-6 animate-spin text-orange-600" aria-label={t('loading')} />
      </div>
    );
  }
  if (items.length === 0) return <p className="rounded-2xl border border-dashed border-slate-300 bg-white p-8 text-center text-sm text-slate-500">{t(`no_${type}`)}</p>;

  return (
    <div className="space-y-2">
      <ul className="divide-y divide-slate-100 rounded-2xl border border-slate-200 bg-white dark:divide-stone-800 dark:border-stone-800 dark:bg-stone-900">
        {items.map((u) => (
          <li key={u.id} className="flex items-center gap-3 p-3">
            <Link href={`/community/users/${u.id}`} className="flex min-w-0 flex-1 items-center gap-3">
              <UserAvatar src={u.avatar} name={u.username} size={40} />
              <span className="truncate font-semibold text-slate-900 hover:underline dark:text-white">{u.username || t('anonymous')}</span>
            </Link>
            {!u.is_self && <FollowButton userId={u.id} initial={u.viewer_follows} size="sm" />}
          </li>
        ))}
      </ul>
      {cursor && (
        <button type="button" disabled={busy} onClick={() => load(cursor)} className="w-full rounded-lg py-2 text-sm font-semibold text-slate-600 hover:bg-white">
          {t('load_more')}
        </button>
      )}
    </div>
  );
}

export function ProfileView({ profile, initialPosts, initialCursor }: { profile: ProfileData; initialPosts: PostView[]; initialCursor: string | null }) {
  const t = useTranslations('community');
  const format = useFormatter();
  const [followers, setFollowers] = useState(profile.stats.followers);
  const [tab, setTab] = useState<'posts' | 'followers' | 'following' | 'badges'>('posts');

  const stats: { id: typeof tab | null; label: string; value: number }[] = [
    { id: 'posts', label: t('stat_posts'), value: profile.stats.posts },
    { id: 'followers', label: t('stat_followers'), value: followers },
    { id: 'following', label: t('stat_following'), value: profile.stats.following },
    { id: null, label: t('stat_places'), value: profile.stats.places },
  ];

  return (
    <div className="space-y-5">
      <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6 dark:border-stone-800 dark:bg-stone-900">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-start">
          <UserAvatar src={profile.avatar} name={profile.username} size={96} className="ring-4 ring-orange-100" />
          <div className="min-w-0 flex-1 space-y-2">
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="text-2xl font-bold text-slate-900 dark:text-white">{profile.username || t('anonymous')}</h1>
              {profile.guide_slug && (
                <Link href={`/guides/${profile.guide_slug}`} className="flex items-center gap-1 rounded-full bg-teal-50 px-2.5 py-0.5 text-xs font-bold text-teal-700 hover:bg-teal-100">
                  <BadgeCheck className="size-3.5" aria-hidden="true" />
                  {t('tour_guide')}
                </Link>
              )}
              {profile.viewer.follows_you && <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-semibold text-slate-600">{t('follows_you')}</span>}
            </div>
            {profile.bio && <p className="whitespace-pre-line text-sm text-slate-700 dark:text-stone-300">{profile.bio}</p>}
            <p className="flex items-center gap-1.5 text-xs text-slate-500">
              <CalendarDays className="size-3.5" aria-hidden="true" />
              {t('joined', { date: format.dateTime(new Date(profile.joined_at), { month: 'long', year: 'numeric' }) })}
            </p>
          </div>
          {profile.viewer.is_self ? (
            <Link href="/account" className="rounded-xl border border-slate-300 px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50 dark:border-stone-700 dark:text-stone-200">
              {t('edit_profile')}
            </Link>
          ) : (
            <FollowButton userId={profile.id} initial={profile.viewer.is_following} onChange={(_, n) => setFollowers(n)} />
          )}
        </div>

        <dl className="mt-5 grid grid-cols-4 divide-x divide-slate-100 rounded-xl bg-slate-50 py-3 text-center dark:divide-stone-800 dark:bg-stone-950">
          {stats.map((s) => (
            <div key={s.label}>
              {s.id ? (
                <button type="button" onClick={() => setTab(s.id!)} className="w-full">
                  <dd className="text-lg font-bold text-slate-900 dark:text-white">{format.number(s.value, { notation: 'compact' })}</dd>
                  <dt className="text-xs text-slate-500">{s.label}</dt>
                </button>
              ) : (
                <>
                  <dd className="flex items-center justify-center gap-1 text-lg font-bold text-slate-900 dark:text-white">
                    <MapPinned className="size-4 text-orange-600" aria-hidden="true" />
                    {s.value}
                  </dd>
                  <dt className="text-xs text-slate-500">{s.label}</dt>
                </>
              )}
            </div>
          ))}
        </dl>

        {profile.badges.length > 0 && (
          <div className="mt-4 flex flex-wrap gap-2">
            {profile.badges.slice(0, 6).map((b) => (
              <span key={b.code} title={b.description} className="flex items-center gap-1.5 rounded-full border border-amber-200 bg-amber-50 px-3 py-1 text-xs font-semibold text-amber-800">
                <span aria-hidden="true">{b.icon || '🏅'}</span>
                {b.name}
              </span>
            ))}
            {profile.badges.length > 6 && (
              <button type="button" onClick={() => setTab('badges')} className="rounded-full px-3 py-1 text-xs font-semibold text-slate-600 hover:bg-slate-100">
                +{profile.badges.length - 6}
              </button>
            )}
          </div>
        )}
      </section>

      <div role="tablist" className="flex gap-1 overflow-x-auto rounded-xl border border-slate-200 bg-white p-1 dark:border-stone-800 dark:bg-stone-900">
        {(['posts', 'followers', 'following', 'badges'] as const).map((id) => (
          <button
            key={id}
            type="button"
            role="tab"
            aria-selected={tab === id}
            onClick={() => setTab(id)}
            className={cn(
              'shrink-0 rounded-lg px-4 py-2 text-sm font-semibold',
              tab === id ? 'bg-orange-600 text-white' : 'text-slate-600 hover:bg-slate-100 dark:text-stone-300 dark:hover:bg-stone-800',
            )}
          >
            {t(`profile_tab_${id}`)}
          </button>
        ))}
      </div>

      {tab === 'posts' && (
        <CommunityFeed hideTabs initialTab="latest" initialPosts={initialPosts} initialCursor={initialCursor} filter={{ userId: profile.id }} />
      )}
      {(tab === 'followers' || tab === 'following') && <ConnectionsList key={tab} userId={profile.id} type={tab} />}
      {tab === 'badges' &&
        (profile.badges.length === 0 ? (
          <p className="rounded-2xl border border-dashed border-slate-300 bg-white p-8 text-center text-sm text-slate-500">{t('no_badges')}</p>
        ) : (
          <ul className="grid gap-3 sm:grid-cols-2">
            {profile.badges.map((b) => (
              <li key={b.code} className="flex items-start gap-3 rounded-2xl border border-slate-200 bg-white p-4 dark:border-stone-800 dark:bg-stone-900">
                <span className="flex size-12 shrink-0 items-center justify-center rounded-full bg-amber-50 text-2xl" aria-hidden="true">
                  {b.icon || <Award className="size-6 text-amber-600" />}
                </span>
                <div>
                  <p className="font-semibold text-slate-900 dark:text-white">{b.name}</p>
                  {b.description && <p className="text-xs text-slate-500">{b.description}</p>}
                  <p className="mt-1 text-[11px] text-slate-400">{format.dateTime(new Date(b.awarded_at), { dateStyle: 'medium' })}</p>
                </div>
              </li>
            ))}
          </ul>
        ))}
    </div>
  );
}
