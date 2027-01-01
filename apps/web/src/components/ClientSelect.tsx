'use client';

import type { Client, ClientListResponse } from '@friocar/shared';
import { useEffect, useId, useState } from 'react';
import { api } from '@/lib/api';

interface Props {
  value: string;
  error?: string;
  onChange: (name: string) => void;
  onSelect: (client: Client) => void;
}

/** Dados que ajudam a diferenciar homônimos. */
const describe = (c: Client) =>
  [c.phone, c.cpf && `CPF ${c.cpf}`, c.cnpj && `CNPJ ${c.cnpj}`, c.address].filter(Boolean).join(' · ');

/** Campo Nome da OS: texto livre com sugestões dos clientes cadastrados. */
export function ClientSelect({ value, error, onChange, onSelect }: Props) {
  const id = useId();
  const [open, setOpen] = useState(false);
  const [matches, setMatches] = useState<Client[]>([]);
  const [active, setActive] = useState(-1);
  const term = value.trim();

  useEffect(() => {
    setActive(-1);
    if (!open || term.length < 2) return setMatches([]);
    let stale = false;
    const timer = setTimeout(() => {
      api<ClientListResponse>(`/clients?pageSize=8&search=${encodeURIComponent(term)}`)
        // Sem sugestões o campo continua funcionando como texto livre.
        .then((r) => { if (!stale) setMatches(r.data); })
        .catch(() => { if (!stale) setMatches([]); });
    }, 300);
    return () => {
      stale = true;
      clearTimeout(timer);
    };
  }, [term, open]);

  const expanded = open && matches.length > 0;

  function choose(client: Client) {
    setOpen(false);
    onSelect(client);
  }

  function onKeyDown(e: React.KeyboardEvent) {
    if (expanded && (e.key === 'ArrowDown' || e.key === 'ArrowUp')) {
      e.preventDefault();
      const step = e.key === 'ArrowDown' ? 1 : -1;
      setActive((a) => (a < 0 && step < 0 ? matches.length - 1 : (a + step + matches.length) % matches.length));
    } else if (e.key === 'Enter') {
      e.preventDefault(); // Enter aqui nunca envia a OS
      if (expanded && matches[active]) choose(matches[active]);
    } else if (e.key === 'Escape') {
      setOpen(false);
    }
  }

  return (
    <div className="relative">
      <label className="label" htmlFor={id}>Nome<span className="text-red-600"> *</span></label>
      <input id={id} role="combobox" aria-expanded={expanded} aria-controls={`${id}-list`} autoComplete="off"
        className={`input ${error ? 'input-error' : ''}`} value={value}
        onChange={(e) => { onChange(e.target.value); setOpen(true); }}
        onBlur={() => setOpen(false)}
        onKeyDown={onKeyDown} />

      {expanded && (
        <ul id={`${id}-list`} role="listbox"
          className="absolute z-10 mt-1 max-h-64 w-full overflow-y-auto rounded-lg border border-slate-200 bg-white shadow-lg"
          onMouseDown={(e) => e.preventDefault()}>
          {matches.map((c, i) => (
            <li key={c.id} role="option" aria-selected={i === active}>
              <button type="button" tabIndex={-1} onClick={() => choose(c)}
                className={`w-full px-3 py-2 text-left text-sm hover:bg-brand-50 ${i === active ? 'bg-brand-50' : ''}`}>
                <span className="block font-semibold">{c.name}</span>
                <span className="block text-xs text-slate-500">{describe(c)}</span>
              </button>
            </li>
          ))}
        </ul>
      )}

      {error && <p className="mt-1 text-xs text-red-600">{error}</p>}
    </div>
  );
}
