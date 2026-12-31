'use client';

import { serviceInputSchema, serviceKey, type Service, type ServiceUsage } from '@friocar/shared';
import { Check, Pencil, Plus, Trash2, Wrench, X } from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import { api, ApiError } from '@/lib/api';

const osCount = (n: number) => (n === 1 ? '1 OS' : `${n} OS`);

/** Valida o nome digitado; devolve o nome pronto ou a mensagem de erro. */
function checkName(raw: string, services: Service[], ignoreId?: string): { name: string; error?: string } {
  const parsed = serviceInputSchema.safeParse({ name: raw.replace(/\s+/g, ' ') });
  if (!parsed.success) return { name: '', error: parsed.error.issues[0].message };
  const { name } = parsed.data;
  const same = services.find((s) => s.id !== ignoreId && serviceKey(s.name) === serviceKey(name));
  return same ? { name, error: `Já existe o serviço "${same.name}".` } : { name };
}

export default function ServicesPage() {
  const [services, setServices] = useState<ServiceUsage[]>([]);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [newName, setNewName] = useState('');
  const [search, setSearch] = useState('');
  const [editing, setEditing] = useState<{ id: string; name: string } | null>(null);
  const [removing, setRemoving] = useState<ServiceUsage | null>(null);
  const [replacementId, setReplacementId] = useState('');
  const [removeError, setRemoveError] = useState('');

  const load = useCallback(
    () =>
      api<ServiceUsage[]>('/services/usage')
        .then((list) => {
          setServices(list);
          return list;
        })
        .catch((e: Error) => {
          setError(e.message);
          return null;
        })
        .finally(() => setLoading(false)),
    [],
  );
  useEffect(() => {
    void load();
  }, [load]);

  function clearMessages() {
    setError('');
    setNotice('');
  }

  async function onCreate(e: React.FormEvent) {
    e.preventDefault();
    clearMessages();
    const { name, error: invalid } = checkName(newName, services);
    if (invalid) return setError(invalid);
    setBusy(true);
    try {
      await api<Service>('/services', { method: 'POST', body: JSON.stringify({ name }) });
      setNewName('');
      setNotice(`Serviço "${name}" cadastrado.`);
      await load();
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setBusy(false);
    }
  }

  async function onRename(e: React.FormEvent, service: ServiceUsage) {
    e.preventDefault();
    if (!editing) return;
    clearMessages();
    const { name, error: invalid } = checkName(editing.name, services, service.id);
    if (invalid) return setError(invalid);
    if (name === service.name) return setEditing(null);
    setBusy(true);
    try {
      await api<Service>(`/services/${service.id}`, { method: 'PUT', body: JSON.stringify({ name }) });
      setEditing(null);
      setNotice(
        service.orderCount
          ? `Nome alterado para "${name}" e atualizado em ${osCount(service.orderCount)}.`
          : `Nome alterado para "${name}".`,
      );
      await load();
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setBusy(false);
    }
  }

  function askRemove(service: ServiceUsage) {
    clearMessages();
    setEditing(null);
    setReplacementId('');
    setRemoveError('');
    setRemoving(service);
  }

  async function onRemove() {
    if (!removing || busy) return;
    const inUse = removing.itemCount > 0;
    const replacement = services.find((s) => s.id === replacementId);
    if (inUse && !replacement) return setRemoveError('Escolha o serviço que vai substituir este.');
    setRemoveError('');
    setBusy(true);
    try {
      const query = inUse ? `?replacementId=${replacementId}` : '';
      await api<void>(`/services/${removing.id}${query}`, { method: 'DELETE' });
      setNotice(
        inUse
          ? `"${removing.name}" excluído e substituído por "${replacement!.name}" em ${osCount(removing.orderCount)}.`
          : `"${removing.name}" excluído.`,
      );
      setRemoving(null);
      await load();
    } catch (err) {
      setRemoveError((err as Error).message);
      // A lista pode estar desatualizada (serviço usado ou excluído por outra pessoa): recarrega.
      if (err instanceof ApiError && [400, 404, 409].includes(err.status)) {
        const list = await load();
        const current = list?.find((s) => s.id === removing.id);
        if (current) setRemoving(current);
      }
    } finally {
      setBusy(false);
    }
  }

  const key = serviceKey(search);
  const visible = services.filter((s) => serviceKey(s.name).includes(key));
  const others = services.filter((s) => s.id !== removing?.id);

  return (
    <div className="space-y-4">
      <h1 className="text-xl font-bold text-slate-900">Serviços</h1>

      <form onSubmit={onCreate} className="card space-y-3">
        <h2 className="section-title"><Plus size={16} /> Cadastrar serviço</h2>
        <div className="flex flex-col gap-3 sm:flex-row">
          <input aria-label="Nome do novo serviço" placeholder="Nome do serviço" maxLength={200} className="input"
            value={newName} onChange={(e) => setNewName(e.target.value)} />
          <button type="submit" disabled={busy || loading} className="btn-primary shrink-0">
            <Plus size={16} /> Cadastrar
          </button>
        </div>
      </form>

      {error && <p role="alert" className="rounded-lg bg-red-50 p-3 text-sm text-red-700">{error}</p>}
      {notice && <p role="status" className="rounded-lg bg-emerald-50 p-3 text-sm text-emerald-700">{notice}</p>}

      <div className="card overflow-hidden p-0 sm:p-0">
        <div className="border-b border-slate-100 p-4">
          <input type="search" aria-label="Pesquisar serviço" placeholder="Pesquisar serviço…" className="input"
            value={search} onChange={(e) => setSearch(e.target.value)} />
        </div>
        {loading ? (
          <p className="p-6 text-center text-sm text-slate-500">Carregando…</p>
        ) : visible.length === 0 ? (
          <p className="p-6 text-center text-sm text-slate-500">Nenhum serviço encontrado.</p>
        ) : (
          <ul className="divide-y divide-slate-100">
            {visible.map((s) => (
              <li key={s.id} className="p-4">
                {editing?.id === s.id ? (
                  <form onSubmit={(e) => onRename(e, s)} className="space-y-2">
                    <div className="flex gap-2">
                      <input autoFocus aria-label={`Novo nome de ${s.name}`} maxLength={200} className="input min-w-0"
                        value={editing.name} onChange={(e) => setEditing({ id: s.id, name: e.target.value })}
                        onKeyDown={(e) => { if (e.key === 'Escape') setEditing(null); }} />
                      <button type="submit" disabled={busy} className="btn-primary shrink-0 px-3" aria-label="Salvar nome">
                        <Check size={16} />
                      </button>
                      <button type="button" disabled={busy} className="btn-secondary shrink-0 px-3" aria-label="Cancelar"
                        onClick={() => setEditing(null)}>
                        <X size={16} />
                      </button>
                    </div>
                    {s.orderCount > 0 && (
                      <p className="text-xs text-amber-700">
                        O novo nome também será aplicado em {osCount(s.orderCount)}, inclusive finalizadas. Os valores não mudam.
                      </p>
                    )}
                  </form>
                ) : (
                  <div className="flex items-center justify-between gap-3">
                    <div className="min-w-0">
                      <div className="font-semibold break-words text-slate-900">{s.name}</div>
                      <div className="text-xs text-slate-500">
                        {s.orderCount ? `Usado em ${osCount(s.orderCount)}` : 'Sem uso'}
                      </div>
                    </div>
                    <div className="flex shrink-0 gap-2">
                      <button className="btn-secondary px-3" disabled={busy} aria-label={`Editar ${s.name}`}
                        onClick={() => { clearMessages(); setEditing({ id: s.id, name: s.name }); }}>
                        <Pencil size={16} />
                      </button>
                      <button className="btn-danger px-3" disabled={busy} aria-label={`Excluir ${s.name}`}
                        onClick={() => askRemove(s)}>
                        <Trash2 size={16} />
                      </button>
                    </div>
                  </div>
                )}
              </li>
            ))}
          </ul>
        )}
      </div>

      {removing && (
        <dialog ref={(el) => { if (el && !el.open) el.showModal(); }} aria-labelledby="remove-title"
          onCancel={(e) => { e.preventDefault(); if (!busy) setRemoving(null); }}
          className="m-auto w-[calc(100%-2rem)] max-w-sm rounded-xl bg-white p-5 shadow-xl backdrop:bg-slate-900/50">
          <h3 id="remove-title" className="text-base font-bold text-slate-900">Excluir serviço?</h3>
          <p className="mt-2 text-sm text-slate-600">
            <strong className="break-words text-slate-900">&quot;{removing.name}&quot;</strong> será excluído da lista.
          </p>

          {removing.itemCount > 0 && (
            <div className="mt-3 space-y-3">
              <p className="flex gap-2 rounded-lg bg-amber-50 p-3 text-sm text-amber-800">
                <Wrench size={16} className="mt-0.5 shrink-0" />
                <span>
                  Este serviço está em <strong>{osCount(removing.orderCount)}</strong>. Para não deixar valor sem serviço no
                  faturamento, escolha outro para substituí-lo. Os valores das OS não mudam.
                </span>
              </p>
              {others.length ? (
                <div>
                  <label className="label" htmlFor="replacement">Substituir por<span className="text-red-600"> *</span></label>
                  <select id="replacement" className="input" value={replacementId}
                    onChange={(e) => { setReplacementId(e.target.value); setRemoveError(''); }}>
                    <option value="">Selecione…</option>
                    {others.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
                  </select>
                </div>
              ) : (
                <p className="text-sm text-slate-600">Cadastre outro serviço antes de excluir este.</p>
              )}
            </div>
          )}

          {removeError && <p role="alert" className="mt-2 text-xs text-red-600">{removeError}</p>}

          <div className="mt-5 flex justify-end gap-2">
            <button type="button" autoFocus className="btn-secondary" disabled={busy} onClick={() => setRemoving(null)}>
              Cancelar
            </button>
            <button type="button" className="btn-danger" disabled={busy || (removing.itemCount > 0 && !replacementId)}
              onClick={() => void onRemove()}>
              {busy ? 'Excluindo…' : removing.itemCount > 0 ? 'Substituir e excluir' : 'Sim, excluir'}
            </button>
          </div>
        </dialog>
      )}
    </div>
  );
}
