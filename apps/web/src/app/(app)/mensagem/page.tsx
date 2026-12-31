'use client';

import {
  DEFAULT_WHATSAPP_MESSAGE,
  MAX_WHATSAPP_MESSAGE,
  renderWhatsappMessage,
  WHATSAPP_VARIABLES,
  whatsappMessageSchema,
  type WhatsappMessageSetting,
} from '@friocar/shared';
import { Eye, MessageSquareText, RotateCcw, Save } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { api } from '@/lib/api';

/** OS fictícia, só para a prévia. */
const SAMPLE = {
  number: 123, clientName: 'João da Silva', vehicle: 'Golf', plate: 'ABC1D23', color: 'Prata', year: '2020',
  entryDate: '2026-01-10', exitDate: '2026-01-12', total: 450, discountAmount: 50, paymentMethod: 'Pix',
  installments: null, warranty: '06 meses', employee: 'Carlos',
  items: [{ description: 'Carga de Gás' }, { description: 'Mão de Obra' }],
};

export default function MessagePage() {
  const [template, setTemplate] = useState('');
  const [loading, setLoading] = useState(true);
  const [loadFailed, setLoadFailed] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const textarea = useRef<HTMLTextAreaElement>(null);

  useEffect(() => {
    api<WhatsappMessageSetting>('/settings/whatsapp-message')
      .then((s) => setTemplate(s.template))
      .catch((e: Error) => { setError(e.message); setLoadFailed(true); })
      .finally(() => setLoading(false));
  }, []);

  function change(value: string) {
    setTemplate(value);
    setError('');
    setNotice('');
  }

  /** Insere a variável onde está o cursor (no fim do texto, se ele não foi movido). */
  function insert(name: string) {
    const el = textarea.current;
    if (!el) return;
    el.setRangeText(`{{${name}}}`, el.selectionStart, el.selectionEnd, 'end');
    change(el.value);
    el.focus();
  }

  async function onSave(e: React.FormEvent) {
    e.preventDefault();
    setError('');
    setNotice('');
    const parsed = whatsappMessageSchema.safeParse({ template });
    if (!parsed.success) return setError(parsed.error.issues[0].message);
    setBusy(true);
    try {
      await api<WhatsappMessageSetting>('/settings/whatsapp-message', { method: 'PUT', body: JSON.stringify(parsed.data) });
      setNotice('Mensagem salva. Ela já vale para os próximos envios.');
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setBusy(false);
    }
  }

  const disabled = loading || loadFailed;

  return (
    <div className="space-y-4">
      <h1 className="text-xl font-bold text-slate-900">Mensagem do WhatsApp</h1>

      <form onSubmit={onSave} className="card space-y-3">
        <h2 className="section-title"><MessageSquareText size={16} /> Texto enviado junto com a OS</h2>
        <textarea ref={textarea} rows={7} maxLength={MAX_WHATSAPP_MESSAGE} className="input" disabled={disabled}
          aria-label="Mensagem" placeholder={loading ? 'Carregando…' : ''}
          value={template} onChange={(e) => change(e.target.value)} />
        <p className="text-right text-xs text-slate-400">{template.length}/{MAX_WHATSAPP_MESSAGE}</p>

        <p className="text-sm text-slate-600">
          Clique em uma variável para incluí-la no texto. No envio, ela é trocada pelo dado da OS (fica em branco se a
          OS não tiver a informação).
        </p>
        <div className="flex flex-wrap gap-2">
          {WHATSAPP_VARIABLES.map((v) => (
            <button key={v.name} type="button" className="btn-secondary" disabled={disabled}
              title={`{{${v.name}}}`} onClick={() => insert(v.name)}>
              {v.label}
            </button>
          ))}
        </div>

        {error && <p role="alert" className="rounded-lg bg-red-50 p-3 text-sm text-red-700">{error}</p>}
        {notice && <p className="rounded-lg bg-emerald-50 p-3 text-sm text-emerald-700">{notice}</p>}

        <div className="flex flex-col-reverse gap-3 sm:flex-row sm:justify-end">
          <button type="button" className="btn-secondary" disabled={disabled} onClick={() => change(DEFAULT_WHATSAPP_MESSAGE)}>
            <RotateCcw size={16} /> Usar mensagem padrão
          </button>
          <button type="submit" className="btn-primary" disabled={disabled || busy}>
            <Save size={16} /> {busy ? 'Salvando…' : 'Salvar mensagem'}
          </button>
        </div>
      </form>

      <section className="card">
        <h2 className="section-title"><Eye size={16} /> Prévia (com dados de exemplo)</h2>
        <p className="rounded-lg bg-emerald-50 p-3 text-sm whitespace-pre-wrap break-words text-slate-800">
          {renderWhatsappMessage(template, SAMPLE)}
        </p>
      </section>
    </div>
  );
}
