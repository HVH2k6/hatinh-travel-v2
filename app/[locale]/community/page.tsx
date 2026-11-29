import type { Metadata } from 'next';
import { getTranslations } from 'next-intl/server';
import { Award, Gift, Hash, MessageCircleQuestion, QrCode } from 'lucide-react';
import prisma from '@/lib/prisma';
import { Link } from '@/i18n/navigation';
import { checkUser } from '@/lib/auth';
import { buildMetadata } from '@/lib/seo';
import { FEED_TABS, listFeed, trendingHashtags, type FeedTab } from '@/lib/community/feed';
import { loadTagCards } from '@/lib/community/posts';
import { getMyItineraryOptions } from '@/lib/community/queries';
import { getRelationOptions } from '@/lib/partner/service-pages';
import { CommunityFeed } from '@/components/community/CommunityFeed';
import type { ComposerOptions } from '@/components/community/PostComposer';
import { RelativeTime } from '@/components/community/shared';

interface Props {
  params: Promise<{ locale: string }>;
  searchParams: Promise<{ tab?: string; hashtag?: string; tag_type?: string; tag_id?: string }>;
}

export async function generateMetadata(props: Props): Promise<Metadata> {
  const [{ locale }, sp] = await Promise.all([props.params, props.searchParams]);
  const t = await getTranslations({ locale, namespace: 'community' });
  const meta = buildMetadata({ locale, paths: '/community', title: t('meta_title'), description: t('meta_desc') });
  // Trang lọc theo hashtag / thẻ không cần lập chỉ mục riêng
  return sp.hashtag || sp.tag_id || sp.tab ? { ...meta, robots: { index: false, follow: true } } : meta;
}

