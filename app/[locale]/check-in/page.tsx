import type { Metadata } from 'next';
import Image from 'next/image';
import { getTranslations } from 'next-intl/server';
import { QrCode, TriangleAlert } from 'lucide-react';
import { Link } from '@/i18n/navigation';
import { attractionForCheckin, verifyCheckinToken } from '@/lib/community/checkin';
import { CheckInPanel } from '@/components/community/CheckInPanel';

interface Props {
  params: Promise<{ locale: string }>;
  searchParams: Promise<{ t?: string }>;
}

export async function generateMetadata(props: Props): Promise<Metadata> {
  const { locale } = await props.params;
  const t = await getTranslations({ locale, namespace: 'community' });
  return { title: t('checkin_page_title'), robots: { index: false } };
}

/** Trang mở ra khi quét mã QR check-in in tại địa điểm: /check-in?t=<token> */
export default async function CheckInPage(props: Props) {
  const [{ locale }, { t: token }] = await Promise.all([props.params, props.searchParams]);
  const t = await getTranslations({ locale, namespace: 'community' });

  const attractionId = verifyCheckinToken(token);
  const attraction = attractionId ? await attractionForCheckin(attractionId) : null;
  const tr = attraction
    ? attraction.translations.find((x) => x.language_code === locale) || attraction.translations.find((x) => x.language_code === 'vi') || attraction.translations[0]
    : null;

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-stone-950">
      <div className="mx-auto max-w-lg space-y-5 px-4 py-10">
        {attraction && token ? (
          <>
            <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm dark:border-stone-800 dark:bg-stone-900">
              {attraction.image && (
                <div className="relative aspect-16/9">
                  <Image src={attraction.image} alt="" fill sizes="512px" className="object-cover" priority />
                </div>
              )}
              <div className="p-5">
                <p className="text-xs font-bold uppercase tracking-wider text-orange-600">{t('checkin_page_badge')}</p>
                <h1 className="mt-1 text-2xl font-bold text-slate-900 dark:text-white">{tr?.name}</h1>
                {tr?.slug && (
                  <Link href={`/tourist-attractions/${tr.slug}`} className="mt-1 inline-block text-sm font-semibold text-orange-700 hover:underline">
                    {t('checkin_view_place')}
                  </Link>
                )}
              </div>
            </div>
            <CheckInPanel mode="qr" token={token} attractionName={tr?.name} />
          </>
        ) : (
          <div className="space-y-3 rounded-2xl border border-amber-200 bg-white p-8 text-center shadow-sm dark:border-amber-900/50 dark:bg-stone-900">
            {token ? (
              <TriangleAlert className="mx-auto size-12 text-amber-500" aria-hidden="true" />
            ) : (
              <QrCode className="mx-auto size-12 text-orange-600" aria-hidden="true" />
            )}
            <h1 className="text-xl font-bold text-slate-900 dark:text-white">{token ? t('checkin_invalid_title') : t('checkin_page_title')}</h1>
            <p className="text-sm text-slate-600 dark:text-stone-400">{token ? t('checkin_invalid_desc') : t('checkin_scan_hint')}</p>
            <Link href="/tourist-attractions" className="inline-block rounded-xl bg-orange-600 px-4 py-2 text-sm font-bold text-white hover:bg-orange-700">
              {t('explore_places')}
            </Link>
          </div>
        )}
      </div>
    </div>
  );
}
