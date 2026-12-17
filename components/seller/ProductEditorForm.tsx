'use client';

import { useRef, useState } from 'react';
import Image from 'next/image';
import { ImagePlus, Loader2, Star, Trash2 } from 'lucide-react';
import { Link, useRouter } from '@/i18n/navigation';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Label } from '@/components/ui/label';
import { IMAGE_ACCEPT, UploadError, uploadImage } from '@/lib/community/upload-image';

const MAX_IMAGES = 8;

export interface ProductFormValues {
  name: string;
  description: string;
  price: string;
  unit_id: string;
  image: string;
  gallery: string[];
  status: 'active' | 'inactive';
  is_featured: boolean;
}

export const EMPTY_PRODUCT: ProductFormValues = {
  name: '',
  description: '',
  price: '',
  unit_id: '',
  image: '',
  gallery: [],
  status: 'active',
  is_featured: false,
};

interface Props {
  mode: 'create' | 'edit';
  productId?: string;
  initial: ProductFormValues;
  units: { id: string; name: string }[];
}

const formatVnd = (v: string) => (v && !Number.isNaN(Number(v)) ? `${Number(v).toLocaleString('vi-VN')} đ` : '');

export function ProductEditorForm({ mode, productId, initial, units }: Props) {
  const router = useRouter();
  const fileRef = useRef<HTMLInputElement>(null);
  const [values, setValues] = useState(initial);
  const [uploading, setUploading] = useState(0);
  const [saving, setSaving] = useState(false);
  const [errors, setErrors] = useState<Partial<Record<'name' | 'price' | 'image', string>>>({});
  const [notice, setNotice] = useState<{ type: 'error' | 'success'; text: string } | null>(null);

  const set = <K extends keyof ProductFormValues>(key: K, value: ProductFormValues[K]) => setValues((v) => ({ ...v, [key]: value }));

  const uploadFiles = async (files: FileList | null) => {
    if (!files?.length) return;
    const room = MAX_IMAGES - values.gallery.length;
    const list = Array.from(files).slice(0, Math.max(0, room));
    if (list.length < files.length) setNotice({ type: 'error', text: `Tối đa ${MAX_IMAGES} ảnh cho mỗi sản phẩm.` });
    setErrors((e) => ({ ...e, image: undefined }));

    // Tải song song cho nhanh, ảnh nào xong trước thì hiện trước
    await Promise.all(
      list.map(async (file) => {
        setUploading((n) => n + 1);
        try {
          const { url } = await uploadImage(file);
          setValues((v) => ({ ...v, gallery: [...v.gallery, url].slice(0, MAX_IMAGES), image: v.image || url }));
        } catch (e) {
          const code = e instanceof UploadError ? e.code : 'failed';
          setNotice({
            type: 'error',
            text:
              code === 'bad_type'
                ? `${file.name}: chỉ hỗ trợ ảnh JPG, PNG, WEBP hoặc GIF.`
                : code === 'too_large'
                  ? `${file.name} vượt quá 10MB.`
                  : `Không tải lên được ${file.name}, vui lòng thử lại.`,
          });
        } finally {
          setUploading((n) => n - 1);
        }
      }),
    );
    if (fileRef.current) fileRef.current.value = '';
  };

  const removeImage = (url: string) =>
    setValues((v) => {
      const gallery = v.gallery.filter((u) => u !== url);
      return { ...v, gallery, image: v.image === url ? gallery[0] || '' : v.image };
    });

  const validate = () => {
    const next: typeof errors = {};
    if (values.name.trim().length < 2) next.name = 'Nhập tên sản phẩm (tối thiểu 2 ký tự).';
    const price = Number(values.price);
    if (values.price === '' || Number.isNaN(price) || price < 0) next.price = 'Nhập giá hợp lệ (0 nếu liên hệ).';
    if (!values.gallery.length) next.image = 'Thêm ít nhất 1 ảnh sản phẩm.';
    setErrors(next);
    return Object.keys(next).length === 0;
  };

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setNotice(null);
    if (!validate()) return;
    setSaving(true);
    try {
      const res = await fetch(mode === 'create' ? '/api/seller/products' : `/api/seller/products/${productId}`, {
        method: mode === 'create' ? 'POST' : 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          price: Number(values.price),
          image: values.image,
          list_image: values.gallery,
          status: values.status,
          is_featured: values.is_featured,
          unit_id: values.unit_id || null,
          translations: [{ language_code: 'vi', name: values.name.trim(), description: values.description.trim() || null }],
        }),
      });
      const json = await res.json().catch(() => null);
      if (!res.ok || !json?.success) {
        setNotice({ type: 'error', text: json?.message || 'Không lưu được sản phẩm, vui lòng thử lại.' });
        return;
      }
      router.push('/seller/products');
      router.refresh();
    } catch {
      setNotice({ type: 'error', text: 'Lỗi kết nối, vui lòng thử lại.' });
    } finally {
      setSaving(false);
    }
  };

  return (
    <form onSubmit={submit} noValidate className="space-y-6">
      <div className="flex flex-col gap-1">
        <h2 className="text-2xl font-bold text-slate-900">{mode === 'create' ? 'Thêm sản phẩm' : 'Sửa sản phẩm'}</h2>
        <p className="text-sm text-slate-500">Sản phẩm đang bán sẽ hiện trên trang cửa hàng của bạn ở mục Chợ.</p>
      </div>

      {notice && (
        <div
          role="alert"
          className={notice.type === 'error' ? 'rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700' : 'rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-700'}
        >
          {notice.text}
        </div>
      )}

      {/* Thông tin cơ bản */}
      <section className="space-y-4 rounded-xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6">
        <h3 className="font-semibold text-slate-900">Thông tin sản phẩm</h3>
        <div className="space-y-2">
          <Label htmlFor="p-name">
            Tên sản phẩm <span className="text-red-500">*</span>
          </Label>
          <Input
            id="p-name"
            value={values.name}
            maxLength={200}
            onChange={(e) => set('name', e.target.value)}
            aria-invalid={!!errors.name}
            placeholder="VD: Kẹo cu đơ Hà Tĩnh hộp 500g"
          />
          {errors.name && <p className="text-sm text-red-600">{errors.name}</p>}
        </div>
        <div className="space-y-2">
          <Label htmlFor="p-desc">Mô tả</Label>
          <Textarea
            id="p-desc"
            rows={5}
            maxLength={5000}
            value={values.description}
            onChange={(e) => set('description', e.target.value)}
            placeholder="Nguồn gốc, thành phần, cách bảo quản, quy cách đóng gói…"
          />
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
          <div className="space-y-2">
            <Label htmlFor="p-price">
              Giá (đồng) <span className="text-red-500">*</span>
            </Label>
            <Input
              id="p-price"
              type="number"
              inputMode="numeric"
              min={0}
              step={1000}
              value={values.price}
              onChange={(e) => set('price', e.target.value)}
              aria-invalid={!!errors.price}
              placeholder="VD: 120000"
            />
            {errors.price ? <p className="text-sm text-red-600">{errors.price}</p> : <p className="text-xs text-slate-500">{formatVnd(values.price) || 'Để 0 nếu muốn khách liên hệ hỏi giá.'}</p>}
          </div>
          <div className="space-y-2">
            <Label htmlFor="p-unit">Đơn vị tính</Label>
            <select
              id="p-unit"
              value={values.unit_id}
              onChange={(e) => set('unit_id', e.target.value)}
              className="h-9 w-full rounded-md border border-slate-200 bg-white px-3 text-sm shadow-xs focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-orange-500/40"
            >
              <option value="">— Không chọn —</option>
              {units.map((u) => (
                <option key={u.id} value={u.id}>
                  {u.name}
                </option>
              ))}
            </select>
          </div>
        </div>
      </section>

      {/* Ảnh */}
      <section className="space-y-4 rounded-xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6">
        <div>
          <h3 className="font-semibold text-slate-900">
            Ảnh sản phẩm <span className="text-red-500">*</span>
          </h3>
          <p className="text-sm text-slate-500">Tối đa {MAX_IMAGES} ảnh, mỗi ảnh ≤ 10MB. Ảnh có dấu sao là ảnh đại diện.</p>
        </div>
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          {values.gallery.map((url) => {
            const isCover = values.image === url;
            return (
              <div key={url} className={`group relative aspect-square overflow-hidden rounded-lg border-2 ${isCover ? 'border-orange-500' : 'border-transparent'} bg-slate-100`}>
                <Image src={url} alt="" fill sizes="(max-width: 640px) 50vw, 200px" className="object-cover" unoptimized />
                {isCover && (
                  <span className="absolute left-1.5 top-1.5 inline-flex items-center gap-1 rounded-md bg-orange-500 px-1.5 py-0.5 text-[11px] font-bold text-white">
                    <Star className="size-3 fill-current" aria-hidden="true" /> Ảnh đại diện
                  </span>
                )}
                <div className="absolute inset-x-1.5 bottom-1.5 flex justify-between gap-1">
                  {!isCover ? (
                    <button type="button" onClick={() => set('image', url)} className="rounded-md bg-white/95 px-2 py-1 text-xs font-semibold text-slate-700 shadow hover:bg-white">
                      Đặt đại diện
                    </button>
                  ) : (
                    <span />
                  )}
                  <button
                    type="button"
                    onClick={() => removeImage(url)}
                    aria-label="Xoá ảnh"
                    className="rounded-md bg-white/95 p-1.5 text-red-600 shadow hover:bg-white"
                  >
                    <Trash2 className="size-3.5" aria-hidden="true" />
                  </button>
                </div>
              </div>
            );
          })}
          {values.gallery.length < MAX_IMAGES && (
            <button
              type="button"
              onClick={() => fileRef.current?.click()}
              disabled={uploading > 0}
              className={`flex aspect-square flex-col items-center justify-center gap-2 rounded-lg border-2 border-dashed text-sm font-medium transition-colors ${errors.image ? 'border-red-300 bg-red-50 text-red-600' : 'border-slate-300 bg-slate-50 text-slate-500 hover:border-orange-400 hover:text-orange-600'} disabled:cursor-wait`}
            >
              {uploading > 0 ? <Loader2 className="size-6 animate-spin" aria-hidden="true" /> : <ImagePlus className="size-6" aria-hidden="true" />}
              {uploading > 0 ? `Đang tải ${uploading} ảnh…` : 'Thêm ảnh'}
            </button>
          )}
        </div>
        {errors.image && <p className="text-sm text-red-600">{errors.image}</p>}
        <input ref={fileRef} type="file" accept={IMAGE_ACCEPT} multiple hidden onChange={(e) => uploadFiles(e.target.files)} />
      </section>

      {/* Hiển thị */}
      <section className="space-y-4 rounded-xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6">
        <h3 className="font-semibold text-slate-900">Hiển thị</h3>
        <div className="flex flex-wrap gap-2" role="radiogroup" aria-label="Trạng thái">
          {(
            [
              ['active', 'Đang bán', 'Khách xem và đặt được'],
              ['inactive', 'Tạm ẩn', 'Không hiện trên cửa hàng'],
            ] as const
          ).map(([value, label, hint]) => (
            <button
              key={value}
              type="button"
              role="radio"
              aria-checked={values.status === value}
              onClick={() => set('status', value)}
              className={`rounded-lg border px-4 py-2.5 text-left text-sm transition-colors ${values.status === value ? 'border-orange-500 bg-orange-50 text-orange-800' : 'border-slate-200 text-slate-600 hover:border-slate-300'}`}
            >
              <span className="block font-semibold">{label}</span>
              <span className="block text-xs opacity-80">{hint}</span>
            </button>
          ))}
        </div>
        <label className="flex cursor-pointer items-start gap-3 rounded-lg border border-slate-200 p-3 hover:bg-slate-50">
          <input type="checkbox" checked={values.is_featured} onChange={(e) => set('is_featured', e.target.checked)} className="mt-0.5 size-4 accent-orange-600" />
          <span className="text-sm">
            <span className="block font-semibold text-slate-900">Sản phẩm nổi bật</span>
            <span className="text-slate-500">Ưu tiên hiển thị ở đầu trang cửa hàng.</span>
          </span>
        </label>
      </section>

      <div className="sticky bottom-0 -mx-1 flex justify-end gap-3 border-t border-slate-200 bg-slate-50/95 px-1 py-3 backdrop-blur">
        <Button type="button" variant="outline" asChild>
          <Link href="/seller/products">Huỷ</Link>
        </Button>
        <Button type="submit" disabled={saving || uploading > 0} className="bg-orange-600 hover:bg-orange-700">
          {saving && <Loader2 className="mr-2 size-4 animate-spin" aria-hidden="true" />}
          {mode === 'create' ? 'Thêm sản phẩm' : 'Lưu thay đổi'}
        </Button>
      </div>
    </form>
  );
}
