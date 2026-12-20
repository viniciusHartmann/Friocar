'use client';

import { OrderForm } from '@/components/OrderForm';

export default function NewOrderPage() {
  return (
    <div className="space-y-4">
      <h1 className="text-xl font-bold text-slate-900">Nova ordem de serviço</h1>
      <OrderForm />
    </div>
  );
}
