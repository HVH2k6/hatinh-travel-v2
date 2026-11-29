import { Metadata } from 'next';
import { getTranslations } from 'next-intl/server';
import { Mail, MapPin, MessageCircle, Phone, Store, type LucideIcon } from 'lucide-react';
import { Link } from '@/i18n/navigation';
import { PageHeader } from '@/components/layout/page-header';
import { EmptyState } from '@/components/layout/empty-state';
import { siteConfig } from '@/lib/site';
import { buildMetadata } from '@/lib/seo';

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: 'pages' });
  return buildMetadata({ locale, paths: '/contact', title: t('contact_title'), description: t('contact_desc') });
}

export default async function ContactPage() {
  const t = await getTranslations('pages');
  const tf = await getTranslations('footer');
  const { contact } = siteConfig;

  const channels: { label: string; value: string; href?: string; icon: LucideIcon }[] = [
    { label: t('contact_email'), value: contact.email, href: contact.email ? `mailto:${contact.email}` : undefined, icon: Mail },
    { label: t('contact_phone'), value: contact.phone, href: contact.phone ? `tel:${contact.phone.replace(/\s/g, '')}` : undefined, icon: Phone },
    { label: t('contact_address'), value: contact.address, icon: MapPin },
    { label: 'Facebook', value: contact.facebook, href: contact.facebook || undefined, icon: MessageCircle },
    { label: 'Zalo', value: contact.zalo, href: contact.zalo ? `https://zalo.me/${contact.zalo.replace(/\s/g, '')}` : undefined, icon: MessageCircle },
  ].filter((c) => c.value);

  return (
    <>
      <PageHeader title={t('contact_title')} description={t('contact_desc')} crumbs={[{ label: t('contact_title') }]} />

      <div className="mx-auto flex max-w-3xl flex-col gap-6 px-4 py-10 pb-20 sm:px-6">
        {channels.length === 0 ? (
          <EmptyState title={t('contact_empty')} />
        ) : (
          <ul className="grid gap-3 sm:grid-cols-2">
            {channels.map(({ label, value, href, icon: Icon }) => (
              <li key={label} className="flex items-start gap-3 rounded-xl border border-slate-200 bg-white p-5">
                <span className="flex size-10 shrink-0 items-center justify-center rounded-lg bg-orange-50 text-orange-700">
                  <Icon className="size-5" aria-hidden="true" />
                </span>
                <span className="flex min-w-0 flex-col gap-0.5">
                  <span className="text-sm text-slate-500">{label}</span>
                  {href ? (
                    <a href={href} className="wrap-break-word font-semibold text-slate-900 hover:text-orange-700" target={href.startsWith('http') ? '_blank' : undefined} rel="noreferrer">
                      {value}
                    </a>
                  ) : (
                    <span className="wrap-break-word font-semibold text-slate-900">{value}</span>
                  )}
                </span>
              </li>
            ))}
          </ul>
        )}

        <div className="flex flex-wrap items-center gap-4 rounded-xl border border-slate-200 bg-white p-5">
          <span className="flex size-10 shrink-0 items-center justify-center rounded-lg bg-slate-100 text-slate-700">
            <Store className="size-5" aria-hidden="true" />
          </span>
          <div className="flex min-w-0 flex-[1_1_260px] flex-col gap-0.5">
            <span className="font-semibold text-slate-900">{t('contact_partner_title')}</span>
            <span className="text-sm text-slate-600">{t('contact_partner_desc')}</span>
          </div>
          <Link href="/market/register" className="flex h-10 items-center rounded-md border border-slate-200 px-4 text-sm font-semibold text-slate-900 hover:bg-slate-50">
            {tf('sell')}
          </Link>
        </div>
      </div>
    </>
  );
}
