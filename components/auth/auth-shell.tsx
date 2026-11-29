import Image from 'next/image';
import { Check } from 'lucide-react';
import { getTranslations } from 'next-intl/server';

// Khung chung cho đăng nhập / đăng ký / quên mật khẩu: ảnh + lợi ích bên trái (từ lg), form bên phải
export async function AuthShell({ children }: { children: React.ReactNode }) {
  const t = await getTranslations('auth');
  const perks = [t('side_perk_1'), t('side_perk_2'), t('side_perk_3')];

  return (
    <div className="mx-auto flex max-w-[1200px] px-4 py-8 sm:px-6 lg:py-12">
      <div className="flex w-full overflow-hidden rounded-2xl border border-slate-200 bg-white">
        <section className="relative hidden w-1/2 flex-col justify-end gap-6 bg-slate-900 p-10 text-white lg:flex">
          <Image
            src="https://images.unsplash.com/photo-1507525428034-b723cf961d3e?w=1200&auto=format&fit=crop"
            alt=""
            fill
            sizes="50vw"
            className="object-cover opacity-30"
          />
          <div className="relative flex flex-col gap-5">
            <h2 className="max-w-md text-3xl font-bold leading-tight tracking-tight">{t('side_title')}</h2>
            <ul className="flex flex-col gap-3 text-base text-slate-100">
              {perks.map((perk) => (
                <li key={perk} className="flex items-center gap-3">
                  <span className="flex size-7 shrink-0 items-center justify-center rounded-md bg-orange-700">
                    <Check className="size-4" aria-hidden="true" />
                  </span>
                  {perk}
                </li>
              ))}
            </ul>
          </div>
        </section>
        <div className="flex w-full items-center justify-center px-5 py-10 sm:px-10 lg:w-1/2">
          <div className="w-full max-w-sm">{children}</div>
        </div>
      </div>
    </div>
  );
}
