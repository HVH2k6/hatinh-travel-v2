import Image from 'next/image';
import { Metadata } from 'next';
import { getTranslations } from 'next-intl/server';
import { PageHeader } from '@/components/layout/page-header';
import { timelineMilestones } from '@/data/timeline';
import { buildMetadata } from '@/lib/seo';

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: 'pages' });
  return buildMetadata({ locale, paths: '/about', title: t('about_title'), description: t('about_desc') });
}

export default async function AboutPage() {
  const t = await getTranslations('pages');
  const about = await getTranslations('home.about');
  const welcome = await getTranslations('home.welcome');
  const timeline = await getTranslations('home.timeline');

  return (
    <>
      <PageHeader title={t('about_title')} description={t('about_desc')} crumbs={[{ label: t('about_title') }]} />

      <div className="mx-auto flex max-w-[1200px] flex-col gap-16 px-4 py-12 pb-20 sm:px-6">
        <section className="grid items-center gap-10 lg:grid-cols-2">
          <div className="relative aspect-16/11 overflow-hidden rounded-xl bg-slate-100">
            <Image
              src="https://images.unsplash.com/photo-1507525428034-b723cf961d3e?w=1200&auto=format&fit=crop"
              alt=""
              fill
              sizes="(min-width: 1024px) 50vw, 100vw"
              className="object-cover"
            />
          </div>
          <div className="flex flex-col gap-4">
            <span className="text-sm font-medium text-orange-700">{about('section_tag')}</span>
            <h2 className="text-2xl font-semibold tracking-tight text-slate-900 sm:text-3xl">{about('heading')}</h2>
            <p className="text-base leading-relaxed text-slate-700">{welcome('description')}</p>
            <p className="text-base leading-relaxed text-slate-700">{about('paragraph_1')}</p>
            <p className="text-base leading-relaxed text-slate-700">{about('paragraph_2')}</p>
          </div>
        </section>

        <section className="flex flex-col gap-8">
          <div className="flex flex-col gap-1.5">
            <h2 className="text-2xl font-semibold tracking-tight text-slate-900 sm:text-3xl">{timeline('heading')}</h2>
            <p className="text-base text-slate-600">{timeline('subtitle')}</p>
          </div>
          <ol className="relative flex flex-col gap-6 border-l border-slate-200 pl-6">
            {timelineMilestones.map((item) => (
              <li key={item.key} className="relative">
                <span className="absolute -left-[31px] top-1.5 size-3 rounded-full border-2 border-white bg-orange-700 ring-1 ring-orange-700" aria-hidden="true" />
                <div className="flex flex-col gap-1 rounded-xl border border-slate-200 bg-white p-5">
                  <span className="text-sm font-semibold text-orange-700">{item.year}</span>
                  <h3 className="text-lg font-semibold text-slate-900">{timeline(`${item.key}_title`)}</h3>
                  <p className="text-sm leading-relaxed text-slate-600">{timeline(`${item.key}_desc`)}</p>
                </div>
              </li>
            ))}
          </ol>
        </section>
      </div>
    </>
  );
}
