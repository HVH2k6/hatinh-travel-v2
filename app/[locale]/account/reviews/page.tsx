import { Metadata } from 'next';
import { getFormatter, getLocale, getTranslations } from 'next-intl/server';
import { MessageSquareText, Star } from 'lucide-react';
import { Link, redirect } from '@/i18n/navigation';
import prisma from '@/lib/prisma';
import { checkUser } from '@/lib/auth';
import { loadTargetCards, reviewTypeToTarget, targetKey, type TargetRef } from '@/lib/favorites';
import { EmptyState } from '@/components/layout/empty-state';

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('account');
  return { title: t('reviews_title'), robots: { index: false } };
}

export default async function MyReviewsPage() {
  const locale = await getLocale();
  const userId = await checkUser();
  if (!userId) redirect({ href: '/auth/login?next=/account/reviews', locale });

  const t = await getTranslations('account');
  const format = await getFormatter();

  const reviews = await prisma.review.findMany({
    where: { user_id: userId! },
    orderBy: { created_at: 'desc' },
    take: 100,
  });

  const refs: TargetRef[] = reviews.flatMap((r) => {
    const type = reviewTypeToTarget(r.reviewable_type);
    return type ? [{ type, id: r.reviewable_id }] : [];
  });
  const targets = await loadTargetCards(locale, refs);

  return (
    <div className="flex flex-col gap-5">
      <div className="flex flex-col gap-1">
        <h2 className="text-xl font-semibold text-slate-900">{t('reviews_title')}</h2>
        <p className="text-sm text-slate-600">{t('reviews_desc')}</p>
      </div>

      {reviews.length === 0 ? (
        <EmptyState icon={<MessageSquareText className="size-6" aria-hidden="true" />} title={t('reviews_empty')} />
      ) : (
        <ul className="flex flex-col gap-3">
          {reviews.map((review) => {
            const type = reviewTypeToTarget(review.reviewable_type);
            const target = type ? targets.get(targetKey(type, review.reviewable_id)) : undefined;
            return (
              <li key={review.id} className="flex flex-col gap-3 rounded-xl border border-slate-200 bg-white p-5">
                <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
                  {target ? (
                    <Link href={target.href} className="font-semibold text-slate-900 hover:text-orange-700">
                      {target.title}
                    </Link>
                  ) : (
                    <span className="font-semibold text-slate-500">{t('item_removed')}</span>
                  )}
                  {type && (
                    <span className="rounded-md bg-slate-100 px-2 py-0.5 text-xs font-semibold text-slate-700">{t(`type_${type}`)}</span>
                  )}
                  {review.is_approved === false && (
                    <span className="rounded-md bg-amber-50 px-2 py-0.5 text-xs font-semibold text-amber-800">{t('pending_review')}</span>
                  )}
                </div>
                <div className="flex items-center gap-3 text-sm text-slate-600">
                  <span className="flex items-center gap-0.5" aria-label={`${review.rating}/5`}>
                    {Array.from({ length: 5 }, (_, i) => (
                      <Star
                        key={i}
                        className={i < review.rating ? 'size-4 fill-amber-500 text-amber-500' : 'size-4 text-slate-300'}
                        aria-hidden="true"
                      />
                    ))}
                  </span>
                  <span>{format.dateTime(review.created_at, { dateStyle: 'medium' })}</span>
                </div>
                {review.review_content && (
                  <p className="whitespace-pre-line text-sm leading-relaxed text-slate-700">{review.review_content}</p>
                )}
                {review.reply_message && (
                  <p className="rounded-md bg-slate-50 p-3 text-sm text-slate-700">
                    <span className="font-semibold text-slate-900">{t('reply_from')} </span>
                    {review.reply_message}
                  </p>
                )}
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
