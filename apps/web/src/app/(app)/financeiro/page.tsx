'use client';

import { CREDIT_CARD, type FinanceReport } from '@friocar/shared';
import { CalendarDays, ChevronDown, FilterX, Wallet } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { useEffect, useMemo, useState } from 'react';
import { Bar, BarChart, Cell, Pie, PieChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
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
  const [tab, setTab] = useState<'payment' | 'service'>('payment');
  const [selected, setSelected] = useState<string | null>(null); // forma de pagamento
  const [serviceSel, setServiceSel] = useState<string | null>(null); // chave do serviço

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
      .then((r) => { if (!cancelled) { setReport(r); setSelected(null); setServiceSel(null); } })
      .catch((e: Error) => { if (!cancelled) setError(e.message); })
      .finally(() => { if (!cancelled) setLoading(false); });
    return () => { cancelled = true; };
  }, [from, to]);

  const service = report?.byService.find((s) => s.key === serviceSel);
  const filterLabel = tab === 'payment' ? selected : service?.name;

  // `amount` = valor considerado na linha: total da OS ou, filtrando por serviço, só o do serviço.
  const rows = useMemo(() => {
    if (!report) return [];
    if (tab === 'payment') {
      return report.orders.filter((o) => !selected || o.method === selected).map((o) => ({ ...o, amount: o.total }));
    }
    return report.orders.flatMap((o) => {
      if (!serviceSel) return [{ ...o, amount: o.total }];
      const item = o.items.find((i) => i.key === serviceSel);
      return item ? [{ ...o, amount: item.total }] : [];
    });
  }, [report, tab, selected, serviceSel]);
  const shownTotal = useMemo(
    () => rows.reduce((acc, o) => acc + Math.round(o.amount * 100), 0) / 100,
    [rows],
  );
  const amountTitle = service && tab === 'service' ? 'Valor do serviço' : 'Valor pago';

  const periodLabel = !report
    ? ''
    : report.from === report.to ? dateBR(report.from) : `${dateBR(report.from)} a ${dateBR(report.to)}`;

  const toggle = (method: string) => setSelected((cur) => (cur === method ? null : method));
  const toggleService = (key: string) => setServiceSel((cur) => (cur === key ? null : key));
  const changeTab = (next: 'payment' | 'service') => {
    setTab(next);
    setSelected(null);
    setServiceSel(null);
  };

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

      {/* Abas */}
      <div role="tablist" className="grid grid-cols-2 gap-1 rounded-lg bg-slate-100 p-1 sm:inline-grid">
        {([['payment', 'Por forma de pagamento'], ['service', 'Por serviço']] as const).map(([id, label]) => (
          <button key={id} type="button" role="tab" aria-selected={tab === id} onClick={() => changeTab(id)}
            className={`rounded-md px-4 py-2 text-sm font-semibold transition ${
              tab === id ? 'bg-white text-brand-700 shadow-sm' : 'text-slate-600 hover:text-brand-700'
            }`}>
            {label}
          </button>
        ))}
      </div>

      {/* Total em destaque */}
      <section className="card bg-brand-700 text-white">
        <div className="text-xs font-semibold uppercase opacity-80">
          {filterLabel ? `Total em ${filterLabel}` : 'Total recebido'}{periodLabel && ` · ${periodLabel}`}
        </div>
        <div className="mt-1 text-3xl font-extrabold sm:text-4xl">{loading && !report ? '…' : brl(shownTotal)}</div>
        <div className="mt-1 text-sm opacity-90">
          {rows.length} {rows.length === 1 ? 'OS finalizada' : 'OS finalizadas'}
          {tab === 'service' && service && <> · quantidade: {qty(service.quantity)}</>}
          {filterLabel && report && <> · total do período: {brl(report.total)} ({report.count} OS)</>}
        </div>
      </section>

      {/* Gráfico por forma de pagamento */}
      {tab === 'payment' && (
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
      )}

      {/* Faturamento por serviço */}
      {tab === 'service' && (
        <section className="card">
          <div className="mb-2 flex items-center justify-between gap-2">
            <h2 className="section-title !mb-0">Por serviço</h2>
            {serviceSel && (
              <button type="button" className="btn-secondary px-3 py-1.5 text-xs" onClick={() => setServiceSel(null)}>
                <FilterX size={14} /> Limpar filtro
              </button>
            )}
          </div>

          {!report || report.byService.length === 0 ? (
            <p className="py-8 text-center text-sm text-slate-500">
              {loading ? 'Carregando…' : 'Nenhuma OS finalizada no período.'}
            </p>
          ) : (
            <>
              <ScrollableRows key={`${report.from}-${report.to}`} count={report.byService.length}>
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={report.byService} layout="vertical" margin={{ top: 0, bottom: 0, left: 0, right: 8 }}>
                    <XAxis type="number" hide />
                    <YAxis type="category" dataKey="name" width={130} interval={0} tickLine={false} axisLine={false}
                      tick={{ fontSize: 11, fill: '#475569' }}
                      tickFormatter={(v: string) => (v.length > 20 ? `${v.slice(0, 19)}…` : v)} />
                    <Tooltip formatter={(v) => [brl(Number(v)), 'Total']} />
                    <Bar dataKey="total" radius={[0, 4, 4, 0]} cursor="pointer"
                      onClick={(_, i) => { const k = report.byService[i]?.key; if (k) toggleService(k); }}>
                      {report.byService.map((s) => (
                        <Cell key={s.key} fill="#0865a0" fillOpacity={!serviceSel || serviceSel === s.key ? 1 : 0.25} />
                      ))}
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
              </ScrollableRows>

              <ul className="mt-4 grid gap-2 md:grid-cols-2">
                {report.byService.map((s) => {
                  const active = serviceSel === s.key;
                  return (
                    <li key={s.key}>
                      <button type="button" onClick={() => toggleService(s.key)} aria-pressed={active}
                        className={`flex h-full w-full items-center justify-between gap-3 rounded-lg border px-3 py-2 text-left text-sm transition ${
                          active ? 'border-brand-700 bg-brand-50' : 'border-slate-200 hover:bg-slate-50'
                        }`}>
                        <span>
                          <span className="block font-semibold text-slate-800">{s.name}</span>
                          <span className="block text-xs text-slate-500">
                            {s.count} OS · qtd. {qty(s.quantity)} · média {brl(s.total / s.quantity)}
                          </span>
                        </span>
                        <span className="text-right">
                          <span className="block font-bold text-slate-900">{brl(s.total)}</span>
                          <span className="block text-xs text-slate-500">{percent(s.total, report.total)}</span>
                        </span>
                      </button>
                    </li>
                  );
                })}
              </ul>
              <p className="mt-2 text-xs text-slate-500">Clique numa barra ou num serviço para filtrar a lista abaixo.</p>
            </>
          )}
        </section>
      )}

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
                  <th className="px-4 py-3">Placa</th><th className="px-4 py-3 text-right">{amountTitle}</th>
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
                    <td className="px-4 py-3 text-right font-semibold">{brl(o.amount)}</td>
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
                      <span className="font-bold text-brand-700">{brl(o.amount)}</span>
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

