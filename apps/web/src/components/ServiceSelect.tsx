'use client';

import { serviceKey, type Service } from '@friocar/shared';
import { Plus } from 'lucide-react';
import { useId, useRef, useState } from 'react';

interface Props {
  services: Service[];
  /** Serviço selecionado ('' = nenhum). */
  value: string;
  /** Nome do serviço selecionado ou o texto antigo, sem vínculo. */
  text: string;
  error?: string;
  /** OS finalizada: só exibe. */
  readOnly?: boolean;
  onSelect: (service: Service) => void;
  onCreate: (name: string) => Promise<Service>;
}

/** Campo de serviço: pesquisa no catálogo (sem diferenciar acentos/maiúsculas) e permite cadastrar. */
export function ServiceSelect({ services, value, text, error, readOnly, onSelect, onCreate }: Props) {
  const id = useId();
  const inputRef = useRef<HTMLInputElement>(null);
  const [confirmName, setConfirmName] = useState<string | null>(null); // nome aguardando confirmação
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState<string | null>(null); // null = mostrando o selecionado
  const [active, setActive] = useState(-1); // -1 = nada destacado (Enter não troca o selecionado)
  const [creating, setCreating] = useState(false);
  const [createError, setCreateError] = useState('');

  const typed = (query ?? '').replace(/\s+/g, ' ').trim();
  const key = serviceKey(typed);
  const matches = services
    .filter((s) => serviceKey(s.name).includes(key))
    // Quem começa com o texto digitado aparece primeiro.
    .sort((a, b) => Number(!serviceKey(a.name).startsWith(key)) - Number(!serviceKey(b.name).startsWith(key)));
  const exact = services.find((s) => serviceKey(s.name) === key);
  const canCreate = typed.length >= 2 && !exact;
  const optionCount = matches.length + (canCreate ? 1 : 0);

  function close() {
    setOpen(false);
    setQuery(null);
    setActive(-1);
  }

  function choose(service: Service) {
    onSelect(service);
    setCreateError('');
    close();
  }

  /** Abre a confirmação: nada é cadastrado só com o clique na lista. */
  function askCreate() {
    setConfirmName(typed);
    setCreateError('');
    close();
  }

  /** Volta ao campo com o texto digitado, para corrigir o nome. */
  function cancelCreate() {
    if (creating || confirmName === null) return;
    inputRef.current?.focus();
    setQuery(confirmName);
    setConfirmName(null);
  }

  async function create() {
    if (creating || confirmName === null) return;
    setCreating(true);
    setCreateError('');
    try {
      choose(await onCreate(confirmName));
      setConfirmName(null);
    } catch (e) {
      setCreateError((e as Error).message);
    } finally {
      setCreating(false);
    }
  }

  function onKeyDown(e: React.KeyboardEvent) {
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      e.preventDefault();
      setOpen(true);
      const step = e.key === 'ArrowDown' ? 1 : -1;
      if (optionCount) setActive((a) => (a < 0 && step < 0 ? optionCount - 1 : (a + step + optionCount) % optionCount));
    } else if (e.key === 'Enter') {
      e.preventDefault(); // Enter aqui nunca envia a OS
      if (!open) return;
      if (matches[active]) choose(matches[active]);
      else if (canCreate) askCreate();
    } else if (e.key === 'Escape') {
      close();
    }
  }

  const unlinked = !readOnly && !value && text;

  return (
    <div className="relative">
      <label className="label" htmlFor={id}>Serviço</label>
      <input ref={inputRef} id={id} role="combobox" aria-expanded={open} aria-controls={`${id}-list`} autoComplete="off"
        placeholder="Pesquise o serviço…" className={`input ${error ? 'input-error' : ''}`}
        value={query ?? text}
        onFocus={(e) => { setOpen(true); e.target.select(); }}
        onClick={() => setOpen(true)}
        onChange={(e) => { setQuery(e.target.value); setOpen(true); setActive(0); }}
        onBlur={() => {
          // Digitou o nome completo e saiu do campo: seleciona. Texto incompleto é descartado.
          if (query !== null && exact) choose(exact);
          else close();
        }}
        onKeyDown={onKeyDown} />

      {open && (
        <ul id={`${id}-list`} role="listbox"
          className="absolute z-10 mt-1 max-h-60 w-full overflow-y-auto rounded-lg border border-slate-200 bg-white shadow-lg"
          onMouseDown={(e) => e.preventDefault()}>
          {matches.map((s, i) => (
            <li key={s.id} role="option" aria-selected={s.id === value}>
              <button type="button" tabIndex={-1} onClick={() => choose(s)}
                className={`w-full px-3 py-2 text-left text-sm hover:bg-brand-50 ${i === active ? 'bg-brand-50' : ''}`}>
                {s.name}
              </button>
            </li>
          ))}
          {canCreate && (
            <li role="option" aria-selected={false}>
              <button type="button" tabIndex={-1} onClick={askCreate}
                className={`flex w-full items-center gap-2 border-t border-slate-100 px-3 py-2 text-left text-sm font-semibold text-brand-700 hover:bg-brand-50 ${active === matches.length ? 'bg-brand-50' : ''}`}>
                <Plus size={14} /> Cadastrar serviço &quot;{typed}&quot;
              </button>
            </li>
          )}
          {optionCount === 0 && <li className="px-3 py-2 text-sm text-slate-500">Digite o nome do serviço.</li>}
        </ul>
      )}

      {unlinked && <p className="mt-1 text-xs text-amber-700">Texto antigo: selecione o serviço correspondente.</p>}
      {error && <p className="mt-1 text-xs text-red-600">{error}</p>}

      {confirmName !== null && (
        <dialog ref={(el) => { if (el && !el.open) el.showModal(); }} aria-labelledby={`${id}-confirm`}
          onCancel={(e) => { e.preventDefault(); cancelCreate(); }}
          className="m-auto w-[calc(100%-2rem)] max-w-sm rounded-xl bg-white p-5 shadow-xl backdrop:bg-slate-900/50">
          <h3 id={`${id}-confirm`} className="text-base font-bold text-slate-900">Cadastrar novo serviço?</h3>
          <p className="mt-2 text-sm text-slate-600">
            <strong className="break-words text-slate-900">&quot;{confirmName}&quot;</strong> vai ser cadastrado como serviço. Tem certeza?
          </p>
          {createError && <p role="alert" className="mt-2 text-xs text-red-600">{createError}</p>}
          <div className="mt-5 flex justify-end gap-2">
            {/* Foco no Cancelar: um Enter repetido não cadastra sem querer. */}
            <button type="button" autoFocus className="btn-secondary" disabled={creating} onClick={cancelCreate}>
              Cancelar
            </button>
            <button type="button" className="btn-primary" disabled={creating} onClick={() => void create()}>
              {creating ? 'Cadastrando…' : 'Sim, cadastrar'}
            </button>
          </div>
        </dialog>
      )}
    </div>
  );
}
