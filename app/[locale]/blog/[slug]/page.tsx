import React from 'react';
import type { Metadata } from 'next';
import Image from 'next/image';
import { notFound } from 'next/navigation';
import { Eye, CalendarDays, Clock, User, Info } from 'lucide-react';
import { getFormatter, getTranslations } from 'next-intl/server';
import prisma from '@/lib/prisma';
import { Link } from '@/i18n/navigation';
import { PageHeader } from '@/components/layout/page-header';
import { BlogCard } from '@/components/cards/blog-card';
import { AttractionCard } from '@/components/cards/attraction-card';
import { SectionHeader } from '@/components/layout/section-header';
import { JsonLd } from '@/components/seo/json-ld';
import { getBlogBySlug, getRelatedBlogs } from '@/lib/data/blogs';
import { getAttractionBySlug } from '@/lib/data/attractions';
import { absoluteImage, breadcrumbLd, buildMetadata, localizedUrl, SITE_NAME, toPlainText } from '@/lib/seo';

interface PageProps {
  params: Promise<{ slug: string; locale: string }>;
}

const decode = (slug: string) => decodeURIComponent(slug);

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const { locale, slug } = await params;
  const blog = await getBlogBySlug(decode(slug), locale);
  if (!blog) return { title: 'Not found', robots: { index: false } };

  // Chỉ khai báo hreflang cho ngôn ngữ đã có bản dịch thật
  const paths = Object.fromEntries(Object.entries(blog.slugs).map(([code, s]) => [code, `/blog/${s}`]));
  const ownPath = blog.isFallback ? `/blog/${blog.slugs.vi}` : `/blog/${blog.slug}`;

  return buildMetadata({
    locale,
    paths,
    canonicalPath: ownPath,
    title: blog.name,
    description: blog.summary || toPlainText(blog.parts.map((p) => (p.type === 'html' ? p.html : '')).join(' '), 160),
    image: blog.image,
    type: 'article',
    publishedTime: blog.created_at.toISOString(),
    modifiedTime: blog.updated_at.toISOString(),
    // Bản "dự phòng tiếng Việt" ở ngôn ngữ khác là nội dung trùng: không cho lập chỉ mục
    noIndex: blog.isFallback && locale !== 'vi',
  });
}