const CHART_ROW = 34; // altura de cada barra
const CHART_VISIBLE = 5;

/** Mostra até 5 barras por vez; o restante fica na rolagem, com aviso de quantas faltam. */
function ScrollableRows({ count, children }: { count: number; children: React.ReactNode }) {
  const [scrolled, setScrolled] = useState(0); // barras já roladas para cima
  const below = Math.max(0, count - CHART_VISIBLE - scrolled);

  return (
    <div>
      <div className="relative">
        <div className="overflow-y-auto" style={{ maxHeight: CHART_VISIBLE * CHART_ROW }} tabIndex={0}
          role="region" aria-label="Gráfico de total por serviço"
          onScroll={(e) => setScrolled(Math.round(e.currentTarget.scrollTop / CHART_ROW))}>
          <div className="w-full" style={{ height: count * CHART_ROW }}>{children}</div>
        </div>
        {below > 0 && (
          <div className="pointer-events-none absolute inset-x-0 bottom-0 h-8 bg-gradient-to-t from-white to-transparent" />
        )}
      </div>
      {count > CHART_VISIBLE && (
        <p className="mt-1 flex items-center justify-center gap-1 text-xs font-semibold text-brand-700">
          {below > 0 ? (
            <><ChevronDown size={14} /> Mais {below} {below === 1 ? 'serviço' : 'serviços'} abaixo: role o gráfico</>
          ) : (
            'Fim da lista'
          )}
        </p>
      )}
    </div>
  );
}

const qty = (n: number) => n.toLocaleString('pt-BR');
const percent = (part: number, whole: number) =>
  (whole ? part / whole : 0).toLocaleString('pt-BR', { style: 'percent', maximumFractionDigits: 1 });

function methodText(method: string, installments: number | null) {
  return method === CREDIT_CARD && installments ? `${method} (${installments}x)` : method;
}
