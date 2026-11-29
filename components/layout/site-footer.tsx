import { getTranslations } from 'next-intl/server';
import { Link } from '@/i18n/navigation';
import { Logo } from '@/components/brand/logo';
import { siteConfig } from '@/lib/site';

export async function SiteFooter() {
  const t = await getTranslations('footer');
  const tn = await getTranslations('nav');
  const tp = await getTranslations('pages');
  const { contact } = siteConfig;

  const exploreLinks = [
    { href: '/tourist-attractions', label: tn('attractions') },
    { href: '/local-specialty', label: tn('specialties') },
    { href: '/cultural-arts', label: tn('culture') },
    { href: '/market', label: tn('market') },
    { href: '/blog', label: tn('guides') },
    { href: '/ban-do', label: tn('map') },
    { href: '/thong-tin-thuc-te', label: tn('practical') },
  ];
  const supportLinks = [
    { href: '/about', label: t('about') },
    { href: '/contact', label: t('contact') },
    { href: '/market/register', label: t('sell') },
  ];
  const contactRows = [
    { label: tp('contact_phone'), value: contact.phone },
    { label: tp('contact_email'), value: contact.email },
    { label: tp('contact_address'), value: contact.address },
  ].filter((row) => row.value);

  const linkClass = 'text-slate-300 transition-colors hover:text-white';

  return (
    <footer className="bg-slate-900 text-slate-300">
      <div className="mx-auto flex max-w-[1200px] flex-col gap-10 px-4 pb-24 pt-14 sm:px-6 lg:pb-8">
        <div className="flex flex-wrap gap-10">
          <div className="flex min-w-[260px] flex-[2_1_280px] flex-col gap-4">
            <Logo inverted />
            <p className="max-w-sm text-sm leading-relaxed text-slate-400">{t('tagline')}</p>
          </div>
          <nav aria-label={t('explore')} className="flex flex-[1_1_160px] flex-col gap-2.5 text-sm">
            <span className="font-semibold text-white">{t('explore')}</span>
            {exploreLinks.map((item) => (
              <Link key={item.href} href={item.href} className={linkClass}>
                {item.label}
              </Link>
            ))}
          </nav>
          <nav aria-label={t('support')} className="flex flex-[1_1_160px] flex-col gap-2.5 text-sm">
            <span className="font-semibold text-white">{t('support')}</span>
            {supportLinks.map((item) => (
              <Link key={item.href} href={item.href} className={linkClass}>
                {item.label}
              </Link>
            ))}
          </nav>
          {contactRows.length > 0 && (
            <div className="flex flex-[1_1_200px] flex-col gap-2.5 text-sm">
              <span className="font-semibold text-white">{t('contact')}</span>
              {contactRows.map((row) => (
                <span key={row.label}>
                  <span className="text-slate-500">{row.label}: </span>
                  {row.value}
                </span>
              ))}
            </div>
          )}
        </div>
        <div className="flex flex-wrap items-center gap-x-5 gap-y-2 border-t border-slate-800 pt-6 text-sm text-slate-400">
          <span>{t('rights', { year: new Date().getFullYear() })}</span>
          <Link href="/terms" className="hover:text-white">{t('terms')}</Link>
          <Link href="/privacy" className="hover:text-white">{t('privacy')}</Link>
        </div>
      </div>
    </footer>
  );
}
