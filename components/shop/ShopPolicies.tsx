'use client';

import { Package, RotateCcw } from 'lucide-react';

interface ShopPoliciesProps {
  deliveryPolicy?: string | null;
  returnPolicy?: string | null;
}

export function ShopPolicies({ deliveryPolicy, returnPolicy }: ShopPoliciesProps) {
  if (!deliveryPolicy && !returnPolicy) {
    return null;
  }

  return (
    <div className="space-y-4">
      <h2 className="text-xl font-bold text-slate-900">Chính sách cửa hàng</h2>

      <div className="grid gap-4 sm:grid-cols-2">
        {/* Delivery Policy */}
        {deliveryPolicy && (
          <div className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
            <div className="flex items-center gap-2 text-orange-600 mb-3">
              <Package className="size-5" />
              <h3 className="font-semibold">Chính sách giao hàng</h3>
            </div>
            <p className="text-sm text-slate-600 whitespace-pre-line leading-relaxed">{deliveryPolicy}</p>
          </div>
        )}

        {/* Return Policy */}
        {returnPolicy && (
          <div className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
            <div className="flex items-center gap-2 text-orange-600 mb-3">
              <RotateCcw className="size-5" />
              <h3 className="font-semibold">Chính sách đổi trả</h3>
            </div>
            <p className="text-sm text-slate-600 whitespace-pre-line leading-relaxed">{returnPolicy}</p>
          </div>
        )}
      </div>
    </div>
  );
}
