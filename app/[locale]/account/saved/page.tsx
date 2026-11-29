import { Metadata } from 'next';
import { getLocale, getTranslations } from 'next-intl/server';
import { Heart } from 'lucide-react';
import { Link, redirect } from '@/i18n/navigation';
import { checkUser } from '@/lib/auth';
import { FAVORITE_TYPES, isFavoriteType, loadFavoriteCards } from '@/lib/favorites';
import { PlaceCard } from '@/components/cards/place-card';
import { EmptyState } from '@/components/layout/empty-state';
import { cn } from '@/lib/utils';

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('account');
  return { title: t('saved_title'), robots: { index: false } };
}

export default async function SavedPage({
  searchParams,
}: {
  searchParams: Promise<{ [key: string]: string | string[] | undefined }>;
}) {
  const locale = await getLocale();
  const userId = await checkUser();
  if (!userId) redirect({ href: '/auth/login?next=/account/saved', locale });

  const { type } = await searchParams;
  const activeType = isFavoriteType(type) ? type : undefined;
  const t = await getTranslations('account');
  const items = await loadFavoriteCards(userId!, locale, activeType);

  const tabs = [{ value: undefined, label: t('filter_all') }, ...FAVORITE_TYPES.map((v) => ({ value: v, label: t(`type_${v}`) }))];

  return (
    <div className="flex flex-col gap-5">
      <div className="flex flex-col gap-1">
        <h2 className="text-xl font-semibold text-slate-900">{t('saved_title')}</h2>
        <p className="text-sm text-slate-600">{t('saved_desc')}</p>
      </div>

      <nav aria-label={t('saved_title')} className="flex flex-wrap gap-2">
        {tabs.map((tab) => {
          const active = tab.value === activeType;
          return (
            <Link
              key={tab.value ?? 'all'}
              href={tab.value ? `/account/saved?type=${tab.value}` : '/account/saved'}
              aria-current={active ? 'page' : undefined}
              className={cn(
                'flex h-9 items-center rounded-full border px-4 text-sm font-medium transition-colors',
                active ? 'border-slate-900 bg-slate-900 text-white' : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
              )}
            >
              {tab.label}
            </Link>
          );
        })}
      </nav>

      {items.length === 0 ? (
        <EmptyState
          icon={<Heart className="size-6" aria-hidden="true" />}
          title={t('saved_empty')}
          description={t('saved_empty_hint')}
          action={
            <Link href="/tourist-attractions" className="flex h-10 items-center rounded-md bg-orange-700 px-4 text-sm font-semibold text-white hover:bg-orange-800">
              {t('explore')}
            </Link>
          }
        />
      ) : (
        <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 xl:grid-cols-3">
          {items.map((item) => (
            <PlaceCard
              key={`${item.type}:${item.id}`}
              href={item.href}
              title={item.title}
              image={item.image}
              badge={item.badge ?? t(`type_${item.type}`)}
              location={item.location}
              priceLabel={item.priceLabel}
              save={{ type: item.type, id: item.id }}
            />
          ))}
        </div>
      )}
    </div>
  );
}
