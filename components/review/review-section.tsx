'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { ImageIcon, MessageSquare } from 'lucide-react';
import { useLocale, useTranslations } from 'next-intl';
import { Button } from '@/components/ui/button';
import { IRatingSummary, IReview } from '@/interface/IReview';
import { usePathname, useRouter } from '@/i18n/navigation';
import { useAuth } from '@/providers/auth-provider';
import { cn } from '@/lib/utils';
import ReviewForm from './review-form';
import ReviewItem from './review-item';
import { RatingStars } from './rating-stars';

interface ReviewSectionProps {
  type: 'product' | 'shop' | 'location' | 'local-specialty' | 'cultural-art';
  id: string;
}

type Filter = { rating: number | null; hasImage: boolean; sort: 'newest' | 'helpful' };

const chip = (active: boolean) =>
  cn(
    'flex h-9 items-center gap-1 rounded-md border px-3 text-sm font-medium transition-colors',
    active ? 'border-slate-900 bg-slate-900 text-white' : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50',
  );

export default function ReviewSection({ type, id }: ReviewSectionProps) {
  const t = useTranslations('reviews');
  const locale = useLocale();
  const router = useRouter();
  const pathname = usePathname();
  const { user } = useAuth();

  const [reviews, setReviews] = useState<IReview[]>([]);
  const [summary, setSummary] = useState<IRatingSummary | null>(null);
  const [filter, setFilter] = useState<Filter>({ rating: null, hasImage: false, sort: 'newest' });
  const [currentPage, setCurrentPage] = useState(1);
  const [lastPage, setLastPage] = useState(1);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(false);
  const [showForm, setShowForm] = useState(false);
  const [editingReview, setEditingReview] = useState<IReview | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const fetchSummary = useCallback(async () => {
    try {
      const res = await fetch(`/api/reviews/summary?type=${type}&id=${id}`);
      const json = await res.json();
      if (json.success) setSummary(json.data);
    } catch {}
  }, [type, id]);

  const fetchReviewsList = useCallback(
    async (page: number, f: Filter) => {
      setLoading(true);
      try {
        const params = new URLSearchParams({ type, id, page: String(page), limit: '10', sort: f.sort });
        if (f.rating !== null) params.set('rating', String(f.rating));
        if (f.hasImage) params.set('has_image', '1');
        const res = await fetch(`/api/reviews?${params}`, { headers: { 'Accept-Language': locale } });
        const json = await res.json();
        if (json.success && json.data) {
          setReviews((prev) => (page === 1 ? json.data.data : [...prev, ...json.data.data]));
          setCurrentPage(json.data.current_page);
          setLastPage(json.data.last_page);
          setTotal(json.data.total);
        }
      } catch (err) {
        console.error('Lỗi lấy danh sách review:', err);
      } finally {
        setLoading(false);
      }
    },
    [type, id, locale],
  );

  useEffect(() => {
    fetchSummary();
  }, [fetchSummary]);

  useEffect(() => {
    fetchReviewsList(1, filter);
  }, [filter, fetchReviewsList]);

  const openForm = () => {
    if (!user) {
      router.push(`/auth/login?next=${encodeURIComponent(pathname)}`);
      return;
    }
    setNotice(null);
    // Đã có đánh giá → mở chế độ sửa thay vì viết mới
    const mine = reviews.find((r) => r.user.id === user.id);
    setEditingReview(mine ?? null);
    setShowForm(true);
  };

  const handleReviewSuccess = () => {
    setShowForm(false);
    setEditingReview(null);
    setNotice(null);
    fetchSummary();
    fetchReviewsList(1, filter);
  };

  const handleDeleteSuccess = (reviewId: string) => {
    setReviews((prev) => prev.filter((item) => item.id !== reviewId));
    fetchSummary();
  };

  const maxBar = summary ? Math.max(1, ...Object.values(summary.distribution)) : 1;

  return (
    <section aria-labelledby="reviews-heading" className="flex flex-col gap-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 id="reviews-heading" className="flex items-center gap-2 text-xl font-semibold text-slate-900">
          <MessageSquare className="size-5 text-orange-700" aria-hidden="true" />
          {t('title')}
          {summary && summary.count > 0 && <span className="text-base font-normal text-slate-500">({summary.count})</span>}
        </h2>
        {!showForm && <Button onClick={openForm}>{t('write')}</Button>}
      </div>

      {/* Tóm tắt điểm */}
      {summary && summary.count > 0 && (
        <div className="grid gap-6 rounded-xl border border-slate-200 bg-white p-5 sm:grid-cols-[auto_1fr] sm:items-center">
          <div className="flex flex-col items-center gap-1 sm:px-4">
            <span className="text-4xl font-semibold text-slate-900">{summary.avg.toFixed(1)}</span>
            <RatingStars value={summary.avg} size="md" />
            <span className="text-sm text-slate-500">{t('count', { count: summary.count })}</span>
          </div>
          <ul className="flex flex-col gap-1.5">
            {([5, 4, 3, 2, 1] as const).map((star) => (
              <li key={star}>
                <button
                  type="button"
                  onClick={() => setFilter((f) => ({ ...f, rating: f.rating === star ? null : star }))}
                  className="flex w-full items-center gap-3 rounded text-sm text-slate-600 hover:text-slate-900"
                  aria-label={t('filter_star_label', { star, count: summary.distribution[star] })}
                >
                  <span className="w-3 text-right">{star}</span>
                  <span className="h-2 flex-1 overflow-hidden rounded-full bg-slate-100">
                    <span
                      className="block h-full rounded-full bg-amber-500"
                      style={{ width: `${(summary.distribution[star] / maxBar) * 100}%` }}
                    />
                  </span>
                  <span className="w-8 text-right tabular-nums">{summary.distribution[star]}</span>
                </button>
              </li>
            ))}
          </ul>
        </div>
      )}

      {showForm && (
        <ReviewForm
          type={type}
          id={id}
          editData={editingReview}
          onSuccess={handleReviewSuccess}
          onAlreadyReviewed={() => {
            setShowForm(false);
            setNotice(t('already_reviewed'));
          }}
          onCancel={() => {
            setShowForm(false);
            setEditingReview(null);
          }}
        />
      )}

      {notice && (
        <p role="status" className="rounded-md border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900">
          {notice}
        </p>
      )}

      {/* Bộ lọc */}
      <div className="flex flex-wrap items-center gap-2">
        <button type="button" className={chip(filter.rating === null && !filter.hasImage)} onClick={() => setFilter((f) => ({ ...f, rating: null, hasImage: false }))}>
          {t('all')}
        </button>
        {[5, 4, 3, 2, 1].map((star) => (
          <button
            key={star}
            type="button"
            aria-pressed={filter.rating === star}
            className={chip(filter.rating === star)}
            onClick={() => setFilter((f) => ({ ...f, rating: f.rating === star ? null : star }))}
          >
            {t('stars', { star })}
          </button>
        ))}
        <button
          type="button"
          aria-pressed={filter.hasImage}
          className={chip(filter.hasImage)}
          onClick={() => setFilter((f) => ({ ...f, hasImage: !f.hasImage }))}
        >
          <ImageIcon className="size-4" aria-hidden="true" />
          {t('with_photos')}
        </button>
        <label className="ml-auto flex items-center gap-2 text-sm text-slate-600">
          <span className="sr-only sm:not-sr-only">{t('sort_label')}</span>
          <select
            value={filter.sort}
            onChange={(e) => setFilter((f) => ({ ...f, sort: e.target.value as Filter['sort'] }))}
            className="h-9 rounded-md border border-slate-200 bg-white px-2 text-sm text-slate-900"
          >
            <option value="newest">{t('sort_newest')}</option>
            <option value="helpful">{t('sort_helpful')}</option>
          </select>
        </label>
      </div>

      {/* Danh sách */}
      <div className="flex flex-col gap-4">
        {reviews.map((review) => (
          <ReviewItem
            key={review.id}
            review={review}
            currentUserId={user?.id}
            onDeleteSuccess={handleDeleteSuccess}
            onUpdateClick={(rev) => {
              setEditingReview(rev);
              setShowForm(true);
              document.getElementById('reviews-heading')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
            }}
          />
        ))}
        {!loading && reviews.length === 0 && (
          <p className="rounded-xl border border-dashed border-slate-200 p-6 text-center text-sm text-slate-500">
            {filter.rating !== null || filter.hasImage ? t('empty_filtered') : t('empty')}
          </p>
        )}
      </div>

      {currentPage < lastPage && (
        <div className="flex justify-center">
          <Button variant="outline" onClick={() => fetchReviewsList(currentPage + 1, filter)} disabled={loading}>
            {loading ? t('loading') : t('load_more', { count: total - reviews.length })}
          </Button>
        </div>
      )}
    </section>
  );
}
