import { NextIntlClientProvider } from 'next-intl';
import { getMessages } from 'next-intl/server';
import { notFound } from 'next/navigation';
import { routing } from '@/i18n/navigation';
import { SiteHeader } from '@/components/layout/header';
import { SiteFooter } from '@/components/layout/site-footer';
import { MobileTabBar } from '@/components/layout/mobile-tab-bar';
import { FavoritesProvider } from '@/providers/favorites-provider';
import { AlertBanner } from '@/components/layout/alert-banner';
import { getActiveAlerts } from '@/lib/data/alerts';

export default async function LocaleLayout({
  children,
  params
}: {
  children: React.ReactNode;
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;

  // Nếu người dùng gõ bậy locale không tồn tại trên URL (vd: /abc) -> đá sang trang 404
  if (!routing.locales.includes(locale as any)) {
    notFound();
  }

  // Lấy các câu dịch trên Server
  const [messages, alerts] = await Promise.all([getMessages(), getActiveAlerts(locale)]);

  return (
    <NextIntlClientProvider messages={messages}>
      <FavoritesProvider>
        <div className="flex min-h-screen flex-col bg-slate-50">
          <AlertBanner alerts={alerts} />
          <SiteHeader />
          <main className="flex-1">{children}</main>
          <SiteFooter />
        </div>
        <MobileTabBar />
      </FavoritesProvider>
    </NextIntlClientProvider>
  );
}
