import { getTranslations } from 'next-intl/server';
import { ChevronRight } from 'lucide-react';
import { Link } from '@/i18n/navigation';
import type { ServiceItem } from '@/lib/data/services';
import { ServiceCard } from './ServiceCard';

interface Props {
  locale: string;
  services: ServiceItem[];
  variant: 'nearby' | 'where_to_eat';
}

// Mục "Dịch vụ gần đây" (trang địa điểm) / "Ăn ở đâu" (trang đặc sản). Không có dữ liệu thì không hiển thị.
export async function RelatedServicesSection({ locale, services, variant }: Props) {
  if (services.length === 0) return null;
  const t = await getTranslations({ locale, namespace: 'services' });
  const viewAllHref = variant === 'where_to_eat' ? '/services?kind=food' : '/services';

  return (
    <section aria-labelledby={`related-${variant}`} className="mx-auto max-w-[1200px] px-4 pb-12 sm:px-6">
      <div className="mb-4 flex items-end justify-between gap-3">
        <div>
          <h2 id={`related-${variant}`} className="text-xl font-bold text-slate-900 sm:text-2xl dark:text-white">
            {t(`${variant}_title`)}
          </h2>
          <p className="mt-1 text-sm text-slate-500">{t(`${variant}_desc`)}</p>
        </div>
        <Link href={viewAllHref} className="flex shrink-0 items-center gap-0.5 text-sm font-semibold text-orange-600 hover:underline">
          {t('view_all')}
          <ChevronRight className="size-4" aria-hidden="true" />
        </Link>
      </div>
      <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
        {services.map((s) => (
          <ServiceCard key={s.id} service={s} compact />
        ))}
      </div>
    </section>
  );
}
