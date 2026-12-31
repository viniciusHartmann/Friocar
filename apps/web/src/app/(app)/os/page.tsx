'use client';

import type { OrderListResponse } from '@friocar/shared';
import { ChevronLeft, ChevronRight, FilePlus2, Search } from 'lucide-react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';
import { StatusBadge } from '@/components/StatusBadge';
import { api } from '@/lib/api';
import { brl, dateBR } from '@/lib/format';

const PAGE_SIZE = 15;

export default function OrdersListPage() {
  const router = useRouter();
  const [search, setSearch] = useState('');
  const [debounced, setDebounced] = useState('');
  const [status, setStatus] = useState('');
  const [page, setPage] = useState(1);
  const [res, setRes] = useState<OrderListResponse | null>(null);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const t = setTimeout(() => {
      setDebounced(search);
      setPage(1);
    }, 350);
    return () => clearTimeout(t);
  }, [search]);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setError('');
    const qs = new URLSearchParams({ page: String(page), pageSize: String(PAGE_SIZE) });
    if (debounced) qs.set('search', debounced);
    if (status) qs.set('status', status);
    api<OrderListResponse>(`/orders?${qs}`)
      .then((r) => !cancelled && setRes(r))
      .catch((e: Error) => !cancelled && setError(e.message))
      .finally(() => !cancelled && setLoading(false));
    return () => {
      cancelled = true;
    };
  }, [debounced, status, page]);

  const pages = res ? Math.max(1, Math.ceil(res.total / PAGE_SIZE)) : 1;

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-3">
        <h1 className="text-xl font-bold text-slate-900">Ordens de serviço</h1>
        <Link href="/os/nova" className="btn-primary"><FilePlus2 size={16} /> Nova OS</Link>
      </div>

      <div className="card flex flex-col gap-3 sm:flex-row">
        <div className="relative flex-1">
          <Search size={16} className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-slate-400" />
          <input className="input pl-9" placeholder="Buscar por cliente, placa, veículo ou nº da OS"
            value={search} onChange={(e) => setSearch(e.target.value)} />
        </div>
        <select className="input sm:w-44" value={status}
          onChange={(e) => { setStatus(e.target.value); setPage(1); }}>
          <option value="">Todos os status</option>
          <option value="aberta">Abertas</option>
          <option value="finalizada">Finalizadas</option>
        </select>
      </div>

      {error && <p role="alert" className="rounded-lg bg-red-50 p-3 text-sm text-red-700">{error}</p>}

      {!error && res?.filteredAmount !== undefined && res.total > 0 && (
        <div aria-live="polite"
          className={`flex flex-wrap items-center justify-between gap-x-4 gap-y-1 rounded-xl bg-brand-50 px-4 py-3 ${loading ? 'opacity-50' : ''}`}>
          <span className="text-sm text-slate-600">
            {res.total === 1 ? '1 OS encontrada' : `${res.total} OS encontradas`}
          </span>
          <span className="text-sm text-slate-600">
            Total do filtro: <strong className="text-lg text-brand-700">{brl(res.filteredAmount)}</strong>
          </span>
        </div>
      )}

      <div className="card overflow-hidden p-0 sm:p-0">
        {loading && !res ? (
          <p className="p-6 text-center text-sm text-slate-500">
            Carregando… (se o servidor estiver ocioso, o primeiro acesso pode levar até 1 minuto)
          </p>
        ) : res && res.data.length === 0 ? (
          <p className="p-6 text-center text-sm text-slate-500">Nenhuma ordem de serviço encontrada.</p>
        ) : (
          <>
            {/* Tabela (desktop) */}
            <table className="hidden w-full text-left text-sm md:table">
              <thead className="bg-slate-50 text-xs text-slate-500 uppercase">
                <tr>
                  <th className="px-4 py-3">Nº</th><th className="px-4 py-3">Entrada</th><th className="px-4 py-3">Saída</th>
                  <th className="px-4 py-3">Cliente</th><th className="px-4 py-3">Veículo</th>
                  <th className="px-4 py-3">Placa</th><th className="px-4 py-3 text-right">Total</th>
                  <th className="px-4 py-3">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {res?.data.map((o) => (
                  <tr key={o.id} onClick={() => router.push(`/os/${o.id}`)}
                    className="cursor-pointer hover:bg-brand-50">
                    <td className="px-4 py-3 font-semibold">
                      <Link href={`/os/${o.id}`} className="text-brand-700 hover:underline">#{o.number}</Link>
                    </td>
                    <td className="px-4 py-3">{dateBR(o.entryDate)}</td>
                    <td className="px-4 py-3">{dateBR(o.exitDate) || '—'}</td>
                    <td className="px-4 py-3">{o.clientName}</td>
                    <td className="px-4 py-3">{o.vehicle}</td>
                    <td className="px-4 py-3 font-mono">{o.plate}</td>
                    <td className="px-4 py-3 text-right font-semibold">{brl(o.total)}</td>
                    <td className="px-4 py-3"><StatusBadge status={o.status} /></td>
                  </tr>
                ))}
              </tbody>
            </table>

            {/* Cartões (mobile) */}
            <ul className="divide-y divide-slate-100 md:hidden">
              {res?.data.map((o) => (
                <li key={o.id}>
                  <Link href={`/os/${o.id}`} className="block space-y-1 p-4 active:bg-brand-50">
                    <div className="flex items-center justify-between">
                      <span className="font-bold text-brand-700">OS #{o.number}</span>
                      <StatusBadge status={o.status} />
                    </div>
                    <div className="font-semibold text-slate-900">{o.clientName}</div>
                    <div className="text-sm text-slate-600">{o.vehicle} · <span className="font-mono">{o.plate}</span></div>
                    <div className="flex justify-between text-sm text-slate-500">
                      <span>Entrada {dateBR(o.entryDate)} · Saída {dateBR(o.exitDate) || '—'}</span>
                      <span className="font-semibold text-slate-800">{brl(o.total)}</span>
                    </div>
                  </Link>
                </li>
              ))}
            </ul>
          </>
        )}
      </div>

      {res && res.total > PAGE_SIZE && (
        <div className="flex items-center justify-between">
          <button className="btn-secondary" disabled={page <= 1} onClick={() => setPage((p) => p - 1)}>
            <ChevronLeft size={16} /> Anterior
          </button>
          <span className="text-sm text-slate-500">Página {page} de {pages}</span>
          <button className="btn-secondary" disabled={page >= pages} onClick={() => setPage((p) => p + 1)}>
            Próxima <ChevronRight size={16} />
          </button>
        </div>
      )}
    </div>
  );
}
