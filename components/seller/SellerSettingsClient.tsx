'use client';

import { useState } from 'react';
import { Loader2, Save, Store, Package, Settings as SettingsIcon, MapPin } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { SingleImageField } from '@/components/seller/SingleImageField';

interface SellerSettingsData {
  id: string;
  name: string;
  description: string;
  phone_number: string;
  contact_email: string;
  zalo_link: string;
  delivery_policy: string;
  return_policy: string;
  logo_url: string;
  cover_image_url: string;
  ward_code: number | null;
  address_detail: string;
}

interface WardOption {
  code: number;
  name: string;
  district_name: string | null;
}

export function SellerSettingsClient({ initialData, wards }: { initialData: SellerSettingsData; wards: WardOption[] }) {
  const [formData, setFormData] = useState(initialData);
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState<{ type: 'success' | 'error'; text: string } | null>(null);
  const [activeTab, setActiveTab] = useState<'info' | 'policies'>('info');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    // Địa chỉ: chỉ gửi khi đã nhập; đã nhập thì cần đủ phường/xã và chi tiết
    const { ward_code, address_detail, ...rest } = formData;
    const hasAddress = !!ward_code || !!address_detail.trim();
    if (hasAddress && (!ward_code || address_detail.trim().length < 2)) {
      setActiveTab('info');
      setMessage({ type: 'error', text: 'Địa chỉ cần có cả phường/xã và địa chỉ chi tiết (số nhà, đường, thôn).' });
      return;
    }

    setLoading(true);
    setMessage(null);

    try {
      const res = await fetch('/api/seller/shop/settings', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(hasAddress ? { ...rest, ward_code, address_detail: address_detail.trim() } : rest),
      });

      const data = await res.json();

      if (data.success) {
        setMessage({ type: 'success', text: 'Đã lưu thành công!' });
      } else {
        setMessage({ type: 'error', text: data.message || 'Có lỗi xảy ra' });
      }
    } catch (error) {
      setMessage({ type: 'error', text: 'Lỗi kết nối đến server' });
    } finally {
      setLoading(false);
    }
  };

  const tabs = [
    { id: 'info' as const, label: 'Thông tin cơ bản', icon: Store },
    { id: 'policies' as const, label: 'Chính sách', icon: Package },
  ];

  return (
    <div className="space-y-6">
      {/* Header */}
      <div>
        <h2 className="text-2xl font-bold text-slate-900">Cài đặt cửa hàng</h2>
        <p className="text-sm text-slate-500">Quản lý thông tin và chính sách của cửa hàng</p>
      </div>

      {/* Tabs */}
      <div className="flex gap-2 border-b border-slate-200">
        {tabs.map((tab) => (
          <button
            key={tab.id}
            onClick={() => setActiveTab(tab.id)}
            className={`flex items-center gap-2 border-b-2 px-4 py-3 text-sm font-medium transition-colors ${
              activeTab === tab.id
                ? 'border-orange-600 text-orange-600'
                : 'border-transparent text-slate-600 hover:text-slate-900'
            }`}
          >
            <tab.icon className="size-4" />
            {tab.label}
          </button>
        ))}
      </div>

      {/* Form */}
      <form onSubmit={handleSubmit} className="space-y-6">
        {activeTab === 'info' && (
          <>
            {/* Hồ sơ cửa hàng: tên, mô tả, logo, ảnh bìa (hiện ở trang Chợ) */}
            <div className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
              <h3 className="mb-1 text-lg font-semibold text-slate-900">Hồ sơ cửa hàng</h3>
              <p className="mb-4 text-sm text-slate-500">Hiển thị trên trang cửa hàng của bạn ở mục Chợ.</p>
              <div className="space-y-4">
                <div>
                  <Label htmlFor="shop_name">Tên cửa hàng *</Label>
                  <Input
                    id="shop_name"
                    value={formData.name}
                    maxLength={120}
                    onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                    required
                  />
                </div>
                <div>
                  <Label htmlFor="shop_description">Giới thiệu</Label>
                  <Textarea
                    id="shop_description"
                    rows={4}
                    maxLength={2000}
                    value={formData.description}
                    onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                    placeholder="Cửa hàng bán gì, nguồn gốc sản phẩm, cam kết với khách…"
                  />
                </div>
                <div className="grid gap-4 sm:grid-cols-[auto_1fr]">
                  <SingleImageField label="Logo" value={formData.logo_url} onChange={(url) => setFormData((f) => ({ ...f, logo_url: url }))} hint="Ảnh vuông" />
                  <SingleImageField label="Ảnh bìa" aspect="wide" value={formData.cover_image_url} onChange={(url) => setFormData((f) => ({ ...f, cover_image_url: url }))} hint="Ảnh ngang, tỉ lệ khoảng 3:1" />
                </div>
              </div>
            </div>

            {/* Địa chỉ: hiện trên thẻ cửa hàng ở Chợ và trang cửa hàng */}
            <div className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
              <h3 className="mb-1 flex items-center gap-2 text-lg font-semibold text-slate-900">
                <MapPin className="size-5 text-orange-500" aria-hidden="true" />
                Địa chỉ cửa hàng
              </h3>
              <p className="mb-4 text-sm text-slate-500">Hiển thị trên thẻ cửa hàng ở Chợ và trang cửa hàng của bạn.</p>
              <div className="grid gap-4 sm:grid-cols-[minmax(0,1fr)_minmax(0,1.4fr)]">
                <div>
                  <Label htmlFor="ward_code">Phường / Xã</Label>
                  <select
                    id="ward_code"
                    value={formData.ward_code ?? ''}
                    onChange={(e) => setFormData({ ...formData, ward_code: e.target.value ? Number(e.target.value) : null })}
                    className="mt-1 h-10 w-full rounded-md border border-slate-200 bg-white px-3 text-sm focus:border-orange-500 focus:outline-none focus:ring-2 focus:ring-orange-500/20"
                  >
                    <option value="">— Chọn phường / xã —</option>
                    {Object.entries(
                      wards.reduce<Record<string, WardOption[]>>((acc, w) => {
                        (acc[w.district_name || 'Khác'] ||= []).push(w);
                        return acc;
                      }, {}),
                    ).map(([district, list]) => (
                      <optgroup key={district} label={district}>
                        {list.map((w) => (
                          <option key={w.code} value={w.code}>
                            {w.name}
                          </option>
                        ))}
                      </optgroup>
                    ))}
                  </select>
                </div>
                <div>
                  <Label htmlFor="address_detail">Địa chỉ chi tiết</Label>
                  <Input
                    id="address_detail"
                    value={formData.address_detail}
                    onChange={(e) => setFormData({ ...formData, address_detail: e.target.value })}
                    placeholder="VD: Số 475 đường Hà Huy Tập"
                    maxLength={300}
                    className="mt-1"
                  />
                </div>
              </div>
            </div>

            {/* Basic Info */}
            <div className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
              <h3 className="mb-4 text-lg font-semibold text-slate-900">Thông tin liên hệ</h3>
              <div className="space-y-4">
                <div>
                  <Label htmlFor="phone_number">Số điện thoại *</Label>
                  <Input
                    id="phone_number"
                    type="tel"
                    value={formData.phone_number}
                    onChange={(e) => setFormData({ ...formData, phone_number: e.target.value })}
                    placeholder="0123456789"
                    required
                  />
                </div>

                <div>
                  <Label htmlFor="contact_email">Email</Label>
                  <Input
                    id="contact_email"
                    type="email"
                    value={formData.contact_email}
                    onChange={(e) => setFormData({ ...formData, contact_email: e.target.value })}
                    placeholder="shop@example.com"
                  />
                </div>

                <div>
                  <Label htmlFor="zalo_link">Link Zalo</Label>
                  <Input
                    id="zalo_link"
                    type="url"
                    value={formData.zalo_link}
                    onChange={(e) => setFormData({ ...formData, zalo_link: e.target.value })}
                    placeholder="https://zalo.me/0123456789"
                  />
                  <p className="mt-1 text-xs text-slate-500">Khách hàng sẽ dùng link này để liên hệ đặt hàng qua Zalo</p>
                </div>
              </div>
            </div>
          </>
        )}

        {activeTab === 'policies' && (
          <>
            {/* Delivery Policy */}
            <div className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
              <h3 className="mb-4 text-lg font-semibold text-slate-900">Chính sách giao hàng</h3>
              <Textarea
                value={formData.delivery_policy}
                onChange={(e) => setFormData({ ...formData, delivery_policy: e.target.value })}
                placeholder="Mô tả cách thức giao hàng, phí ship, thời gian giao hàng..."
                className="min-h-32"
                maxLength={2000}
              />
              <p className="mt-2 text-xs text-slate-400">{formData.delivery_policy.length}/2000 ký tự</p>
            </div>

            {/* Return Policy */}
            <div className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
              <h3 className="mb-4 text-lg font-semibold text-slate-900">Chính sách đổi trả</h3>
              <Textarea
                value={formData.return_policy}
                onChange={(e) => setFormData({ ...formData, return_policy: e.target.value })}
                placeholder="Quy định về việc đổi/trả hàng, bảo hành..."
                className="min-h-32"
                maxLength={2000}
              />
              <p className="mt-2 text-xs text-slate-400">{formData.return_policy.length}/2000 ký tự</p>
            </div>
          </>
        )}

        {/* Message */}
        {message && (
          <div
            className={`rounded-lg p-4 ${
              message.type === 'success' ? 'bg-emerald-50 text-emerald-700' : 'bg-red-50 text-red-700'
            }`}
          >
            {message.text}
          </div>
        )}

        {/* Actions */}
        <div className="flex gap-3">
          <Button type="submit" disabled={loading} className="bg-orange-600 hover:bg-orange-700">
            {loading ? (
              <>
                <Loader2 className="mr-2 size-4 animate-spin" />
                Đang lưu...
              </>
            ) : (
              <>
                <Save className="mr-2 size-4" />
                Lưu thay đổi
              </>
            )}
          </Button>
        </div>
      </form>
    </div>
  );
}
