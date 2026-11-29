import type { Metadata } from 'next';
import { Bus, Car, Info, Phone, Plane, Route, TrainFront, type LucideIcon } from 'lucide-react';
import { getTranslations } from 'next-intl/server';
import { Link } from '@/i18n/navigation';
import { PageHeader } from '@/components/layout/page-header';
import { WeatherCard } from '@/components/sections/weather-card';
import { getPracticalContent } from '@/content/practical';
import { cn } from '@/lib/utils';
import { buildMetadata } from '@/lib/seo';

interface PageProps {
  params: Promise<{ locale: string }>;
}

const TRANSPORT_ICONS: LucideIcon[] = [Plane, TrainFront, Bus, Car, Route];

const TONE = {
  good: 'border-teal-200 bg-teal-50 text-teal-900',
  mixed: 'border-slate-200 bg-white text-slate-900',
  caution: 'border-amber-200 bg-amber-50 text-amber-950',
} as const;

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: 'practical' });
  return buildMetadata({ locale, paths: '/thong-tin-thuc-te', title: t('title'), description: getPracticalContent(locale).intro });
}

export default async function PracticalInfoPage({ params }: PageProps) {
  const { locale } = await params;
  const t = await getTranslations('practical');
  const c = getPracticalContent(locale);

  return (
    <>
      <PageHeader title={t('title')} description={c.intro} crumbs={[{ label: t('title') }]} />
      <div className="mx-auto grid max-w-[1200px] gap-10 px-4 py-10 sm:px-6 lg:grid-cols-[minmax(0,1fr)_320px]">
        <div className="flex flex-col gap-12">
          <section aria-labelledby="transport" className="flex flex-col gap-4">
            <h2 id="transport" className="text-2xl font-semibold text-slate-900">{c.transport.title}</h2>
            <ul className="grid gap-4 sm:grid-cols-2">
              {c.transport.items.map((item, i) => {
                const Icon = TRANSPORT_ICONS[i] ?? Route;
                return (
                  <li key={item.title} className="flex gap-4 rounded-xl border border-slate-200 bg-white p-5">
                    <Icon className="mt-0.5 size-5 shrink-0 text-orange-700" aria-hidden="true" />
                    <div className="flex flex-col gap-1">
                      <h3 className="font-semibold text-slate-900">{item.title}</h3>
                      <p className="text-sm leading-relaxed text-slate-600">{item.body}</p>
                    </div>
                  </li>
                );
              })}
            </ul>
          </section>

          <section aria-labelledby="seasons" className="flex flex-col gap-4">
            <h2 id="seasons" className="text-2xl font-semibold text-slate-900">{c.seasons.title}</h2>
            <ol className="grid gap-4 sm:grid-cols-2">
              {c.seasons.items.map((item) => (
                <li key={item.months} className={cn('flex flex-col gap-1 rounded-xl border p-5', TONE[item.tone])}>
                  <span className="text-sm font-semibold opacity-80">{item.months}</span>
                  <h3 className="text-lg font-semibold">{item.title}</h3>
                  <p className="text-sm leading-relaxed opacity-90">{item.body}</p>
                </li>
              ))}
            </ol>
          </section>

          <section aria-labelledby="tips" className="flex flex-col gap-4">
            <h2 id="tips" className="text-2xl font-semibold text-slate-900">{c.tips.title}</h2>
            <ul className="flex flex-col gap-2 rounded-xl border border-slate-200 bg-white p-5 text-sm text-slate-700">
              {c.tips.items.map((tip) => (
                <li key={tip} className="flex gap-3">
                  <span className="mt-2 size-1.5 shrink-0 rounded-full bg-orange-700" aria-hidden="true" />
                  {tip}
                </li>
              ))}
            </ul>
          </section>

          <p className="flex gap-3 rounded-xl border border-slate-200 bg-slate-100 p-4 text-sm text-slate-600">
            <Info className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
            <span>
              {c.disclaimer} <span className="text-slate-400">· {c.updated}</span>
            </span>
          </p>
        </div>

        <aside className="flex flex-col gap-4 lg:sticky lg:top-24 lg:self-start">
          <section aria-labelledby="emergency" className="flex flex-col gap-3 rounded-xl border border-red-200 bg-white p-5">
            <h2 id="emergency" className="flex items-center gap-2 text-base font-semibold text-slate-900">
              <Phone className="size-4 text-red-700" aria-hidden="true" />
              {c.emergency.title}
            </h2>
            <ul className="grid grid-cols-2 gap-2">
              {c.emergency.numbers.map((n) => (
                <li key={n.number}>
                  <a href={`tel:${n.number}`} className="flex flex-col rounded-md border border-slate-200 px-3 py-2 hover:bg-red-50">
                    <span className="text-xl font-semibold text-red-700">{n.number}</span>
                    <span className="text-xs text-slate-600">{n.label}</span>
                  </a>
                </li>
              ))}
            </ul>
            <p className="text-xs text-slate-500">{c.emergency.note}</p>
          </section>
          <WeatherCard variant="light" />
          <Link
            href="/ban-do"
            className="flex h-11 items-center justify-center rounded-md bg-slate-900 text-sm font-semibold text-white transition-colors hover:bg-slate-800"
          >
            {t('open_map')}
          </Link>
        </aside>
      </div>
    </>
  );
}
