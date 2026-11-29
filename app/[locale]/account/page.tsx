import { Metadata } from 'next';
import { getFormatter, getTranslations } from 'next-intl/server';
import { redirect } from '@/i18n/navigation';
import prisma from '@/lib/prisma';
import { checkUser } from '@/lib/auth';
import ProfileForm from '@/models/account/profile-form';

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('account');
  return { title: t('nav_profile'), robots: { index: false } };
}

export default async function AccountProfilePage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  const userId = await checkUser();
  if (!userId) redirect({ href: '/auth/login?next=/account', locale });

  const user = await prisma.user.findUnique({ where: { id: userId! } });
  if (!user) redirect({ href: '/auth/login?next=/account', locale });

  const t = await getTranslations('account');
  const format = await getFormatter();

  return (
    <div className="flex flex-col gap-4">
      <p className="text-sm text-slate-500">
        {t('member_since', { date: format.dateTime(user!.createdAt, { dateStyle: 'long' }) })}
      </p>
      <ProfileForm
        initial={{
          email: user!.email ?? '',
          username: user!.username ?? '',
          phoneNumber: user!.phoneNumber ?? '',
          description: user!.description ?? '',
          avatar: user!.avatar ?? '',
        }}
      />
    </div>
  );
}
