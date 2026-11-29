'use client';

import { useState } from 'react';
import { useRouter } from '@/i18n/navigation';
import { ArrowLeft, Loader2, Save } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Input } from '@/components/ui/input';
import { Link } from '@/i18n/navigation';

interface SellerPoliciesClientProps {
  initialData: {
    delivery_policy: string;
    return_policy: string;
    zalo_link: string;
  };
}

export function SellerPoliciesClient({ initialData }: SellerPoliciesClientProps) {
  const router = useRouter();
  const [formData, setFormData] = useState(initialData);
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setMessage(null);

    try {
      const res = await fetch('/api/seller/shop/policies', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(formData),
      });

      const data = await res.json();

      if (data.success) {
        setMessage({ type: 'success', text: 'Đã lưu chính sách thành công!' });
        setTimeout(() => router.push('/account/seller-stats'), 1500);
      } else {
        setMessage({ type: 'error', text: data.message || 'Có lỗi xảy ra' });
      }
    } catch (error) {
      setMessage({ type: 'error', text: 'Lỗi kết nối đến server' });
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      {/* Header */}
      <div>
        <Link href="/account/seller-stats" className="inline-flex items-center gap-1 text-sm font-medium text-orange-600 hover:underline">
          <ArrowLeft className="size-4" />
          Quay lại thống kê
        </Link>
        <h1 className="mt-3 text-3xl font-bold text-slate-900">Chính sách cửa hàng</h1>
        <p className="mt-1 text-slate-500">Cập nhật thông tin giao hàng, đổi trả và liên hệ</p>
      </div>

      {/* Form */}
      <form onSubmit={handleSubmit} className="space-y-6">
        {/* Zalo Link */}
        <div className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
          <Label htmlFor="zalo_link" className="text-base font-semibold">
            Link Zalo
          </Label>
          <p className="mt-1 text-sm text-slate-500">Link chat Zalo để khách hàng liên hệ đặt hàng (ví dụ: https://zalo.me/0123456789)</p>
          <Input
            id="zalo_link"
            type="url"
            placeholder="https://zalo.me/..."
            value={formData.zalo_link}
            onChange={(e) => setFormData({ ...formData, zalo_link: e.target.value })}
            className="mt-3"
            maxLength={500}
          />
        </div>

        {/* Delivery Policy */}
        <div className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
          <Label htmlFor="delivery_policy" className="text-base font-semibold">
            Chính sách giao hàng
          </Label>
          <p className="mt-1 text-sm text-slate-500">Mô tả cách thức, phí ship, thời gian giao hàng</p>
          <Textarea
            id="delivery_policy"
            placeholder="Ví dụ: Giao hàng trong vòng 24h với đơn trong nội thành, phí ship 20.000đ..."
            value={formData.delivery_policy}
            onChange={(e) => setFormData({ ...formData, delivery_policy: e.target.value })}
            className="mt-3 min-h-32"
            maxLength={2000}
          />
          <p className="mt-2 text-xs text-slate-400">{formData.delivery_policy.length}/2000 ký tự</p>
        </div>

        {/* Return Policy */}
        <div className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
          <Label htmlFor="return_policy" className="text-base font-semibold">
            Chính sách đổi trả
          </Label>
          <p className="mt-1 text-sm text-slate-500">Quy định về việc đổi/trả hàng, bảo hành</p>
          <Textarea
            id="return_policy"
            placeholder="Ví dụ: Đổi trả trong vòng 7 ngày nếu sản phẩm lỗi do nhà sản xuất..."
            value={formData.return_policy}
            onChange={(e) => setFormData({ ...formData, return_policy: e.target.value })}
            className="mt-3 min-h-32"
            maxLength={2000}
          />
          <p className="mt-2 text-xs text-slate-400">{formData.return_policy.length}/2000 ký tự</p>
        </div>

        {/* Message */}
        {message && (
          <div className={`rounded-lg p-4 ${message.type === 'success' ? 'bg-emerald-50 text-emerald-700' : 'bg-red-50 text-red-700'}`}>
            {message.text}
          </div>
        )}

        {/* Actions */}
        <div className="flex gap-3">
          <Button type="button" variant="outline" onClick={() => router.push('/account/seller-stats')} disabled={loading}>
            Huỷ
          </Button>
          <Button type="submit" disabled={loading} className="bg-orange-600 hover:bg-orange-700">
            {loading ? (
              <>
                <Loader2 className="mr-2 size-4 animate-spin" />
                Đang lưu...
              </>
            ) : (
              <>
                <Save className="mr-2 size-4" />
                Lưu chính sách
              </>
            )}
          </Button>
        </div>
      </form>
    </div>
  );
}
