import type { Metadata } from 'next';
import { getTranslations } from 'next-intl/server';
import { redirect } from '@/i18n/navigation';
import { checkUser } from '@/lib/auth';
import prisma from '@/lib/prisma';
import { makeCursor } from '@/lib/community/core';
import { postInclude, serializePosts } from '@/lib/community/posts';
import { getMyItineraryOptions } from '@/lib/community/queries';
import { getRelationOptions } from '@/lib/partner/service-pages';
import { MyPostsClient } from '@/components/account/MyPostsClient';
import type { ComposerOptions } from '@/components/community/PostEditorDialog';

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('account');
  return { title: t('nav_posts'), robots: { index: false } };
}

export default async function MyPostsPage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  const userId = await checkUser();
  if (!userId) redirect({ href: '/auth/login?next=/account/posts', locale });

  const [rawPosts, publishedCount, pendingCount, hiddenCount, relation, itineraries] = await Promise.all([
    prisma.post.findMany({
      where: { user_id: userId!, status: { not: 'deleted' } },
      orderBy: [{ created_at: 'desc' }, { id: 'desc' }],
      take: 13,
      include: postInclude,
    }),
    prisma.post.count({ where: { user_id: userId!, status: 'published' } }),
    prisma.post.count({ where: { user_id: userId!, status: 'pending_review' } }),
    prisma.post.count({ where: { user_id: userId!, status: 'hidden' } }),
    getRelationOptions(locale),
    getMyItineraryOptions(userId!),
  ]);

  const hasMore = rawPosts.length > 12;
  const rows = rawPosts.slice(0, 12);
  const initialCursor = hasMore ? makeCursor(rows[rows.length - 1]) : null;
  const initialPosts = await serializePosts(rows, userId!, locale);

  const editorOptions: ComposerOptions = {
    tags: [
      ...relation.attractions.map((a) => ({ type: 'attraction' as const, id: a.id, name: a.name, hint: a.district })),
      ...relation.specialties.map((s) => ({ type: 'specialty' as const, id: s.id, name: s.name })),
    ],
    itineraries,
  };

  return (
    <MyPostsClient
      initialPosts={initialPosts}
      initialCursor={initialCursor}
      initialCounts={{ published: publishedCount, pending_review: pendingCount, hidden: hiddenCount }}
      editorOptions={editorOptions}
      locale={locale}
    />
  );
}
