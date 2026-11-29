import {
  Accessibility,
  AlertTriangle,
  BedDouble,
  Car,
  Check,
  Clock,
  Cross,
  Globe,
  MapPin,
  Navigation,
  Phone,
  QrCode,
  Sparkles,
  Star,
  Tent,
  Ticket,
  Users,
  Utensils,
  Waves,
  Wifi,
  type LucideIcon,
} from 'lucide-react';
import { Fragment } from 'react';
import { getTranslations } from 'next-intl/server';
import { Link } from '@/i18n/navigation';
import { Breadcrumb, BreadcrumbItem, BreadcrumbList, BreadcrumbPage, BreadcrumbSeparator } from '@/components/ui/breadcrumb';
import { SaveButton } from '@/components/favorites/save-button';
import { ReportDialog } from '@/components/report/report-dialog';
import ReviewSection from '@/components/review/review-section';
import { AttractionCard } from '@/components/cards/attraction-card';
import { WeatherCard } from '@/components/sections/weather-card';
import type { TouristAttraction } from '@/interface/IAttraction';
import { formatCurrency } from '@/lib/format-currency';
import { directionsUrl, formatDistance } from '@/lib/geo';
import { isOpenNow } from '@/lib/opening-hours';
import { cn } from '@/lib/utils';
import { AttractionGallery } from './gallery';
import { LocationMap } from './location-map';
import { ViewTracker } from './view-tracker';

const AMENITY_ICONS: Record<string, LucideIcon> = {
  car: Car,
  wifi: Wifi,
  utensils: Utensils,
  users: Users,
  accessibility: Accessibility,
  tent: Tent,
  waves: Waves,
  'bed-double': BedDouble,
  cross: Cross,
};

type Nearby = TouristAttraction & { distance_km: number };

interface AttractionDetailProps {
  item: TouristAttraction;
  nearby: Nearby[];
  locale: string;
}

const hhmm = (iso: string | null) => iso?.match(/T(\d{2}:\d{2})/)?.[1] ?? null;

function Section({ id, title, children, className }: { id: string; title: string; children: React.ReactNode; className?: string }) {
  return (
    <section aria-labelledby={id} className={cn('flex flex-col gap-4', className)}>
      <h2 id={id} className="text-xl font-semibold text-slate-900">
        {title}
      </h2>
      {children}
    </section>
  );
}

