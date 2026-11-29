import Image from 'next/image';
import { Search } from 'lucide-react';
import { getLocale, getTranslations } from 'next-intl/server';
import { Link } from '@/i18n/navigation';
import { WeatherCard } from './weather-card';

interface HeroSectionProps {
  suggestions: { label: string; href: string }[];
}

export async function HeroSection({ suggestions }: HeroSectionProps) {
  const t = await getTranslations('home.hero');
  const th = await getTranslations('homepage');
  const locale = await getLocale();

  return (
    <section className="relative isolate overflow-hidden bg-slate-900">
      <Image
        src="https://images.unsplash.com/photo-1779044991881-b1d0763fefe4?q=80&w=2129&auto=format&fit=crop"
        alt=""
        fill
        priority
        sizes="100vw"
        className="-z-10 object-cover opacity-35"
      />
      <div className="mx-auto flex max-w-[1200px] flex-wrap items-end gap-10 px-4 pb-20 pt-16 sm:px-6 lg:pb-24 lg:pt-24">
        <div className="flex min-w-0 flex-[999_1_560px] flex-col gap-5">
          <span className="text-sm font-medium text-orange-200">{th('eyebrow')}</span>
          <h1 className="max-w-3xl text-4xl font-bold leading-tight tracking-tight text-white sm:text-5xl">
            {t('title')}
          </h1>
          <p className="max-w-2xl text-base leading-relaxed text-slate-200 sm:text-lg">{t('description')}</p>

          {/* Gửi GET tới trang tìm kiếm: chạy được cả khi JS chưa tải */}
          <form action={`/${locale}/search`} method="get" role="search" className="mt-2 flex max-w-2xl gap-2 rounded-xl bg-white p-2">
            <label htmlFor="hero-q" className="sr-only">{th('search_label')}</label>
            <div className="flex flex-1 items-center gap-2 px-2 text-slate-500">
              <Search className="size-5 shrink-0" aria-hidden="true" />
              <input
                id="hero-q"
                name="q"
                type="search"
                placeholder={th('search_placeholder')}
                className="h-11 w-full min-w-0 bg-transparent text-base text-slate-900 outline-none placeholder:text-slate-400"
              />
            </div>
            <button
              type="submit"
              className="h-11 rounded-lg bg-orange-700 px-5 text-sm font-semibold text-white transition-colors hover:bg-orange-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-orange-300"
            >
              {th('search_button')}
            </button>
          </form>

          {suggestions.length > 0 && (
            <div className="flex flex-wrap items-center gap-2 text-sm">
              <span className="text-slate-300">{th('suggestions')}</span>
              {suggestions.map((s) => (
                <Link
                  key={s.href}
                  href={s.href}
                  className="rounded-full border border-white/25 px-3 py-1 text-slate-100 transition-colors hover:border-white/60 hover:text-white"
                >
                  {s.label}
                </Link>
              ))}
            </div>
          )}
        </div>
        <div className="w-full flex-[1_1_280px] sm:max-w-sm">
          <WeatherCard />
        </div>
      </div>
    </section>
  );
}
