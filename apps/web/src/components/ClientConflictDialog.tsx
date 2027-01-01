'use client';

import type { ClientDecision, ClientSyncPreview } from '@friocar/shared';
import { CLIENT_FIELD_LABELS } from '@/lib/format';

interface Props {
  conflict: Extract<ClientSyncPreview, { action: 'conflict' }>;
  onDecide: (decision: ClientDecision) => void;
  onCancel: () => void;
}

/** A OS traz dado diferente do cadastro: o usuário decide o que fazer antes de salvar. */
export function ClientConflictDialog({ conflict, onDecide, onCancel }: Props) {
  return (
    <dialog ref={(el) => { if (el && !el.open) el.showModal(); }} aria-labelledby="client-conflict"
      onCancel={(e) => { e.preventDefault(); onCancel(); }}
      className="m-auto w-[calc(100%-2rem)] max-w-md rounded-xl bg-white p-5 shadow-xl backdrop:bg-slate-900/50">
      <h3 id="client-conflict" className="text-base font-bold text-slate-900">Atualizar o cadastro do cliente?</h3>
      <p className="mt-2 text-sm text-slate-600">
        <strong className="break-words text-slate-900">{conflict.clientName}</strong> já está cadastrado com dados
        diferentes. A OS será salva com o que você digitou.
      </p>

      <ul className="mt-3 max-h-56 divide-y divide-slate-100 overflow-y-auto rounded-lg border border-slate-200 text-sm">
        {conflict.changes.map((c) => (
          <li key={c.field} className="px-3 py-2 break-words">
            <span className="label">{CLIENT_FIELD_LABELS[c.field]}</span>
            <span className="text-slate-500 line-through">{c.from || 'vazio'}</span>
            {' → '}
            <span className="font-semibold text-slate-900">{c.to || 'vazio'}</span>
          </li>
        ))}
      </ul>

      <div className="mt-5 flex flex-col gap-2">
        <button type="button" autoFocus className="btn-primary" onClick={() => onDecide('update')}>
          Atualizar cadastro
        </button>
        <button type="button" className="btn-secondary" onClick={() => onDecide('keep')}>
          Manter cadastro como está
        </button>
        {conflict.canBeNew && (
          <button type="button" className="btn-secondary" onClick={() => onDecide('new')}>
            É outra pessoa (novo cadastro)
          </button>
        )}
        <button type="button" className="btn text-slate-500 hover:bg-slate-100" onClick={onCancel}>
          Voltar sem salvar
        </button>
      </div>
    </dialog>
  );
}