export default async function BlogDetailPage({ params }: PageProps) {
  const { locale, slug } = await params;
  const blog = await getBlogBySlug(decode(slug), locale);
  if (!blog) notFound();

  const [t, tb, tc, format] = await Promise.all([
    getTranslations('nav'),
    getTranslations('blog'),
    getTranslations('common'),
    getFormatter(),
  ]);

  // Tăng lượt xem (không chặn render); số hiển thị +1 để khớp
  prisma.blog.update({ where: { id: blog.id }, data: { views: { increment: 1 } } }).catch(console.error);

  const [related, places] = await Promise.all([
    getRelatedBlogs(blog, locale, 3),
    Promise.all(blog.parts.map((p) => (p.type === 'place' ? getAttractionBySlug(p.slug, locale) : null))),
  ]);

  const date = format.dateTime(blog.created_at, { day: '2-digit', month: '2-digit', year: 'numeric' });
  const ownPath = blog.isFallback ? `/blog/${blog.slugs.vi}` : `/blog/${blog.slug}`;

  const articleLd = {
    '@context': 'https://schema.org',
    '@type': 'Article',
    headline: blog.name,
    description: blog.summary,
    image: absoluteImage(blog.image),
    datePublished: blog.created_at.toISOString(),
    dateModified: blog.updated_at.toISOString(),
    inLanguage: blog.isFallback ? 'vi' : locale,
    mainEntityOfPage: localizedUrl(locale, ownPath),
    author: blog.author ? { '@type': 'Person', name: blog.author } : { '@type': 'Organization', name: SITE_NAME },
    publisher: { '@type': 'Organization', name: SITE_NAME },
    articleSection: blog.category?.name,
    keywords: blog.tags.join(', '),
  };

  return (
    <>
      <JsonLd
        data={[
          articleLd,
          breadcrumbLd(locale, [
            { name: t('home'), path: '/' },
            { name: t('guides'), path: '/blog' },
            { name: blog.name, path: ownPath },
          ]),
        ]}
      />
      <PageHeader title={blog.name} crumbs={[{ label: t('guides'), href: '/blog' }, { label: blog.name }]}>
        <div className="flex flex-wrap items-center gap-x-5 gap-y-2 text-sm text-slate-600">
          {blog.category && (
            <Link
              href={`/blog?category=${encodeURIComponent(blog.category.slug)}`}
              className="rounded-full bg-orange-50 px-3 py-1 font-semibold text-orange-700 hover:bg-orange-100"
            >
              {blog.category.name}
            </Link>
          )}
          <span className="inline-flex items-center gap-1.5">
            <User className="size-4" aria-hidden="true" />
            {blog.author || tb('anonymous')}
          </span>
          <span className="inline-flex items-center gap-1.5">
            <CalendarDays className="size-4" aria-hidden="true" />
            <time dateTime={blog.created_at.toISOString()}>{date}</time>
          </span>
          <span className="inline-flex items-center gap-1.5">
            <Clock className="size-4" aria-hidden="true" />
            {tb('min_read', { count: blog.readingMinutes })}
          </span>
          <span className="inline-flex items-center gap-1.5">
            <Eye className="size-4" aria-hidden="true" />
            {tc('views', { count: blog.views + 1 })}
          </span>
        </div>
      </PageHeader>

      <div className="mx-auto grid max-w-[1200px] gap-8 px-4 py-8 pb-20 sm:px-6 lg:grid-cols-[minmax(0,1fr)_280px]">
        <article className="min-w-0 rounded-xl border border-slate-200 bg-white p-5 sm:p-8">
          {blog.isFallback && (
            <p role="note" className="mb-6 flex items-start gap-2 rounded-md bg-amber-50 px-4 py-3 text-sm text-amber-900">
              <Info className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
              {tb('fallback_notice')}
            </p>
          )}

          {blog.image && (
            <div className="relative mb-8 aspect-[21/9] w-full overflow-hidden rounded-xl bg-slate-100">
              <Image src={blog.image} alt={blog.name} fill priority sizes="(min-width: 1024px) 860px, 100vw" className="object-cover" />
            </div>
          )}

          {blog.parts.map((part, index) => {
            if (part.type === 'html') {
              return (
                <div
                  key={index}
                  className="prose prose-slate max-w-none prose-headings:scroll-mt-24 prose-headings:font-semibold prose-headings:text-slate-900 prose-a:text-orange-700 prose-img:rounded-xl"
                  dangerouslySetInnerHTML={{ __html: part.html }}
                />
              );
            }
            const place = places[index];
            return (
              <aside key={index} aria-label={tb('embedded_place')} className="my-6 max-w-sm">
                {place ? <AttractionCard item={place} /> : <p className="text-sm text-slate-500">{tb('place_not_found')}</p>}
              </aside>
            );
          })}

          {blog.tags.length > 0 && (
            <ul className="mt-8 flex flex-wrap gap-2 border-t border-slate-100 pt-6">
              {blog.tags.map((tag) => (
                <li key={tag}>
                  <Link
                    href={`/blog?tag=${encodeURIComponent(tag)}`}
                    className="rounded-full bg-slate-100 px-3 py-1 text-sm text-slate-700 hover:bg-slate-200"
                  >
                    #{tag}
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </article>

        {blog.toc.length > 0 && (
          <aside className="hidden lg:block">
            <nav aria-label={tb('toc')} className="sticky top-24 rounded-xl border border-slate-200 bg-white p-5">
              <p className="mb-3 text-sm font-semibold text-slate-900">{tb('toc')}</p>
              <ol className="space-y-2 text-sm">
                {blog.toc.map((item) => (
                  <li key={item.id} className={item.level === 3 ? 'pl-4' : undefined}>
                    <a href={`#${item.id}`} className="text-slate-600 hover:text-orange-700">
                      {item.text}
                    </a>
                  </li>
                ))}
              </ol>
            </nav>
          </aside>
        )}
      </div>

      {related.length > 0 && (
        <section className="mx-auto max-w-[1200px] px-4 pb-20 sm:px-6">
          <SectionHeader title={tb('related')} />
          <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {related.map((item) => (
              <BlogCard key={item.id} item={item} />
            ))}
          </div>
        </section>
      )}
    </>
  );
}
