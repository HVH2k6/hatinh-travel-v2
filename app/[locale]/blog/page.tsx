import React from 'react';
import { Metadata } from 'next';
import { getTranslations } from 'next-intl/server';
import { BlogCard } from '@/components/cards/blog-card';
import { PageHeader } from '@/components/layout/page-header';
import { EmptyState } from '@/components/layout/empty-state';
import { Pagination } from '@/components/layout/pagination';
import { Link } from '@/i18n/navigation';
import { cn } from '@/lib/utils';
import { getBlogCategories, listBlogs } from '@/lib/data/blogs';
import { buildMetadata } from '@/lib/seo';

type SearchParams = Promise<{ [key: string]: string | string[] | undefined }>;

function single(value: string | string[] | undefined): string | undefined {
  const v = Array.isArray(value) ? value[0] : value;
  return v?.trim() || undefined;
}

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: 'nav' });
  const tp = await getTranslations({ locale, namespace: 'pages' });
  return buildMetadata({ locale, paths: '/blog', title: t('guides'), description: tp('blog_desc') });
}

export default async function BlogListPage({
  params,
  searchParams,
}: {
  params: Promise<{ locale: string }>;
  searchParams: SearchParams;
}) {
  const { locale } = await params;
  const sp = await searchParams;
  const category = single(sp.category);
  const tag = single(sp.tag);
  const pageParam = Number.parseInt(single(sp.page) ?? '1', 10);

  const t = await getTranslations('nav');
  const tp = await getTranslations('pages');
  const tc = await getTranslations('common');
  const tb = await getTranslations('blog');

  const [{ items, page, totalPages }, categories] = await Promise.all([
    listBlogs(locale, { category, tag, page: Number.isFinite(pageParam) ? pageParam : 1 }),
    getBlogCategories(locale),
  ]);

  const hrefFor = (nextPage: number) => {
    const qs = new URLSearchParams();
    if (category) qs.set('category', category);
    if (tag) qs.set('tag', tag);
    if (nextPage > 1) qs.set('page', String(nextPage));
    const s = qs.toString();
    return `/blog${s ? `?${s}` : ''}`;
  };

  const chip = 'rounded-full border px-3.5 py-1.5 text-sm transition-colors';
  const chipIdle = 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50';
  const chipActive = 'border-slate-900 bg-slate-900 font-semibold text-white';

  return (
    <>
      <PageHeader title={t('guides')} description={tp('blog_desc')} crumbs={[{ label: t('guides') }]} />
      <div className="mx-auto max-w-[1200px] px-4 py-8 pb-20 sm:px-6">
        {(categories.length > 0 || tag) && (
          <nav aria-label={tb('filter_label')} className="mb-6 flex flex-wrap items-center gap-2">
            <Link href="/blog" className={cn(chip, !category && !tag ? chipActive : chipIdle)}>
              {tb('all')}
            </Link>
            {categories.map((c) => (
              <Link
                key={c.slug}
                href={`/blog?category=${encodeURIComponent(c.slug)}`}
                aria-current={category === c.slug ? 'page' : undefined}
                className={cn(chip, category === c.slug ? chipActive : chipIdle)}
              >
                {c.name}
              </Link>
            ))}
            {tag && (
              <span className="ml-1 inline-flex items-center gap-2 text-sm text-slate-600">
                {tb('tag_label', { tag })}
                <Link href="/blog" className="font-semibold text-orange-700 hover:text-orange-800">
                  {tb('clear_filter')}
                </Link>
              </span>
            )}
          </nav>
        )}

        {items.length === 0 ? (
          <EmptyState title={tc('empty')} />
        ) : (
          <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
            {items.map((blog) => (
              <BlogCard key={blog.id} item={blog} />
            ))}
          </div>
        )}
        <Pagination page={page} totalPages={totalPages} hrefFor={hrefFor} />
      </div>
    </>
  );
}
