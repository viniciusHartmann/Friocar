'use client';

import {
  calcTotal,
  CREDIT_CARD,
  MAX_INSTALLMENTS,
  orderInputSchema,
  PAYMENT_METHODS,
  type OrderStatus,
  type Service,
  type ServiceOrder,
} from '@friocar/shared';
import { CarFront, ClipboardList, MapPin, Plus, Search, Save, Trash2, User, Wrench, CheckCircle2, RotateCcw, Lock } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';
import { ServiceSelect } from '@/components/ServiceSelect';
import { api, ApiError } from '@/lib/api';
import { brl, todayISO } from '@/lib/format';
import { formatCep, lookupCep, onlyDigits, searchStreet, type Address } from '@/lib/viacep';

const TEXT_FIELDS = [
  'clientName', 'phone', 'email', 'cpf', 'cnpj',
  'address', 'addressNumber', 'neighborhood', 'city', 'state', 'zipCode',
  'vehicle', 'plate', 'color', 'year',
  'employee', 'entryDate', 'exitDate', 'hours', 'warranty', 'paymentMethod', 'installments', 'diagnosis',
] as const;
type TextField = (typeof TEXT_FIELDS)[number];

interface ItemState { quantity: string; serviceId: string; description: string; unitPrice: string }

function maskCpf(raw: string) {
  const d = onlyDigits(raw).slice(0, 11);
  return d
    .replace(/^(\d{3})(\d)/, '$1.$2')
    .replace(/^(\d{3})\.(\d{3})(\d)/, '$1.$2.$3')
    .replace(/^(\d{3})\.(\d{3})\.(\d{3})(\d)/, '$1.$2.$3-$4');
}

function maskCnpj(raw: string) {
  const d = onlyDigits(raw).slice(0, 14);
  return d
    .replace(/^(\d{2})(\d)/, '$1.$2')
    .replace(/^(\d{2})\.(\d{3})(\d)/, '$1.$2.$3')
    .replace(/^(\d{2})\.(\d{3})\.(\d{3})(\d)/, '$1.$2.$3/$4')
    .replace(/^(\d{2})\.(\d{3})\.(\d{3})\/(\d{4})(\d)/, '$1.$2.$3/$4-$5');
}

const num = (s: string) => Number(String(s).replace(',', '.'));

function fromOrder(o?: ServiceOrder) {
  const values = Object.fromEntries(TEXT_FIELDS.map((f) => [f, String(o?.[f] ?? '')])) as Record<TextField, string>;
  if (!o) {
    values.entryDate = todayISO();
    values.city = 'Joinville';
    values.state = 'SC';
  }
  const items: ItemState[] = o?.items.length
    ? o.items.map((i) => ({ quantity: String(i.quantity), serviceId: i.serviceId ?? '', description: i.description, unitPrice: String(i.unitPrice) }))
    : [{ quantity: '1', serviceId: '', description: '', unitPrice: '' }];
  return { values, items };
}

