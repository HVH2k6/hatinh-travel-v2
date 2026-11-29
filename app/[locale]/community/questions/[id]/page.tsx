import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { getTranslations } from 'next-intl/server';
import { ArrowLeft, MapPin, MessageCircleQuestion } from 'lucide-react';
import { Link } from '@/i18n/navigation';
import { checkUser } from '@/lib/auth';
import { buildMetadata } from '@/lib/seo';
import { getQuestionThread } from '@/lib/community/queries';
import { JsonLd } from '@/components/seo/json-ld';
import { AnswerThread } from '@/components/community/AnswerThread';
import { RelativeTime, UserAvatar } from '@/components/community/shared';
import { ReportDialog } from '@/components/report/report-dialog';

interface Props {
  params: Promise<{ locale: string; id: string }>;
}

export async function generateMetadata(props: Props): Promise<Metadata> {
  const { locale, id } = await props.params;
  const [t, q] = await Promise.all([getTranslations({ locale, namespace: 'community' }), getQuestionThread(id, null, locale)]);
  if (!q) return { title: t('question_not_found'), robots: { index: false } };
  return buildMetadata({
    locale,
    paths: `/community/questions/${q.id}`,
    title: q.content.slice(0, 70),
    description: q.answers[0]?.content.slice(0, 160) || t('question_meta_desc', { name: q.target?.name || '' }),
    noIndex: q.answers.length === 0,
  });
}

export default async function QuestionPage(props: Props) {
  const { locale, id } = await props.params;
  const viewerId = await checkUser();
  const [t, q] = await Promise.all([getTranslations({ locale, namespace: 'community' }), getQuestionThread(id, viewerId, locale)]);
  if (!q) notFound();

  // Dữ liệu có cấu trúc QAPage giúp câu hỏi hiện đẹp trên kết quả tìm kiếm
  const accepted = q.answers.find((a) => a.is_accepted);
  const qaLd =
    q.answers.length > 0
      ? {
          '@context': 'https://schema.org',
          '@type': 'QAPage',
          mainEntity: {
            '@type': 'Question',
            name: q.content.slice(0, 110),
            text: q.content,
            answerCount: q.answers.length,
            dateCreated: q.created_at.toISOString(),
            author: { '@type': 'Person', name: q.author.username || t('anonymous') },
            ...(accepted ? { acceptedAnswer: { '@type': 'Answer', text: accepted.content, upvoteCount: accepted.helpful_count } } : {}),
            suggestedAnswer: q.answers
              .filter((a) => !a.is_accepted)
              .slice(0, 5)
              .map((a) => ({ '@type': 'Answer', text: a.content, upvoteCount: a.helpful_count })),
          },
        }
      : null;

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-stone-950">
      {qaLd && <JsonLd data={[qaLd]} />}
      <div className="mx-auto max-w-2xl space-y-4 px-4 py-6 pb-20">
        <Link href={q.target?.href || '/community'} className="inline-flex items-center gap-1 text-sm font-medium text-slate-500 hover:text-orange-600">
          <ArrowLeft className="size-4" aria-hidden="true" />
          {q.target ? q.target.name : t('back_to_feed')}
        </Link>

        <article className="space-y-5 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6 dark:border-stone-800 dark:bg-stone-900">
          <header className="space-y-3">
            {q.target && (
              <Link href={q.target.href} className="inline-flex items-center gap-1 rounded-full bg-teal-50 px-3 py-1 text-xs font-semibold text-teal-700 hover:bg-teal-100">
                <MapPin className="size-3.5" aria-hidden="true" />
                {q.target.name}
              </Link>
            )}
            <h1 className="flex gap-2 text-xl font-bold text-slate-900 dark:text-white">
              <MessageCircleQuestion className="mt-0.5 size-6 shrink-0 text-orange-600" aria-hidden="true" />
              {q.content}
            </h1>
            <div className="flex items-center gap-2 text-xs text-slate-500">
              <Link href={`/community/users/${q.author.id}`} className="flex items-center gap-1.5 hover:underline">
                <UserAvatar src={q.author.avatar} name={q.author.username} size={24} />
                {q.author.username || t('anonymous')}
              </Link>
              ·
              <RelativeTime date={q.created_at} />
              {!q.viewer.is_author && q.status === 'published' && <ReportDialog targetType="question" targetId={q.id} trigger="link" className="ml-auto" />}
            </div>
            {q.status !== 'published' && <p className="rounded-lg bg-amber-50 p-2.5 text-xs text-amber-800">{t('status_pending_review')}</p>}
          </header>

          <div className="border-t border-slate-100 pt-4 dark:border-stone-800">
            <h2 className="mb-3 font-bold text-slate-900 dark:text-white">{t('answers_title', { count: q.answers.length })}</h2>
            <AnswerThread questionId={q.id} initialAnswers={q.answers} isQuestionAuthor={q.viewer.is_author} />
          </div>
        </article>
      </div>
    </div>
  );
}
