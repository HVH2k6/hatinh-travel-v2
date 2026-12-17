'use client';

import { ChevronDown, Heart, HistoryIcon, LogOut, Menu, Search, ShoppingBag, UserRound } from 'lucide-react';
import { useTranslations } from 'next-intl';

import { Link, usePathname } from '@/i18n/navigation';
import { useAuth } from '@/providers/auth-provider';
import { cn } from '@/lib/utils';
import { Logo } from '@/components/brand/logo';
import { LanguageCombobox } from '../language/select-language';
import { Sheet, SheetClose, SheetContent, SheetHeader, SheetTitle, SheetTrigger } from '@/components/ui/sheet';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '../ui/dropdown-menu';
import { Button } from '../ui/button';
import { Avatar, AvatarFallback, AvatarImage } from '../ui/avatar';

const navLinkClass =
  'flex h-10 items-center gap-1 whitespace-nowrap rounded-md px-3 text-[15px] font-medium transition-colors hover:bg-slate-100 hover:text-slate-900';

export function SiteHeader() {
  const pathname = usePathname();
  const { user, isLoading, logout } = useAuth();
  const t = useTranslations('header');
  const tn = useTranslations('nav');
  const ta = useTranslations('account');

  // Header gọn: chỉ 3 liên kết chính, phần còn lại gom vào "Khám phá" (không trùng lặp)
  const exploreItems = [
    { href: '/tourist-attractions', label: tn('attractions'), desc: tn('attractions_desc') },
    { href: '/services', label: tn('services'), desc: tn('services_desc') },
    { href: '/local-specialty', label: tn('specialties'), desc: tn('specialties_desc') },
    { href: '/market', label: tn('market'), desc: tn('market_desc') },
    { href: '/cultural-arts', label: tn('culture'), desc: tn('culture_desc') },
    { href: '/exhibits', label: tn('exhibits'), desc: tn('exhibits_desc') },
    { href: '/ban-do', label: tn('map'), desc: tn('map_desc') },
    { href: '/thong-tin-thuc-te', label: tn('practical'), desc: tn('practical_desc') },
  ];
  const links = [
    { href: '/community', label: tn('community') },
    { href: '/guides', label: tn('tour_guides') },
    { href: '/itinerary', label: tn('itinerary') },
    { href: '/events', label: tn('events') },
  ];

  const isActive = (href: string) => pathname === href || pathname?.startsWith(`${href}/`);
  const exploreActive = exploreItems.some((item) => isActive(item.href));

  return (
    <header className="sticky top-0 z-40 w-full border-b border-slate-200 bg-white/95 backdrop-blur supports-backdrop-filter:bg-white/80">
      <div className="mx-auto flex h-16 max-w-[1200px] items-center gap-4 px-4 sm:px-6">
        <Link href="/" aria-label="Hà Tĩnh Travel" className="shrink-0 rounded-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-orange-700/40">
          <Logo />
        </Link>

        {/* Desktop navigation */}
        <nav aria-label={tn('main_navigation')} className="hidden items-center gap-0.5 lg:flex">
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <button
                type="button"
                className={cn(navLinkClass, exploreActive ? 'bg-slate-100 text-slate-900' : 'text-slate-600')}
              >
                {tn('explore')}
                <ChevronDown className="size-3.5" aria-hidden="true" />
              </button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="start" className="w-72 p-1.5">
              {exploreItems.map((item) => (
                <DropdownMenuItem key={item.href} asChild className="cursor-pointer rounded-md p-2.5">
                  <Link href={item.href} className="flex flex-col items-start gap-0.5">
                    <span className="text-sm font-semibold text-slate-900">{item.label}</span>
                    <span className="text-xs text-slate-500">{item.desc}</span>
                  </Link>
                </DropdownMenuItem>
              ))}
            </DropdownMenuContent>
          </DropdownMenu>
          {links.map((item) => (
            <Link
              key={item.href}
              href={item.href}
              aria-current={isActive(item.href) ? 'page' : undefined}
              className={cn(navLinkClass, isActive(item.href) ? 'bg-slate-100 text-slate-900' : 'text-slate-600')}
            >
              {item.label}
            </Link>
          ))}
        </nav>

        <div className="ml-auto flex items-center gap-2">
          <Link
            href="/search"
            aria-label={tn('search')}
            className="flex size-10 items-center justify-center rounded-md border border-slate-200 text-slate-700 transition-colors hover:bg-slate-50"
          >
            <Search className="size-[18px]" aria-hidden="true" />
          </Link>

          <div className="hidden lg:block">
            <LanguageCombobox compact />
          </div>

          {isLoading ? (
            <div className="size-9 animate-pulse rounded-full bg-slate-200" />
          ) : user ? (
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button variant="ghost" aria-label={tn('account')} className="relative size-10 rounded-full p-0">
                  <Avatar className="size-9 border border-slate-200">
                    {/* no-referrer: ảnh Google (googleusercontent) có thể chặn khi gửi kèm Referer */}
                    <AvatarImage src={user.avatar || ''} alt="" referrerPolicy="no-referrer" />
                    <AvatarFallback className="bg-slate-100 text-xs font-semibold text-slate-700">
                      {user.username?.charAt(0).toUpperCase()}
                    </AvatarFallback>
                  </Avatar>
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="w-56">
                {user.username && (
                  <div className="truncate px-2 py-1.5 text-sm font-semibold text-slate-900">{user.username}</div>
                )}
                <DropdownMenuItem asChild className="cursor-pointer">
                  <Link href="/account" className="flex items-center gap-2">
                    <UserRound className="size-4" aria-hidden="true" />
                    {ta('nav_profile')}
                  </Link>
                </DropdownMenuItem>
                <DropdownMenuItem asChild className="cursor-pointer">
                  <Link href="/account/saved" className="flex items-center gap-2">
                    <Heart className="size-4" aria-hidden="true" />
                    {ta('nav_saved')}
                  </Link>
                </DropdownMenuItem>
                <DropdownMenuItem asChild className="cursor-pointer">
                  <Link href="/account/bookings" className="flex items-center gap-2">
                    <HistoryIcon className="size-4" aria-hidden="true" />
                    {ta('nav_bookings')}
                  </Link>
                </DropdownMenuItem>
                {user.shop?.status === 'active' && (
                  <DropdownMenuItem asChild className="cursor-pointer">
                    <Link href="/seller" className="flex items-center gap-2">
                      <ShoppingBag className="size-4" aria-hidden="true" />
                      {ta('nav_my_shop')}
                    </Link>
                  </DropdownMenuItem>
                )}
                <DropdownMenuSeparator />
                <DropdownMenuItem onClick={logout} className="cursor-pointer text-red-600 focus:text-red-600">
                  <LogOut className="size-4" aria-hidden="true" />
                  {t('logout')}
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          ) : (
            <Link
              href="/auth/login"
              className="hidden h-10 items-center rounded-md bg-slate-900 px-4 text-sm font-semibold text-white transition-colors hover:bg-slate-800 sm:flex"
            >
              {t('login')}
            </Link>
          )}

          {/* Mobile menu */}
          <Sheet>
            <SheetTrigger asChild>
              <button
                type="button"
                aria-label={tn('open_menu')}
                className="flex size-10 items-center justify-center rounded-md border border-slate-200 text-slate-700 lg:hidden"
              >
                <Menu className="size-5" aria-hidden="true" />
              </button>
            </SheetTrigger>
            <SheetContent side="right" className="flex w-[300px] flex-col gap-0 p-0 sm:w-[360px]">
              <SheetHeader className="border-b border-slate-200 p-4 text-left">
                <SheetTitle>
                  <Logo />
                </SheetTitle>
              </SheetHeader>
              <nav aria-label={tn('main_navigation')} className="flex flex-1 flex-col gap-1 overflow-y-auto p-3">
                <SheetClose asChild>
                  <Link href="/" className={cn(navLinkClass, pathname === '/' ? 'bg-slate-100 text-slate-900' : 'text-slate-700')}>
                    {tn('home')}
                  </Link>
                </SheetClose>
                <span className="px-3 pb-1 pt-3 text-xs font-semibold text-slate-500">{tn('explore')}</span>
                {[...exploreItems, ...links].map((item) => (
                  <SheetClose asChild key={item.href}>
                    <Link
                      href={item.href}
                      aria-current={isActive(item.href) ? 'page' : undefined}
                      className={cn(navLinkClass, isActive(item.href) ? 'bg-slate-100 text-slate-900' : 'text-slate-700')}
                    >
                      {item.label}
                    </Link>
                  </SheetClose>
                ))}
              </nav>
              <div className="flex flex-col gap-3 border-t border-slate-200 p-4">
                <span className="text-xs font-semibold text-slate-500">{t('language')}</span>
                <div className="w-full [&>button]:w-full">
                  <LanguageCombobox />
                </div>
                {!isLoading && !user && (
                  <SheetClose asChild>
                    <Link
                      href="/auth/login"
                      className="flex h-11 items-center justify-center rounded-md bg-slate-900 text-sm font-semibold text-white"
                    >
                      {t('login')}
                    </Link>
                  </SheetClose>
                )}
                {user && (
                  <button
                    type="button"
                    onClick={logout}
                    className="flex h-11 items-center justify-center gap-2 rounded-md border border-slate-200 text-sm font-semibold text-red-600"
                  >
                    <LogOut className="size-4" aria-hidden="true" />
                    {t('logout')}
                  </button>
                )}
              </div>
            </SheetContent>
          </Sheet>
        </div>
      </div>
    </header>
  );
}