export function OrderForm({ initial, onSaved }: { initial?: ServiceOrder; onSaved?: (o: ServiceOrder) => void }) {
  const router = useRouter();
  const init = fromOrder(initial);
  const [values, setValues] = useState(init.values);
  const [items, setItems] = useState<ItemState[]>(init.items);
  const [status, setStatus] = useState<OrderStatus>(initial?.status ?? 'aberta');
  const locked = status === 'finalizada';
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [formError, setFormError] = useState('');
  const [notice, setNotice] = useState('');
  const [busy, setBusy] = useState(false);
  const [addrMsg, setAddrMsg] = useState('');
  const [addrBusy, setAddrBusy] = useState(false);
  const [candidates, setCandidates] = useState<Address[]>([]);

  const [services, setServices] = useState<Service[]>([]);
  const [servicesError, setServicesError] = useState('');

  useEffect(() => {
    api<Service[]>('/services')
      .then(setServices)
      .catch((e: Error) => setServicesError(`Não foi possível carregar os serviços: ${e.message}`));
  }, []);

  async function createService(name: string) {
    const created = await api<Service>('/services', { method: 'POST', body: JSON.stringify({ name }) });
    setServices((s) =>
      [...s.filter((x) => x.id !== created.id), created].sort((a, b) => a.name.localeCompare(b.name, 'pt-BR')),
    );
    return created;
  }

  const total = calcTotal(items.map((i) => ({ quantity: num(i.quantity) || 0, unitPrice: num(i.unitPrice) || 0 })));

  const set = (f: TextField, v: string) => setValues((s) => ({ ...s, [f]: v }));
  const setItem = (idx: number, patch: Partial<ItemState>) =>
    setItems((s) => s.map((it, i) => (i === idx ? { ...it, ...patch } : it)));

  function applyAddress(a: Address) {
    setValues((s) => ({
      ...s,
      zipCode: a.zipCode || s.zipCode,
      address: a.address || s.address,
      neighborhood: a.neighborhood || s.neighborhood,
      city: a.city || s.city,
      state: a.state || s.state,
    }));
  }

  async function onCepChange(raw: string) {
    const cep = formatCep(raw);
    set('zipCode', cep);
    setAddrMsg('');
    if (onlyDigits(cep).length !== 8) return;
    setAddrBusy(true);
    try {
      const a = await lookupCep(cep);
      if (a) {
        applyAddress(a);
        setCandidates([]);
        setAddrMsg(a.address ? 'Endereço preenchido. Informe o número.' : 'CEP geral da cidade: complete a rua.');
      } else setAddrMsg('CEP não encontrado.');
    } catch (e) {
      setAddrMsg((e as Error).message);
    } finally {
      setAddrBusy(false);
    }
  }

  async function onSearchStreet() {
    setAddrMsg('');
    setCandidates([]);
    setAddrBusy(true);
    try {
      const list = await searchStreet(values.state, values.city, values.address);
      if (list.length === 0) setAddrMsg('Nenhum endereço encontrado. Confira cidade, UF e o nome da rua.');
      else if (list.length === 1) {
        applyAddress(list[0]);
        setAddrMsg('Endereço preenchido. Informe o número.');
      } else {
        setCandidates(list);
        setAddrMsg(`${list.length} resultados — escolha um:`);
      }
    } catch (e) {
      setAddrMsg((e as Error).message);
    } finally {
      setAddrBusy(false);
    }
  }

  async function save(nextStatus: OrderStatus) {
    setFormError('');
    setNotice('');
    const cleanItems = items.filter((i) => i.description.trim() || i.unitPrice.trim());
    const payload = {
      ...values,
      status: nextStatus,
      items: cleanItems.map((i) => ({
        quantity: num(i.quantity),
        serviceId: i.serviceId || null,
        description: i.description,
        unitPrice: num(i.unitPrice || '0'),
      })),
    };

    const parsed = orderInputSchema.safeParse(payload);
    if (!parsed.success) {
      const map: Record<string, string> = {};
      for (const issue of parsed.error.issues) map[issue.path.join('.')] ??= issue.message;
      setErrors(map);
      setFormError('Confira os campos destacados.');
      return;
    }
    setErrors({});
    setBusy(true);
    try {
      const saved = initial
        ? await api<ServiceOrder>(`/orders/${initial.id}`, { method: 'PUT', body: JSON.stringify(payload) })
        : await api<ServiceOrder>('/orders', { method: 'POST', body: JSON.stringify(payload) });
      setStatus(saved.status);
      if (initial) {
        setNotice('Alterações salvas.');
        onSaved?.(saved);
        window.scrollTo({ top: 0, behavior: 'smooth' });
      } else {
        router.replace(`/os/${saved.id}`);
      }
    } catch (e) {
      if (e instanceof ApiError && e.issues?.length) {
        setErrors(Object.fromEntries(e.issues.map((i) => [i.path, i.message])));
      }
      setFormError((e as Error).message);
    } finally {
      setBusy(false);
    }
  }

  const field = (f: TextField, label: string, opts: { required?: boolean; type?: string; placeholder?: string; className?: string; upper?: boolean; inputMode?: 'numeric' | 'tel'; min?: string; max?: string; onValue?: (v: string) => void } = {}) => (
    <div className={opts.className}>
      <label className="label" htmlFor={f}>{label}{opts.required && <span className="text-red-600"> *</span>}</label>
      <input id={f} type={opts.type ?? 'text'} inputMode={opts.inputMode} placeholder={opts.placeholder} min={opts.min} max={opts.max}
        className={`input ${errors[f] ? 'input-error' : ''} ${opts.upper ? 'uppercase' : ''}`}
        value={values[f]} onChange={(e) => (opts.onValue ? opts.onValue(e.target.value) : set(f, e.target.value))} />
      {errors[f] && <p className="mt-1 text-xs text-red-600">{errors[f]}</p>}
    </div>
  );

  return (
    <form onSubmit={(e) => { e.preventDefault(); if (!locked) void save(status); }} className="space-y-4">
      {locked && (
        <p className="flex items-center gap-2 rounded-lg bg-amber-50 p-3 text-sm text-amber-800">
          <Lock size={16} /> Esta OS está finalizada e não pode ser alterada. Clique em <strong>Reabrir OS</strong> para editar.
        </p>
      )}
      <fieldset disabled={locked} className="contents">
      <section className="card">
        <h2 className="section-title"><User size={16} /> Cliente</h2>
        <div className="grid gap-4 sm:grid-cols-2">
          {field('clientName', 'Nome', { required: true, className: 'sm:col-span-2' })}
          {field('phone', 'Telefone / WhatsApp', { type: 'tel', inputMode: 'tel', placeholder: '(47) 99999-9999' })}
          {field('email', 'E-mail', { type: 'email' })}
          {field('cpf', 'CPF', { inputMode: 'numeric', placeholder: '000.000.000-00', onValue: (v) => set('cpf', maskCpf(v)) })}
          {field('cnpj', 'CNPJ', { inputMode: 'numeric', placeholder: '00.000.000/0000-00', onValue: (v) => set('cnpj', maskCnpj(v)) })}
        </div>
      </section>

      <section className="card">
        <h2 className="section-title"><MapPin size={16} /> Endereço</h2>
        <div className="grid gap-4 sm:grid-cols-6">
          {field('zipCode', 'CEP', { className: 'sm:col-span-2', inputMode: 'numeric', placeholder: '00000-000', onValue: onCepChange })}
          {field('city', 'Cidade', { className: 'sm:col-span-3' })}
          {field('state', 'UF', { className: 'sm:col-span-1', upper: true, placeholder: 'SC' })}
          <div className="sm:col-span-6">
            <label className="label" htmlFor="address">Endereço (rua)</label>
            <div className="flex gap-2">
              <input id="address" className="input" placeholder="Digite o nome da rua e clique em Buscar"
                value={values.address} onChange={(e) => set('address', e.target.value)}
                onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); void onSearchStreet(); } }} />
              <button type="button" className="btn-secondary shrink-0" disabled={addrBusy} onClick={onSearchStreet}>
                <Search size={16} /> {addrBusy ? 'Buscando…' : 'Buscar'}
              </button>
            </div>
            {addrMsg && <p className="mt-1 text-xs text-slate-600">{addrMsg}</p>}
            {candidates.length > 0 && (
              <ul className="mt-2 max-h-56 divide-y divide-slate-100 overflow-y-auto rounded-lg border border-slate-200">
                {candidates.map((c, i) => (
                  <li key={`${c.zipCode}-${i}`}>
                    <button type="button" className="w-full px-3 py-2 text-left text-sm hover:bg-brand-50"
                      onClick={() => { applyAddress(c); setCandidates([]); setAddrMsg('Endereço preenchido. Informe o número.'); }}>
                      <span className="font-semibold">{c.address}</span>
                      <span className="text-slate-500"> — {c.neighborhood || 'sem bairro'} · CEP {c.zipCode}</span>
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </div>
          {field('addressNumber', 'Nº', { className: 'sm:col-span-2' })}
          {field('neighborhood', 'Bairro', { className: 'sm:col-span-4' })}
        </div>
      </section>

      <section className="card">
        <h2 className="section-title"><CarFront size={16} /> Veículo</h2>
        <div className="grid gap-4 sm:grid-cols-4">
          {field('vehicle', 'Veículo', { required: true, className: 'sm:col-span-2', placeholder: 'Ex.: Golf' })}
          {field('plate', 'Placa', { required: true, upper: true, placeholder: 'ABC1D23' })}
          {field('year', 'Ano', { inputMode: 'numeric' })}
          {field('color', 'Cor', { className: 'sm:col-span-2' })}
        </div>
      </section>

      <section className="card">
        <h2 className="section-title"><ClipboardList size={16} /> Dados da ordem</h2>
        <div className="grid gap-4 sm:grid-cols-3">
          {field('entryDate', 'Data de entrada', {
            type: 'date', max: values.exitDate || undefined,
            onValue: (v) => setValues((s) => ({ ...s, entryDate: v, exitDate: s.exitDate && v && s.exitDate < v ? v : s.exitDate })),
          })}
          {field('exitDate', 'Data de saída', { type: 'date', required: true, min: values.entryDate || undefined })}
          {field('hours', 'Horas (Hs)')}
          {field('employee', 'Funcionário')}
          {field('warranty', 'Garantia', { placeholder: 'Ex.: 06 meses' })}
          <div>
            <label className="label" htmlFor="paymentMethod">Forma de pagamento <span className="font-normal text-slate-400">(obrigatória para finalizar)</span></label>
            <select id="paymentMethod" className={`input ${errors.paymentMethod ? 'input-error' : ''}`} value={values.paymentMethod}
              onChange={(e) => setValues((s) => ({
                ...s,
                paymentMethod: e.target.value,
                installments: e.target.value === CREDIT_CARD ? s.installments || '1' : '',
              }))}>
              <option value="">Selecione…</option>
              {PAYMENT_METHODS.map((p) => <option key={p} value={p}>{p}</option>)}
            </select>
            {errors.paymentMethod && <p className="mt-1 text-xs text-red-600">{errors.paymentMethod}</p>}
          </div>
          {values.paymentMethod === CREDIT_CARD && (
            <div>
              <label className="label" htmlFor="installments">Parcelas<span className="text-red-600"> *</span></label>
              <select id="installments" className={`input ${errors.installments ? 'input-error' : ''}`}
                value={values.installments} onChange={(e) => set('installments', e.target.value)}>
                {Array.from({ length: MAX_INSTALLMENTS }, (_, i) => i + 1).map((n) => (
                  <option key={n} value={n}>{n === 1 ? '1x (à vista)' : `${n}x`}</option>
                ))}
              </select>
              {errors.installments && <p className="mt-1 text-xs text-red-600">{errors.installments}</p>}
            </div>
          )}
          <div className="sm:col-span-3">
            <label className="label" htmlFor="diagnosis">Diagnóstico do veículo</label>
            <textarea id="diagnosis" rows={3} className="input" value={values.diagnosis}
              onChange={(e) => set('diagnosis', e.target.value)} />
          </div>
        </div>
      </section>

      <section className="card">
        <h2 className="section-title"><Wrench size={16} /> Serviços executados</h2>
        {servicesError && <p role="alert" className="mb-2 text-xs text-red-600">{servicesError}</p>}

        <div className="space-y-3">
          {items.map((it, idx) => {
            const line = (num(it.quantity) || 0) * (num(it.unitPrice) || 0);
            return (
              <div key={idx} className="grid grid-cols-12 items-end gap-2 rounded-lg border border-slate-200 p-3">
                <div className="col-span-3 sm:col-span-2">
                  <label className="label">Qtd.</label>
                  <input inputMode="decimal" className={`input ${errors[`items.${idx}.quantity`] ? 'input-error' : ''}`}
                    value={it.quantity} onChange={(e) => setItem(idx, { quantity: e.target.value })} />
                </div>
                <div className="col-span-9 sm:col-span-5">
                  <ServiceSelect services={services} value={it.serviceId} text={it.description} readOnly={locked}
                    error={errors[`items.${idx}.description`] ?? errors[`items.${idx}.serviceId`]}
                    onSelect={(s) => setItem(idx, { serviceId: s.id, description: s.name })}
                    onCreate={createService} />
                </div>
                <div className="col-span-5 sm:col-span-2">
                  <label className="label">Valor (R$)</label>
                  <input inputMode="decimal" placeholder="0,00" className={`input ${errors[`items.${idx}.unitPrice`] ? 'input-error' : ''}`}
                    value={it.unitPrice} onChange={(e) => setItem(idx, { unitPrice: e.target.value })} />
                </div>
                <div className="col-span-5 pb-2 text-right text-sm font-semibold text-slate-700 sm:col-span-2">
                  {brl(line)}
                </div>
                <div className="col-span-2 sm:col-span-1">
                  <button type="button" aria-label="Remover serviço" className="btn-danger w-full px-2"
                    disabled={items.length === 1}
                    onClick={() => setItems((s) => s.filter((_, i) => i !== idx))}>
                    <Trash2 size={16} />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
        {errors.items && <p className="mt-2 text-xs text-red-600">{errors.items}</p>}

        <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
          <button type="button" className="btn-secondary"
            onClick={() => setItems((s) => [...s, { quantity: '1', serviceId: '', description: '', unitPrice: '' }])}>
            <Plus size={16} /> Adicionar serviço
          </button>
          <div className="text-right">
            <div className="text-xs font-semibold text-slate-500 uppercase">Total</div>
            <div className="text-2xl font-extrabold text-brand-700">{brl(total)}</div>
          </div>
        </div>
      </section>
      </fieldset>

      {formError && <p role="alert" className="rounded-lg bg-red-50 p-3 text-sm text-red-700">{formError}</p>}
      {notice && <p className="rounded-lg bg-emerald-50 p-3 text-sm text-emerald-700">{notice}</p>}

      <div className="flex flex-col-reverse gap-3 sm:flex-row sm:justify-end">
        {status === 'finalizada' ? (
          <button type="button" className="btn-primary" disabled={busy} onClick={() => save('aberta')}>
            <RotateCcw size={16} /> {busy ? 'Reabrindo…' : 'Reabrir OS'}
          </button>
        ) : (
          <>
            <button type="button" className="btn-secondary" disabled={busy} onClick={() => save('aberta')}>
              <Save size={16} /> {busy ? 'Salvando…' : 'Salvar como aberta'}
            </button>
            <button type="button" className="btn-primary" disabled={busy} onClick={() => save('finalizada')}>
              <CheckCircle2 size={16} /> Finalizar OS
            </button>
          </>
        )}
      </div>
    </form>
  );
}
