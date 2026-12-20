'use client';

import type { ServiceOrder } from '@friocar/shared';
import { ArrowLeft } from 'lucide-react';
import Link from 'next/link';
import { use, useEffect, useState } from 'react';
import { OrderForm } from '@/components/OrderForm';
import { PdfActions } from '@/components/PdfActions';
import { StatusBadge } from '@/components/StatusBadge';
import { api } from '@/lib/api';

export default function OrderDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const [order, setOrder] = useState<ServiceOrder | null>(null);
  const [error, setError] = useState('');

  useEffect(() => {
    api<ServiceOrder>(`/orders/${id}`).then(setOrder).catch((e: Error) => setError(e.message));
  }, [id]);

  if (error) return <p role="alert" className="rounded-lg bg-red-50 p-3 text-sm text-red-700">{error}</p>;
  if (!order) return <p className="text-sm text-slate-500">Carregando…</p>;

  return (
    <div className="space-y-4">
      <Link href="/os" className="inline-flex items-center gap-1 text-sm font-medium text-slate-500 hover:text-brand-700">
        <ArrowLeft size={14} /> Voltar
      </Link>
      <div className="card flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="flex items-center gap-3 text-xl font-bold text-slate-900">
            OS #{order.number} <StatusBadge status={order.status} />
          </h1>
          <p className="text-sm text-slate-500">{order.clientName} · {order.vehicle} · {order.plate}</p>
        </div>
        <PdfActions order={order} />
      </div>
      <p className="text-xs text-slate-500">O PDF é gerado na hora com os dados salvos. Salve as alterações antes de gerar.</p>
      <OrderForm initial={order} onSaved={setOrder} />
    </div>
  );
}
