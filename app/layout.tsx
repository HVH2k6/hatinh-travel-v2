import type { Metadata } from 'next';
import { Be_Vietnam_Pro, Lora } from 'next/font/google';
import { getLocale } from 'next-intl/server';
import { cookies } from 'next/headers';
import { createClient } from '@supabase/supabase-js';
import './globals.css';

import { LanguageProvider } from '@/context/LanguageContext';
import { AuthProvider } from '@/providers/auth-provider';
import prisma from '@/lib/prisma';

const beVietnam = Be_Vietnam_Pro({
  variable: '--font-be-vietnam',
  subsets: ['latin', 'vietnamese'],
  weight: ['400', '500', '600', '700', '800'],
  display: 'swap',
});

const lora = Lora({
  variable: '--font-lora',
  subsets: ['latin', 'vietnamese'],
  weight: ['400', '500', '600', '700'],
  display: 'swap',
});

export const metadata: Metadata = {
  title: {
    default: 'Hà Tĩnh Travel',
    template: '%s | Hà Tĩnh Travel',
  },
  description: 'Cẩm nang du lịch Hà Tĩnh: điểm đến, đặc sản, văn hoá nghệ thuật và chợ đặc sản địa phương.',
};

async function getMeFromServer() {
  const cookieStore = await cookies();
  const accessToken = cookieStore.get("access_token")?.value;

  if (!accessToken) return null;

  try {
    const supabase = createClient(
      process.env.NEXT_PUBLIC_SUPABASE_URL!,
      process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
      {
        global: { headers: { Authorization: `Bearer ${accessToken}` } },
        auth: { persistSession: false },
      }
    );

    const { data: { user }, error: userError } = await supabase.auth.getUser();

    if (userError || !user) return null;

    const dbUser = await prisma.user.findUnique({
      where: { id: user.id },
      include: { role: true },
    });

    if (!dbUser) return null;

    const { password: _, ...userWithoutPassword } = dbUser;
    return userWithoutPassword;
  } catch (error) {
    return null;
  }
}

async function getActiveLanguages() {
  try {
    return await prisma.language.findMany({
      where: { is_active: true },
      orderBy: { created_at: "desc" },
    });
  } catch (error) {
    console.error("Lỗi lấy danh sách ngôn ngữ:", error);
    return [];
  }
}

export default async function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const [locale, user, languages] = await Promise.all([
    getLocale(),
    getMeFromServer(),
    getActiveLanguages(),
  ]);

  return (
    <html lang={locale} className={`${beVietnam.variable} ${lora.variable}`}>
      <body className={`${beVietnam.className} font-sans antialiased text-slate-900 bg-slate-50`}>
        <LanguageProvider initialLanguages={languages}>
          <AuthProvider initialUser={user as any}>{children}</AuthProvider>
        </LanguageProvider>
      </body>
    </html>
  );
}
