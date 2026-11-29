import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { getTranslations } from 'next-intl/server';
import { checkUser } from '@/lib/auth';
import { buildMetadata } from '@/lib/seo';
import { listFeed } from '@/lib/community/feed';
import { getPublicProfile } from '@/lib/community/queries';
import { ProfileView } from '@/components/community/ProfileView';

interface Props {
  params: Promise<{ locale: string; id: string }>;
}

export async function generateMetadata(props: Props): Promise<Metadata> {
  const { locale, id } = await props.params;
  const [t, profile] = await Promise.all([getTranslations({ locale, namespace: 'community' }), getPublicProfile(id, null, locale)]);
  if (!profile) return { title: t('user_not_found'), robots: { index: false } };
  const name = profile.username || t('anonymous');
  return buildMetadata({
    locale,
    paths: `/community/users/${profile.id}`,
    title: t('profile_meta_title', { name }),
    description: profile.bio?.slice(0, 160) || t('profile_meta_desc', { name, posts: profile.stats.posts }),
    image: profile.avatar,
    // Hồ sơ chưa có bài viết: không cần lập chỉ mục
    noIndex: profile.stats.posts === 0,
  });
}

export default async function UserProfilePage(props: Props) {
  const { locale, id } = await props.params;
  const viewerId = await checkUser();
  const profile = await getPublicProfile(id, viewerId, locale);
  if (!profile) notFound();

  const feed = await listFeed({ tab: 'latest', viewerId, locale, limit: 10, cursor: null, userId: profile.id });
  const initial = 'error' in feed ? { data: [], next_cursor: null } : feed;

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-stone-950">
      <div className="mx-auto max-w-3xl px-4 py-6 pb-20">
        <ProfileView profile={profile} initialPosts={initial.data} initialCursor={initial.next_cursor} />
      </div>
    </div>
  );
}