export async function AttractionDetail({ item, nearby, locale }: AttractionDetailProps) {
  const t = await getTranslations('attraction.detail');
  const tc = await getTranslations('common');
  const tn = await getTranslations('nav');
  const te = await getTranslations('events');
  const tex = await getTranslations('exhibits');

  const images = [item.image, ...(item.sub_image ?? [])].filter((src): src is string => !!src);
  const point = item.location ? ([item.location.lat, item.location.lng] as [number, number]) : null;
  const fullAddress = [item.address.address_detail, item.address.ward].filter(Boolean).join(', ');
  const safeMapUrl = item.address.map_url && /^https?:\/\//.test(item.address.map_url) ? item.address.map_url : null;
  const directions = directionsUrl(point, safeMapUrl, `${item.name}, ${fullAddress || 'Hà Tĩnh'}`);

  const opening = hhmm(item.opening_time);
  const closing = hhmm(item.closing_time);
  const closedForStatus = item.status === 'temporarily_closed';
  const openNow = closedForStatus ? false : isOpenNow(item.opening_time, item.closing_time);

  const priceText =
    item.max_price > 0
      ? item.min_price > 0 && item.min_price !== item.max_price
        ? `${formatCurrency(item.min_price, locale)} – ${formatCurrency(item.max_price, locale)}`
        : formatCurrency(item.max_price, locale)
      : t('free');

  const monthName = (m: number) => new Intl.DateTimeFormat(locale, { month: 'short' }).format(new Date(2024, m - 1, 1));
  const currentMonth = Number(new Intl.DateTimeFormat('en', { month: 'numeric', timeZone: 'Asia/Ho_Chi_Minh' }).format(new Date()));

  return (
    <div className="bg-slate-50 pb-16">
      <div className="mx-auto flex max-w-[1200px] flex-col gap-6 px-4 pt-6 sm:px-6">
        {/* Breadcrumb */}
        <Breadcrumb aria-label={tc('breadcrumb')}>
          <BreadcrumbList>
            {[
              { label: tn('home'), href: '/' },
              { label: tn('attractions'), href: '/tourist-attractions' },
              { label: item.name },
            ].map((crumb, index, all) => (
              <Fragment key={index}>
                <BreadcrumbItem>
                  {crumb.href ? (
                    <Link href={crumb.href} className="transition-colors hover:text-slate-900">
                      {crumb.label}
                    </Link>
                  ) : (
                    <BreadcrumbPage className="line-clamp-1">{crumb.label}</BreadcrumbPage>
                  )}
                </BreadcrumbItem>
                {index < all.length - 1 && <BreadcrumbSeparator />}
              </Fragment>
            ))}
          </BreadcrumbList>
        </Breadcrumb>

        {/* Tiêu đề */}
        <header className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
          <div className="flex min-w-0 flex-col gap-2">
            {(item.type || item.category) && (
              <span className="w-fit rounded-md bg-orange-50 px-2 py-0.5 text-xs font-semibold text-orange-800">{item.type || item.category}</span>
            )}
            <h1 className="text-3xl font-semibold tracking-tight text-slate-900 sm:text-4xl">{item.name}</h1>
            <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-sm text-slate-600">
              {item.rating && item.rating.count > 0 && (
                <a href="#reviews-heading" className="flex items-center gap-1 font-medium text-slate-900 hover:underline">
                  <Star className="size-4 fill-amber-500 text-amber-500" aria-hidden="true" />
                  {item.rating.avg.toFixed(1)}
                  <span className="font-normal text-slate-500">({t('review_count', { count: item.rating.count })})</span>
                </a>
              )}
              {fullAddress && (
                <span className="flex items-center gap-1.5">
                  <MapPin className="size-4" aria-hidden="true" />
                  {fullAddress}
                </span>
              )}
              <ViewTracker id={item.id} initialViews={item.view_count} slugs={item.slugs} />
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <SaveButton type="attraction" id={item.id} />
            {directions && (
              <a
                href={directions}
                target="_blank"
                rel="noopener noreferrer"
                className="flex h-10 items-center gap-2 rounded-md bg-orange-700 px-4 text-sm font-semibold text-white transition-colors hover:bg-orange-800"
              >
                <Navigation className="size-4" aria-hidden="true" />
                {t('directions')}
              </a>
            )}
          </div>
        </header>

        <div>
          <AttractionGallery images={images} name={item.name} />
        </div>

        {/* Trạng thái đặc biệt */}
        {item.status && item.status !== 'open' && (
          <div
            role="status"
            className={cn(
              'flex items-start gap-3 rounded-xl border p-4 text-sm',
              closedForStatus ? 'border-red-200 bg-red-50 text-red-900' : 'border-amber-200 bg-amber-50 text-amber-900',
            )}
          >
            <AlertTriangle className="mt-0.5 size-5 shrink-0" aria-hidden="true" />
            <div className="flex flex-col gap-0.5">
              <strong className="font-semibold">{t(`status_${item.status}`)}</strong>
              {item.status_note && <span>{item.status_note}</span>}
            </div>
          </div>
        )}

        <div className="grid items-start gap-8 lg:grid-cols-[minmax(0,1fr)_360px]">
          {/* Cột nội dung */}
          <div className="flex flex-col gap-10">
            {item.description && (
              <Section id="about" title={t('about')}>
                <article
                  className="prose prose-slate max-w-none rounded-xl border border-slate-200 bg-white p-5 prose-headings:font-semibold prose-h2:text-xl prose-img:rounded-xl sm:p-7"
                  dangerouslySetInnerHTML={{ __html: item.description }}
                />
              </Section>
            )}

            {item.amenities && item.amenities.length > 0 && (
              <Section id="amenities" title={t('amenities')}>
                <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3">
                  {item.amenities.map((amenity) => {
                    const Icon = (amenity.icon && AMENITY_ICONS[amenity.icon]) || Check;
                    return (
                      <li key={amenity.code} className="flex items-center gap-3 rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm text-slate-800">
                        <Icon className="size-5 shrink-0 text-orange-700" aria-hidden="true" />
                        {amenity.name}
                      </li>
                    );
                  })}
                </ul>
              </Section>
            )}

            {item.tickets && item.tickets.length > 0 && (
              <Section id="tickets" title={t('ticket_prices')}>
                <div className="overflow-hidden rounded-xl border border-slate-200 bg-white">
                  <table className="w-full text-sm">
                    <caption className="sr-only">{t('ticket_prices')}</caption>
                    <thead className="bg-slate-50 text-left text-slate-600">
                      <tr>
                        <th scope="col" className="px-4 py-3 font-medium">{t('ticket_type')}</th>
                        <th scope="col" className="px-4 py-3 text-right font-medium">{t('ticket_price')}</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {item.tickets.map((ticket) => (
                        <tr key={ticket.id}>
                          <th scope="row" className="px-4 py-3 text-left font-normal text-slate-800">
                            {ticket.label}
                            {ticket.note && <span className="block text-xs text-slate-500">{ticket.note}</span>}
                          </th>
                          <td className="px-4 py-3 text-right font-semibold text-slate-900">
                            {ticket.price > 0 ? formatCurrency(ticket.price, locale) : t('free')}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
                {locale !== 'vi' && <p className="text-xs text-slate-500">{t('price_converted_note')}</p>}
              </Section>
            )}

            {item.exhibit_spaces && item.exhibit_spaces.length > 0 && (
              <Section id="exhibits" title={te('virtual_showcase')}>
                <div className="grid gap-4">
                  {item.exhibit_spaces.map((space) => (
                    <Link
                      key={space.id}
                      href={`/exhibits/${space.slug}`}
                      className="group relative overflow-hidden rounded-2xl border border-stone-800 bg-stone-900 p-6 text-white shadow-lg transition-all hover:border-amber-500/60 hover:shadow-2xl"
                    >
                      <div className="relative z-10 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
                        <div className="space-y-1.5">
                          <span className="inline-flex items-center gap-1.5 rounded-full bg-amber-500/20 px-3 py-1 text-xs font-bold text-amber-300 border border-amber-500/30">
                            <Sparkles className="size-3.5" />
                            {tex('space_badge')} • {tex('items_count', { count: space.item_count })}
                          </span>
                          <h3 className="text-xl font-bold font-serif text-white group-hover:text-amber-400 transition-colors">
                            {space.name}
                          </h3>
                          <p className="text-xs text-stone-300 max-w-xl leading-relaxed">
                            {te('virtual_showcase_desc')}
                          </p>
                        </div>

                        <div className="shrink-0 flex items-center gap-2 rounded-xl bg-amber-500 px-4 py-2.5 text-stone-950 font-bold hover:bg-amber-400 text-xs shadow-md transition-colors">
                          <QrCode className="size-4" /> {tex('all_items')}
                        </div>
                      </div>
                    </Link>
                  ))}
                </div>
              </Section>
            )}

            {item.best_months && item.best_months.length > 0 && (
              <Section id="best-time" title={t('best_time')}>
                <ol className="grid grid-cols-6 gap-2 sm:grid-cols-12">
                  {Array.from({ length: 12 }, (_, i) => i + 1).map((m) => {
                    const good = item.best_months!.includes(m);
                    return (
                      <li
                        key={m}
                        className={cn(
                          'flex flex-col items-center gap-1 rounded-md border px-1 py-2 text-xs',
                          good ? 'border-teal-200 bg-teal-50 font-semibold text-teal-900' : 'border-slate-200 bg-white text-slate-400',
                          m === currentMonth && 'ring-2 ring-orange-700/40',
                        )}
                      >
                        {monthName(m)}
                        <span className="sr-only">{good ? t('best_month_yes') : t('best_month_no')}</span>
                      </li>
                    );
                  })}
                </ol>
              </Section>
            )}

            <Section id="location" title={t('location_map')}>
              {point ? (
                <LocationMap lat={point[0]} lng={point[1]} title={item.name} subtitle={fullAddress} />
              ) : (
                <p className="rounded-xl border border-dashed border-slate-200 bg-white p-5 text-sm text-slate-500">{t('no_coordinates')}</p>
              )}
              <div className="flex flex-wrap items-center gap-3 text-sm">
                {directions && (
                  <a href={directions} target="_blank" rel="noopener noreferrer" className="flex items-center gap-1.5 font-semibold text-orange-700 hover:underline">
                    <Navigation className="size-4" aria-hidden="true" />
                    {t('open_google_maps')}
                  </a>
                )}
                <Link href={`/ban-do${point ? `?focus=${item.id}` : ''}`} className="flex items-center gap-1.5 text-slate-700 hover:text-slate-900 hover:underline">
                  <MapPin className="size-4" aria-hidden="true" />
                  {t('see_on_explore_map')}
                </Link>
              </div>
            </Section>

            {nearby.length > 0 && (
              <Section id="nearby" title={t('nearby')}>
                <div className="grid gap-5 sm:grid-cols-2">
                  {nearby.map((place) => (
                    <AttractionCard key={place.id} item={place} distanceLabel={formatDistance(place.distance_km, locale)} />
                  ))}
                </div>
              </Section>
            )}

            <ReviewSection type="location" id={item.id} />
          </div>

          {/* Cột thông tin */}
          <aside className="flex flex-col gap-4 lg:sticky lg:top-24">
            <div className="flex flex-col gap-5 rounded-xl border border-slate-200 bg-white p-5">
              <h2 className="text-base font-semibold text-slate-900">{t('trip_info')}</h2>
              <dl className="flex flex-col gap-4 text-sm">
                <div className="flex gap-3">
                  <Clock className="mt-0.5 size-4 shrink-0 text-slate-500" aria-hidden="true" />
                  <div className="flex flex-col gap-0.5">
                    <dt className="text-slate-500">{t('opening_hours')}</dt>
                    <dd className="font-medium text-slate-900">
                      {opening && closing ? `${opening} – ${closing}` : t('not_updated')}
                      {(openNow !== null || closedForStatus) && (
                        <span
                          suppressHydrationWarning
                          className={cn('ml-2 inline-flex items-center gap-1 text-xs font-semibold', openNow ? 'text-teal-700' : 'text-slate-500')}
                        >
                          <span className={cn('size-1.5 rounded-full', openNow ? 'bg-teal-700' : 'bg-slate-400')} aria-hidden="true" />
                          {closedForStatus ? tc('temporarily_closed') : openNow ? tc('open_now') : tc('closed_now')}
                        </span>
                      )}
                    </dd>
                  </div>
                </div>
                <div className="flex gap-3">
                  <Ticket className="mt-0.5 size-4 shrink-0 text-slate-500" aria-hidden="true" />
                  <div className="flex flex-col gap-0.5">
                    <dt className="text-slate-500">{t('estimated_price')}</dt>
                    <dd className="font-semibold text-slate-900">{priceText}</dd>
                  </div>
                </div>
                {fullAddress && (
                  <div className="flex gap-3">
                    <MapPin className="mt-0.5 size-4 shrink-0 text-slate-500" aria-hidden="true" />
                    <div className="flex flex-col gap-0.5">
                      <dt className="text-slate-500">{t('location')}</dt>
                      <dd className="font-medium text-slate-900">{fullAddress}</dd>
                    </div>
                  </div>
                )}
                {item.phone_number && (
                  <div className="flex gap-3">
                    <Phone className="mt-0.5 size-4 shrink-0 text-slate-500" aria-hidden="true" />
                    <div className="flex flex-col gap-0.5">
                      <dt className="text-slate-500">{t('hotline')}</dt>
                      <dd>
                        <a href={`tel:${item.phone_number.replace(/\s/g, '')}`} className="font-medium text-slate-900 hover:underline">
                          {item.phone_number}
                        </a>
                      </dd>
                    </div>
                  </div>
                )}
                {item.website && /^https?:\/\//.test(item.website) && (
                  <div className="flex gap-3">
                    <Globe className="mt-0.5 size-4 shrink-0 text-slate-500" aria-hidden="true" />
                    <div className="flex min-w-0 flex-col gap-0.5">
                      <dt className="text-slate-500">{t('website')}</dt>
                      <dd className="truncate">
                        <a href={item.website} target="_blank" rel="noopener noreferrer" className="font-medium text-orange-700 hover:underline">
                          {item.website.replace(/^https?:\/\//, '')}
                        </a>
                      </dd>
                    </div>
                  </div>
                )}
              </dl>
              {directions && (
                <a
                  href={directions}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex h-11 items-center justify-center gap-2 rounded-md bg-slate-900 text-sm font-semibold text-white transition-colors hover:bg-slate-800"
                >
                  <Navigation className="size-4" aria-hidden="true" />
                  {t('directions')}
                </a>
              )}
              <p className="border-t border-slate-100 pt-4 text-xs text-slate-500">
                {t('report_hint')}{' '}
                <ReportDialog targetType="attraction" targetId={item.id} targetName={item.name} className="h-auto p-0 text-xs font-semibold text-slate-700 underline hover:bg-transparent" />
              </p>
            </div>
            <WeatherCard variant="light" lat={point?.[0]} lng={point?.[1]} title={t('weather_here')} />
          </aside>
        </div>
      </div>
    </div>
  );
}