export default async function CommunityPage(props: Props) {
  const [{ locale }, sp] = await Promise.all([props.params, props.searchParams]);
  const viewerId = await checkUser();
  const t = await getTranslations({ locale, namespace: 'community' });

  const requested = (FEED_TABS as readonly string[]).includes(sp.tab || '') ? (sp.tab as FeedTab) : 'latest';
  // Chưa đăng nhập mà mở tab cần đăng nhập → bảng tin mới nhất
  const tab: FeedTab = !viewerId && (requested === 'following' || requested === 'saved') ? 'latest' : requested;

  const [feed, hashtags, questions, relation, itineraries, me, tagName] = await Promise.all([
    listFeed({ tab, viewerId, locale, limit: 10, cursor: null, hashtag: sp.hashtag, tagType: sp.tag_type, tagId: sp.tag_id }),
    trendingHashtags(),
    prisma.question.findMany({
      where: { status: 'published' },
      orderBy: { created_at: 'desc' },
      take: 5,
      select: { id: true, content: true, answers_count: true, created_at: true },
    }),
    viewerId ? getRelationOptions(locale) : null,
    viewerId ? getMyItineraryOptions(viewerId) : [],
    viewerId ? prisma.user.findUnique({ where: { id: viewerId }, select: { points: true, _count: { select: { user_badges: true } } } }) : null,
    sp.tag_type && sp.tag_id
      ? loadTagCards(locale, [{ target_type: sp.tag_type, target_id: sp.tag_id }]).then((m) => m.get(`${sp.tag_type}:${sp.tag_id}`)?.title)
      : undefined,
  ]);

  const composer: ComposerOptions | null = relation
    ? {
        tags: [
          ...relation.attractions.map((a) => ({ type: 'attraction' as const, id: a.id, name: a.name, hint: a.district })),
          ...relation.specialties.map((s) => ({ type: 'specialty' as const, id: s.id, name: s.name })),
        ],
        itineraries,
      }
    : null;

  const initial = 'error' in feed ? { data: [], next_cursor: null } : feed;

  return (
    <div className="min-h-screen bg-slate-100 dark:bg-stone-950">
      <section className="border-b border-slate-200 bg-white dark:border-stone-800 dark:bg-stone-900">
        <div className="mx-auto max-w-[1200px] px-4 py-8 sm:px-6">
          <p className="text-xs font-bold uppercase tracking-wider text-orange-600">{t('hero_badge')}</p>
          <h1 className="mt-1 text-3xl font-bold tracking-tight text-slate-900 sm:text-4xl dark:text-white">{t('hero_title')}</h1>
          <p className="mt-2 max-w-2xl text-slate-600 dark:text-stone-400">{t('hero_desc')}</p>
        </div>
      </section>

      <div className="mx-auto grid max-w-[1200px] gap-6 px-4 py-6 pb-20 sm:px-6 lg:grid-cols-[minmax(0,1fr)_320px]">
        <main className="min-w-0">
          <CommunityFeed
            key={`${tab}-${sp.hashtag || ''}-${sp.tag_id || ''}`}
            initialTab={tab}
            initialPosts={initial.data}
            initialCursor={initial.next_cursor}
            filter={{ hashtag: sp.hashtag, tagType: sp.tag_type, tagId: sp.tag_id, tagName }}
            composer={composer}
          />
        </main>

        <aside className="space-y-4 lg:sticky lg:top-24 lg:self-start">
          <div className="rounded-2xl border border-orange-200 bg-linear-to-br from-orange-50 to-amber-50 p-5 dark:border-orange-900/40 dark:from-orange-950/30 dark:to-stone-900">
            <h2 className="flex items-center gap-2 font-bold text-slate-900 dark:text-white">
              <Gift className="size-5 text-orange-600" aria-hidden="true" />
              {t('rewards_card_title')}
            </h2>
            {me ? (
              <p className="mt-2 text-sm text-slate-700 dark:text-stone-300">
                {t.rich('rewards_card_points', { points: me.points, badges: me._count.user_badges, b: (c) => <b className="text-orange-700">{c}</b> })}
              </p>
            ) : (
              <p className="mt-2 text-sm text-slate-700 dark:text-stone-300">{t('rewards_card_desc')}</p>
            )}
            <ul className="mt-3 space-y-1.5 text-xs text-slate-600 dark:text-stone-400">
              <li className="flex items-center gap-2">
                <QrCode className="size-4 text-orange-600" aria-hidden="true" />
                {t('rewards_tip_checkin')}
              </li>
              <li className="flex items-center gap-2">
                <Award className="size-4 text-orange-600" aria-hidden="true" />
                {t('rewards_tip_badges')}
              </li>
            </ul>
            <Link href="/account/rewards" className="mt-4 inline-block rounded-xl bg-orange-600 px-4 py-2 text-sm font-bold text-white hover:bg-orange-700">
              {t('rewards_card_cta')}
            </Link>
          </div>

          {hashtags.length > 0 && (
            <div className="rounded-2xl border border-slate-200 bg-white p-5 dark:border-stone-800 dark:bg-stone-900">
              <h2 className="flex items-center gap-2 font-bold text-slate-900 dark:text-white">
                <Hash className="size-5 text-orange-600" aria-hidden="true" />
                {t('trending_hashtags')}
              </h2>
              <div className="mt-3 flex flex-wrap gap-2">
                {hashtags.map((h) => (
                  <Link
                    key={h.tag}
                    href={`/community?hashtag=${encodeURIComponent(h.tag)}`}
                    className="rounded-full bg-slate-100 px-3 py-1 text-xs font-semibold text-slate-700 hover:bg-orange-100 hover:text-orange-700 dark:bg-stone-800 dark:text-stone-300"
                  >
                    #{h.tag} <span className="text-slate-400">{h.count}</span>
                  </Link>
                ))}
              </div>
            </div>
          )}

          {questions.length > 0 && (
            <div className="rounded-2xl border border-slate-200 bg-white p-5 dark:border-stone-800 dark:bg-stone-900">
              <h2 className="flex items-center gap-2 font-bold text-slate-900 dark:text-white">
                <MessageCircleQuestion className="size-5 text-orange-600" aria-hidden="true" />
                {t('recent_questions')}
              </h2>
              <ul className="mt-3 divide-y divide-slate-100 dark:divide-stone-800">
                {questions.map((q) => (
                  <li key={q.id} className="py-2.5">
                    <Link href={`/community/questions/${q.id}`} className="line-clamp-2 text-sm font-medium text-slate-800 hover:text-orange-700 dark:text-stone-200">
                      {q.content}
                    </Link>
                    <p className="mt-0.5 text-xs text-slate-500">
                      {t('answers_count', { count: q.answers_count })} · <RelativeTime date={q.created_at} />
                    </p>
                  </li>
                ))}
              </ul>
            </div>
          )}

          <p className="px-1 text-xs text-slate-500">{t('guidelines')}</p>
        </aside>
      </div>
    </div>
  );
}
