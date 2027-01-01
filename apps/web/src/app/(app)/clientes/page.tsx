'use client';

import {
  CLIENT_FIELDS,
  clientInputSchema,
  type Client,
  type ClientField,
  type ClientListResponse,
} from '@friocar/shared';
import { Pencil, Trash2 } from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import { api } from '@/lib/api';
import { CLIENT_FIELD_LABELS, maskCnpj, maskCpf } from '@/lib/format';
import { formatCep, lookupCep, onlyDigits } from '@/lib/viacep';

const PAGE_SIZE = 20;

type Form = Record<'name' | ClientField, string>;

const toForm = (c: Client): Form => ({
  name: c.name,
  ...(Object.fromEntries(CLIENT_FIELDS.map((f) => [f, c[f] ?? ''])) as Record<ClientField, string>),
});

/** Ordem e largura dos campos na janela de edição (grade de 6 colunas). */
const FIELDS: { name: 'name' | ClientField; span: string }[] = [
  { name: 'name', span: 'sm:col-span-6' },
  { name: 'phone', span: 'sm:col-span-3' },
  { name: 'email', span: 'sm:col-span-3' },
  { name: 'cpf', span: 'sm:col-span-3' },
  { name: 'cnpj', span: 'sm:col-span-3' },
  { name: 'zipCode', span: 'sm:col-span-2' },
  { name: 'city', span: 'sm:col-span-3' },
  { name: 'state', span: 'sm:col-span-1' },
  { name: 'address', span: 'sm:col-span-4' },
  { name: 'addressNumber', span: 'sm:col-span-2' },
  { name: 'neighborhood', span: 'sm:col-span-6' },
];

