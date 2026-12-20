'use client';

import { CREDIT_CARD, type FinanceReport } from '@friocar/shared';
import { CalendarDays, FilterX, Wallet } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { useEffect, useMemo, useState } from 'react';
import { Cell, Pie, PieChart, ResponsiveContainer, Tooltip } from 'recharts';
import { api } from '@/lib/api';
import { brl, dateBR, todayISO } from '@/lib/format';

// Uma cor por forma de pagamento (estável: mesma forma = mesma cor).
const METHOD_COLORS: Record<string, string> = {
  Dinheiro: '#16a34a',
  Pix: '#0891b2',
  'Cartão de débito': '#7c3aed',
  'Cartão de crédito': '#0865a0',
  Transferência: '#d97706',
  Boleto: '#db2777',
  'A combinar': '#64748b',
  'Não informada': '#94a3b8',
};
const colorOf = (m: string) => METHOD_COLORS[m] ?? '#475569';

export default function FinanceiroPage() {
  const router = useRouter();
  const [from, setFrom] = useState(todayISO()); // obrigatório; padrão = hoje
  const [to, setTo] = useState(''); // opcional; vazio = só o dia inicial
  const [report, setReport] = useState<FinanceReport | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [selected, setSelected] = useState<string | null>(null);

  useEffect(() => {
    if (!from) {
      setReport(null);
      return;
    }
    let cancelled = false;
    setLoading(true);
    setError('');
    const qs = new URLSearchParams({ from, ...(to ? { to } : {}) });
    api<FinanceReport>(`/finance?${qs}`)
      .then((r) => { if (!cancelled) { setReport(r); setSelected(null); } })
      .catch((e: Error) => { if (!cancelled) setError(e.message); })
      .finally(() => { if (!cancelled) setLoading(false); });
    return () => { cancelled = true; };
  }, [from, to]);

  const rows = useMemo(
    () => (report ? report.orders.filter((o) => !selected || o.method === selected) : []),
    [report, selected],
  );
  const shownTotal = useMemo(
    () => rows.reduce((acc, o) => acc + Math.round(o.total * 100), 0) / 100,
    [rows],
  );

  const periodLabel = !report
    ? ''
    : report.from === report.to ? dateBR(report.from) : `${dateBR(report.from)} a ${dateBR(report.to)}`;

  const toggle = (method: string) => setSelected((cur) => (cur === method ? null : method));

  return (
    <div className="space-y-4">
      <h1 className="flex items-center gap-2 text-xl font-extrabold text-slate-900">
        <Wallet size={22} className="text-brand-700" /> Controle financeiro
      </h1>

      {/* Filtros */}
      <section className="card">
        <div className="grid gap-4 sm:grid-cols-[1fr_1fr_auto] sm:items-end">
          <div>
            <label className="label" htmlFor="from">Data inicial <span className="text-red-600">*</span></label>
            <input id="from" type="date" required className={`input ${!from ? 'input-error' : ''}`} value={from}
              max={to || undefined}
              onChange={(e) => {
                const v = e.target.value;
                setFrom(v);
                if (to && v && to < v) setTo('');
              }} />
            {!from && <p className="mt-1 text-xs text-red-600">Informe a data inicial</p>}
          </div>
          <div>
            <label className="label" htmlFor="to">Data final <span className="font-normal text-slate-400">(opcional)</span></label>
            <input id="to" type="date" className="input" value={to} min={from || undefined}
              onChange={(e) => setTo(e.target.value)} />
          </div>
          <button type="button" className="btn-secondary" onClick={() => { setFrom(todayISO()); setTo(''); }}>
            <CalendarDays size={16} /> Hoje
          </button>
        </div>
        <p className="mt-3 text-xs text-slate-500">
          Considera as OS <strong>finalizadas</strong> cuja <strong>data de saída</strong> está no período
          {!to && ' (sem data final: somente o dia inicial)'}.
        </p>
      </section>

      {error && <p role="alert" className="rounded-lg bg-red-50 p-3 text-sm text-red-700">{error}</p>}

      {/* Total em destaque */}
      <section className="card bg-brand-700 text-white">
        <div className="text-xs font-semibold uppercase opacity-80">
          {selected ? `Total em ${selected}` : 'Total recebido'}{periodLabel && ` · ${periodLabel}`}
        </div>
        <div className="mt-1 text-3xl font-extrabold sm:text-4xl">{loading && !report ? '…' : brl(shownTotal)}</div>
        <div className="mt-1 text-sm opacity-90">
          {rows.length} {rows.length === 1 ? 'OS finalizada' : 'OS finalizadas'}
          {selected && report && <> · total do período: {brl(report.total)} ({report.count} OS)</>}
        </div>
      </section>

      {/* Gráfico por forma de pagamento */}
      <section className="card">
        <div className="mb-2 flex items-center justify-between gap-2">
          <h2 className="section-title !mb-0">Por forma de pagamento</h2>
          {selected && (
            <button type="button" className="btn-secondary px-3 py-1.5 text-xs" onClick={() => setSelected(null)}>
              <FilterX size={14} /> Limpar filtro
            </button>
          )}
        </div>

        {!report || report.byMethod.length === 0 ? (
          <p className="py-8 text-center text-sm text-slate-500">
            {loading ? 'Carregando…' : 'Nenhuma OS finalizada no período.'}
          </p>
        ) : (
          <div className="grid items-center gap-4 md:grid-cols-2">
            <div className="h-64 w-full" aria-label="Gráfico de total por forma de pagamento">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={report.byMethod}
                    dataKey="total"
                    nameKey="method"
                    innerRadius="55%"
                    outerRadius="90%"
                    paddingAngle={2}
                    cursor="pointer"
                    onClick={(_, i) => { const m = report.byMethod[i]?.method; if (m) toggle(m); }}
                  >
                    {report.byMethod.map((m) => (
                      <Cell key={m.method} fill={colorOf(m.method)}
                        fillOpacity={!selected || selected === m.method ? 1 : 0.25}
                        stroke={selected === m.method ? '#0f172a' : '#fff'} strokeWidth={selected === m.method ? 3 : 1} />
                    ))}
                  </Pie>
                  <Tooltip formatter={(v, _n, item) => [
                    `${brl(Number(v))} (${(item?.payload as { count?: number })?.count ?? 0} OS)`,
                    String(item?.payload?.method ?? ''),
                  ]} />
                </PieChart>
              </ResponsiveContainer>
            </div>

            {/* Legenda clicável (também serve no celular) */}
            <ul className="space-y-2">
              {report.byMethod.map((m) => {
                const active = selected === m.method;
                return (
                  <li key={m.method}>
                    <button type="button" onClick={() => toggle(m.method)} aria-pressed={active}
                      className={`flex w-full items-center justify-between gap-3 rounded-lg border px-3 py-2 text-left text-sm transition ${
                        active ? 'border-brand-700 bg-brand-50' : 'border-slate-200 hover:bg-slate-50'
                      }`}>
                      <span className="flex items-center gap-2 font-semibold text-slate-800">
                        <span className="h-3 w-3 rounded-full" style={{ background: colorOf(m.method) }} />
                        {m.method}
                        <span className="font-normal text-slate-500">· {m.count} OS</span>
                      </span>
                      <span className="font-bold text-slate-900">{brl(m.total)}</span>
                    </button>
                  </li>
                );
              })}
            </ul>
          </div>
        )}
        {report && report.byMethod.length > 0 && (
          <p className="mt-2 text-xs text-slate-500">Clique numa fatia ou numa forma de pagamento para filtrar a lista abaixo.</p>
        )}
      </section>

      {/* Grid */}
      <section className="card overflow-hidden !p-0">
        {rows.length === 0 ? (
          <p className="p-6 text-center text-sm text-slate-500">
            {loading ? 'Carregando…' : 'Nenhum registro para exibir.'}
          </p>
        ) : (
          <>
            <table className="hidden w-full text-left text-sm md:table">
              <thead className="bg-slate-50 text-xs text-slate-500 uppercase">
                <tr>
                  <th className="px-4 py-3">Cliente</th><th className="px-4 py-3">Veículo</th>
                  <th className="px-4 py-3">Placa</th><th className="px-4 py-3 text-right">Valor pago</th>
                  <th className="px-4 py-3">Pagamento</th><th className="px-4 py-3">Entrada</th>
                  <th className="px-4 py-3">Saída</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {rows.map((o) => (
                  <tr key={o.id} onClick={() => router.push(`/os/${o.id}`)} className="cursor-pointer hover:bg-brand-50">
                    <td className="px-4 py-3">{o.clientName}</td>
                    <td className="px-4 py-3">{o.vehicle}</td>
                    <td className="px-4 py-3 font-mono">{o.plate}</td>
                    <td className="px-4 py-3 text-right font-semibold">{brl(o.total)}</td>
                    <td className="px-4 py-3">{methodText(o.method, o.installments)}</td>
                    <td className="px-4 py-3">{dateBR(o.entryDate)}</td>
                    <td className="px-4 py-3">{dateBR(o.exitDate)}</td>
                  </tr>
                ))}
              </tbody>
              <tfoot className="bg-slate-50 font-bold">
                <tr>
                  <td className="px-4 py-3" colSpan={3}>Total ({rows.length})</td>
                  <td className="px-4 py-3 text-right text-brand-700">{brl(shownTotal)}</td>
                  <td colSpan={3} />
                </tr>
              </tfoot>
            </table>

            <ul className="divide-y divide-slate-100 md:hidden">
              {rows.map((o) => (
                <li key={o.id}>
                  <button type="button" onClick={() => router.push(`/os/${o.id}`)}
                    className="block w-full space-y-1 p-4 text-left active:bg-brand-50">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-semibold text-slate-900">{o.clientName}</span>
                      <span className="font-bold text-brand-700">{brl(o.total)}</span>
                    </div>
                    <div className="text-sm text-slate-600">{o.vehicle} · <span className="font-mono">{o.plate}</span></div>
                    <div className="text-sm text-slate-600">{methodText(o.method, o.installments)}</div>
                    <div className="text-xs text-slate-500">Entrada {dateBR(o.entryDate) || '—'} · Saída {dateBR(o.exitDate) || '—'}</div>
                  </button>
                </li>
              ))}
            </ul>
          </>
        )}
      </section>
    </div>
  );
}

function methodText(method: string, installments: number | null) {
  return method === CREDIT_CARD && installments ? `${method} (${installments}x)` : method;
}
