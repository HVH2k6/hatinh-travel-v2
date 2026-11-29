import { Fragment } from 'react';
import { getTranslations } from 'next-intl/server';
import { Link } from '@/i18n/navigation';
import {
  Breadcrumb,
  BreadcrumbItem,
  BreadcrumbList,
  BreadcrumbPage,
  BreadcrumbSeparator,
} from '@/components/ui/breadcrumb';

export interface Crumb {
  label: string;
  href?: string;
}

interface PageHeaderProps {
  title: string;
  description?: string;
  // Các cấp sau "Trang chủ"; cấp cuối là trang hiện tại
  crumbs?: Crumb[];
  children?: React.ReactNode;
}

export async function PageHeader({ title, description, crumbs = [], children }: PageHeaderProps) {
  const t = await getTranslations('nav');
  const tc = await getTranslations('common');
  const items: Crumb[] = [{ label: t('home'), href: '/' }, ...crumbs];

  return (
    <div className="border-b border-slate-200 bg-white">
      <div className="mx-auto flex max-w-[1200px] flex-col gap-4 px-4 py-7 sm:px-6">
        <Breadcrumb aria-label={tc('breadcrumb')}>
          <BreadcrumbList>
            {items.map((item, index) => {
              const isLast = index === items.length - 1;
              return (
                <Fragment key={`${item.label}-${index}`}>
                  <BreadcrumbItem>
                    {isLast || !item.href ? (
                      <BreadcrumbPage>{item.label}</BreadcrumbPage>
                    ) : (
                      <Link href={item.href} className="transition-colors hover:text-slate-900">
                        {item.label}
                      </Link>
                    )}
                  </BreadcrumbItem>
                  {!isLast && <BreadcrumbSeparator />}
                </Fragment>
              );
            })}
          </BreadcrumbList>
        </Breadcrumb>
        <div className="flex flex-wrap items-end gap-4">
          <div className="flex min-w-0 flex-col gap-1.5">
            <h1 className="text-3xl font-bold tracking-tight text-slate-900 sm:text-4xl">{title}</h1>
            {description && <p className="max-w-2xl text-base text-slate-600">{description}</p>}
          </div>
          {children && <div className="ml-auto w-full sm:w-auto">{children}</div>}
        </div>
      </div>
    </div>
  );
}