export default function ClientsPage() {
  const [list, setList] = useState<ClientListResponse | null>(null);
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  const [version, setVersion] = useState(0); // recarrega após alterar/excluir
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [busy, setBusy] = useState(false);

  const [editing, setEditing] = useState<{ id: string; form: Form } | null>(null);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [removing, setRemoving] = useState<Client | null>(null);
  const [dialogError, setDialogError] = useState('');

  const reload = useCallback(() => setVersion((v) => v + 1), []);

  useEffect(() => {
    let stale = false;
    const timer = setTimeout(() => {
      api<ClientListResponse>(`/clients?page=${page}&pageSize=${PAGE_SIZE}&search=${encodeURIComponent(search.trim())}`)
        .then((r) => {
          if (stale) return;
          setError('');
          // Excluiu o último da página: volta uma.
          if (!r.data.length && page > 1) setPage(page - 1);
          else setList(r);
        })
        .catch((e: Error) => { if (!stale) setError(e.message); });
    }, 300);
    return () => {
      stale = true;
      clearTimeout(timer);
    };
  }, [search, page, version]);

  function open(action: () => void) {
    setNotice('');
    setErrors({});
    setDialogError('');
    action();
  }

  const set = (f: keyof Form, v: string) =>
    setEditing((s) => (s ? { ...s, form: { ...s.form, [f]: v } } : s));

  async function onChange(f: keyof Form, raw: string) {
    if (f === 'cpf') return set(f, maskCpf(raw));
    if (f === 'cnpj') return set(f, maskCnpj(raw));
    if (f === 'state') return set(f, raw.toUpperCase().slice(0, 2));
    if (f !== 'zipCode') return set(f, raw);

    const cep = formatCep(raw);
    set('zipCode', cep);
    if (onlyDigits(cep).length !== 8) return;
    const a = await lookupCep(cep).catch(() => null);
    if (!a) return;
    setEditing((s) =>
      s && s.form.zipCode === cep
        ? {
            ...s,
            form: {
              ...s.form,
              address: a.address || s.form.address,
              neighborhood: a.neighborhood || s.form.neighborhood,
              city: a.city || s.form.city,
              state: a.state || s.form.state,
            },
          }
        : s,
    );
  }

  async function onSave(e: React.FormEvent) {
    e.preventDefault();
    if (!editing || busy) return;
    setDialogError('');
    const parsed = clientInputSchema.safeParse(editing.form);
    if (!parsed.success) {
      setErrors(Object.fromEntries(parsed.error.issues.map((i) => [i.path.join('.'), i.message])));
      return;
    }
    setErrors({});
    setBusy(true);
    try {
      await api<Client>(`/clients/${editing.id}`, { method: 'PUT', body: JSON.stringify(editing.form) });
      setEditing(null);
      setNotice(`Cadastro de "${parsed.data.name}" atualizado.`);
      reload();
    } catch (err) {
      setDialogError((err as Error).message);
    } finally {
      setBusy(false);
    }
  }

  async function onRemove() {
    if (!removing || busy) return;
    setDialogError('');
    setBusy(true);
    try {
      await api<void>(`/clients/${removing.id}`, { method: 'DELETE' });
      setRemoving(null);
      setNotice(`"${removing.name}" excluído.`);
      reload();
    } catch (err) {
      setDialogError((err as Error).message);
      reload();
    } finally {
      setBusy(false);
    }
  }

  const pages = list ? Math.max(1, Math.ceil(list.total / PAGE_SIZE)) : 1;

  return (
    <div className="space-y-4">
      <h1 className="text-xl font-bold text-slate-900">Clientes</h1>
      <p className="text-sm text-slate-600">
        Os clientes são cadastrados ao salvar uma OS com ao menos um dado além do nome.
      </p>

      {error && <p role="alert" className="rounded-lg bg-red-50 p-3 text-sm text-red-700">{error}</p>}
      {notice && <p role="status" className="rounded-lg bg-emerald-50 p-3 text-sm text-emerald-700">{notice}</p>}

      <div className="card overflow-hidden p-0 sm:p-0">
        <div className="border-b border-slate-100 p-4">
          <input type="search" aria-label="Pesquisar cliente" placeholder="Pesquisar por nome, telefone, CPF ou CNPJ…"
            className="input" value={search} onChange={(e) => { setSearch(e.target.value); setPage(1); }} />
        </div>
        {!list ? (
          <p className="p-6 text-center text-sm text-slate-500">{error ? 'Lista indisponível.' : 'Carregando…'}</p>
        ) : list.data.length === 0 ? (
          <p className="p-6 text-center text-sm text-slate-500">Nenhum cliente encontrado.</p>
        ) : (
          <ul className="divide-y divide-slate-100">
            {list.data.map((c) => (
              <li key={c.id} className="flex items-center justify-between gap-3 p-4">
                <div className="min-w-0 break-words">
                  <div className="font-semibold text-slate-900">{c.name}</div>
                  <div className="text-xs text-slate-500">
                    {[c.phone, c.email, c.cpf && `CPF ${c.cpf}`, c.cnpj && `CNPJ ${c.cnpj}`].filter(Boolean).join(' · ')}
                  </div>
                  <div className="text-xs text-slate-500">
                    {[c.address, c.addressNumber, c.neighborhood, c.city].filter(Boolean).join(', ')}
                  </div>
                </div>
                <div className="flex shrink-0 gap-2">
                  <button className="btn-secondary px-3" aria-label={`Editar ${c.name}`}
                    onClick={() => open(() => setEditing({ id: c.id, form: toForm(c) }))}>
                    <Pencil size={16} />
                  </button>
                  <button className="btn-danger px-3" aria-label={`Excluir ${c.name}`}
                    onClick={() => open(() => setRemoving(c))}>
                    <Trash2 size={16} />
                  </button>
                </div>
              </li>
            ))}
          </ul>
        )}
      </div>

      {pages > 1 && (
        <div className="flex items-center justify-center gap-3 text-sm text-slate-600">
          <button className="btn-secondary" disabled={page <= 1} onClick={() => setPage(page - 1)}>Anterior</button>
          <span>Página {page} de {pages}</span>
          <button className="btn-secondary" disabled={page >= pages} onClick={() => setPage(page + 1)}>Próxima</button>
        </div>
      )}

      {editing && (
        <dialog ref={(el) => { if (el && !el.open) el.showModal(); }} aria-labelledby="edit-title"
          onCancel={(e) => { e.preventDefault(); if (!busy) setEditing(null); }}
          className="m-auto max-h-[90dvh] w-[calc(100%-2rem)] max-w-2xl overflow-y-auto rounded-xl bg-white p-5 shadow-xl backdrop:bg-slate-900/50">
          <h3 id="edit-title" className="text-base font-bold text-slate-900">Editar cliente</h3>
          <p className="mt-1 text-xs text-slate-500">A alteração vale para as próximas OS. As já lançadas não mudam.</p>
          <form onSubmit={onSave} noValidate>
            <div className="mt-4 grid gap-3 sm:grid-cols-6">
              {FIELDS.map(({ name, span }) => (
                <div key={name} className={span}>
                  <label className="label" htmlFor={`client-${name}`}>{CLIENT_FIELD_LABELS[name]}</label>
                  <input id={`client-${name}`} className={`input ${errors[name] ? 'input-error' : ''}`}
                    value={editing.form[name]} onChange={(e) => void onChange(name, e.target.value)} />
                  {errors[name] && <p className="mt-1 text-xs text-red-600">{errors[name]}</p>}
                </div>
              ))}
            </div>
            {dialogError && <p role="alert" className="mt-3 text-xs text-red-600">{dialogError}</p>}
            <div className="mt-5 flex justify-end gap-2">
              <button type="button" className="btn-secondary" disabled={busy} onClick={() => setEditing(null)}>
                Cancelar
              </button>
              <button type="submit" className="btn-primary" disabled={busy}>{busy ? 'Salvando…' : 'Salvar'}</button>
            </div>
          </form>
        </dialog>
      )}

      {removing && (
        <dialog ref={(el) => { if (el && !el.open) el.showModal(); }} aria-labelledby="remove-title"
          onCancel={(e) => { e.preventDefault(); if (!busy) setRemoving(null); }}
          className="m-auto w-[calc(100%-2rem)] max-w-sm rounded-xl bg-white p-5 shadow-xl backdrop:bg-slate-900/50">
          <h3 id="remove-title" className="text-base font-bold text-slate-900">Excluir cliente?</h3>
          <p className="mt-2 text-sm text-slate-600">
            <strong className="break-words text-slate-900">&quot;{removing.name}&quot;</strong> sairá do cadastro. As OS já
            lançadas continuam como estão.
          </p>
          {dialogError && <p role="alert" className="mt-2 text-xs text-red-600">{dialogError}</p>}
          <div className="mt-5 flex justify-end gap-2">
            <button type="button" autoFocus className="btn-secondary" disabled={busy} onClick={() => setRemoving(null)}>
              Cancelar
            </button>
            <button type="button" className="btn-danger" disabled={busy} onClick={() => void onRemove()}>
              {busy ? 'Excluindo…' : 'Sim, excluir'}
            </button>
          </div>
        </dialog>
      )}
    </div>
  );
}
