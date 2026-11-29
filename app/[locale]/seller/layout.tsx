import { redirect } from '@/i18n/navigation';
import { checkSeller } from '@/lib/seller/auth';
import { SellerNav } from '@/components/seller/SellerNav';

export default async function SellerLayout({
  children,
  params,
}: {
  children: React.ReactNode;
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  const { isSeller, userId } = await checkSeller();

  // Chưa đăng nhập → đăng nhập
  if (!userId) {
    redirect({ href: '/auth/login?next=/seller', locale });
  }

  // Đã đăng nhập nhưng chưa có shop → đăng ký seller
  if (!isSeller) {
    redirect({ href: '/market/register', locale });
  }

  return (
    <div className="min-h-screen bg-slate-50">
      {/* Header */}
      <div className="border-b border-slate-200 bg-white">
        <div className="mx-auto max-w-7xl px-4 py-4 sm:px-6 lg:px-8">
          <div className="flex items-center justify-between">
            <div>
              <h1 className="text-2xl font-bold text-slate-900">Quản lý cửa hàng</h1>
              <p className="text-sm text-slate-500">Dashboard dành cho người bán</p>
            </div>
          </div>
        </div>
      </div>

      {/* Content */}
      <div className="mx-auto max-w-7xl px-4 py-6 sm:px-6 lg:px-8">
        <div className="flex flex-col gap-6 lg:flex-row">
          {/* Sidebar Navigation */}
          <div className="lg:w-64 lg:shrink-0">
            <SellerNav />
          </div>

          {/* Main Content */}
          <div className="min-w-0 flex-1">{children}</div>
        </div>
      </div>
    </div>
  );
}
