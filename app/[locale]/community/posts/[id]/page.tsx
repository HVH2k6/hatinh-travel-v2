import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { getTranslations } from 'next-intl/server';
import { ArrowLeft } from 'lucide-react';
import { Link } from '@/i18n/navigation';
import { checkUser } from '@/lib/auth';
import { buildMetadata } from '@/lib/seo';
import { getMyItineraryOptions, getPostForViewer } from '@/lib/community/queries';
import { getRelationOptions } from '@/lib/partner/service-pages';
import { PostCard } from '@/components/community/PostCard';
import type { ComposerOptions } from '@/components/community/PostEditorDialog';

interface Props {
  params: Promise<{ locale: string; id: string }>;
  searchParams: Promise<{ comment?: string }>;
}

export async function generateMetadata(props: Props): Promise<Metadata> {
  const { locale, id } = await props.params;
  const [t, post] = await Promise.all([getTranslations({ locale, namespace: 'community' }), getPostForViewer(id, null, locale)]);
  if (!post) return { title: t('post_not_found'), robots: { index: false } };

  const name = post.author.username || t('anonymous');
  const excerpt = post.content.replace(/\s+/g, ' ').trim();
  return buildMetadata({
    locale,
    paths: `/community/posts/${post.id}`,
    title: post.title ? `${post.title} – ${name}` : t('post_meta_title', { name, excerpt: excerpt.slice(0, 60) || t('post_meta_photos') }),
    description: excerpt.slice(0, 160) || t('meta_desc'),
    image: post.media[0]?.url,
    type: 'article',
    publishedTime: post.created_at.toISOString(),
  });
}

export default async function PostDetailPage(props: Props) {
  const [{ locale, id }, { comment }] = await Promise.all([props.params, props.searchParams]);
  const viewerId = await checkUser();
  const [t, post] = await Promise.all([getTranslations({ locale, namespace: 'community' }), getPostForViewer(id, viewerId, locale)]);
  if (!post) notFound();

  // Tác giả xem bài của mình: chuẩn bị dữ liệu cho hộp thoại sửa bài
  let editorOptions: ComposerOptions | null = null;
  if (post.viewer.is_author && viewerId) {
    const [relation, itineraries] = await Promise.all([getRelationOptions(locale), getMyItineraryOptions(viewerId)]);
    editorOptions = {
      tags: [
        ...relation.attractions.map((a) => ({ type: 'attraction' as const, id: a.id, name: a.name, hint: a.district })),
        ...relation.specialties.map((s) => ({ type: 'specialty' as const, id: s.id, name: s.name })),
      ],
      itineraries,
    };
  }

  return (
    <div className="min-h-screen bg-slate-100 dark:bg-stone-950">
      <div className="mx-auto max-w-2xl space-y-4 px-4 py-6 pb-20">
        <Link href="/community" className="inline-flex items-center gap-1 text-sm font-medium text-slate-500 hover:text-orange-600">
          <ArrowLeft className="size-4" aria-hidden="true" />
          {t('back_to_feed')}
        </Link>
        <PostCard post={post} detail highlightCommentId={comment || null} editorOptions={editorOptions} />
      </div>
    </div>
  );
}
