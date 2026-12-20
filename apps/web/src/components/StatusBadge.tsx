import type { OrderStatus } from '@friocar/shared';

export function StatusBadge({ status }: { status: OrderStatus }) {
  const done = status === 'finalizada';
  return (
    <span
      className={`inline-block rounded-full px-2.5 py-0.5 text-xs font-semibold ${
        done ? 'bg-emerald-100 text-emerald-800' : 'bg-amber-100 text-amber-800'
      }`}
    >
      {done ? 'Finalizada' : 'Aberta'}
    </span>
  );
}
