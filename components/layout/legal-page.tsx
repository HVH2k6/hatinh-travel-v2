import { getFormatter, getLocale, getTranslations } from 'next-intl/server';
import { getLegalDocument } from '@/content/legal';
import { PageHeader } from './page-header';

export async function LegalPage({ kind }: { kind: 'terms' | 'privacy' }) {
  const locale = await getLocale();
  const t = await getTranslations('pages');
  const format = await getFormatter();
  const doc = getLegalDocument(kind, locale);
  const title = t(kind === 'terms' ? 'terms_title' : 'privacy_title');

  return (
    <>
      <PageHeader
        title={title}
        description={t('updated_at', { date: format.dateTime(new Date(doc.updatedAt), { dateStyle: 'long' }) })}
        crumbs={[{ label: title }]}
      />
      <article className="mx-auto flex max-w-3xl flex-col gap-8 px-4 py-10 pb-20 sm:px-6">
        {doc.sections.map((section) => (
          <section key={section.heading} className="flex flex-col gap-3">
            <h2 className="text-xl font-semibold text-slate-900">{section.heading}</h2>
            {section.body.map((paragraph) => (
              <p key={paragraph} className="text-base leading-relaxed text-slate-700">{paragraph}</p>
            ))}
          </section>
        ))}
      </article>
    </>
  );
}
