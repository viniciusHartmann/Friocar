'use client';

import { pdfFileName, type ServiceOrder } from '@friocar/shared';
import { Download, MessageCircle } from 'lucide-react';
import { createElement, useState } from 'react';
import { api } from '@/lib/api';
import { brl } from '@/lib/format';

/** Gera o PDF na hora (no navegador) a partir dos dados salvos — nada é armazenado. */
async function buildPdf(order: ServiceOrder): Promise<{ file: File; signed: boolean }> {
  const [{ pdf }, { OrderPdf }] = await Promise.all([import('@react-pdf/renderer'), import('./OrderPdf')]);
  const logoUrl = `${window.location.origin}/logo.png`;
  // A assinatura só vem pela API, para usuário logado. Sem ela o PDF sai com a linha em branco.
  const signatureUrl = await api<{ dataUrl: string }>('/signature').then((r) => r.dataUrl).catch(() => null);
  const blob = await pdf(createElement(OrderPdf, { order, logoUrl, signatureUrl }) as never).toBlob();
  const file = new File([blob], pdfFileName(order), { type: 'application/pdf' });
  return { file, signed: Boolean(signatureUrl) };
}

function download(file: File) {
  const url = URL.createObjectURL(file);
  const a = document.createElement('a');
  a.href = url;
  a.download = file.name;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 10_000);
}

export function PdfActions({ order }: { order: ServiceOrder }) {
  const [busy, setBusy] = useState<'pdf' | 'wa' | null>(null);
  const [error, setError] = useState('');
  const [waLink, setWaLink] = useState('');
  const [unsigned, setUnsigned] = useState(false);

  const message =
    `Olá, ${order.clientName}! Segue a Ordem de Serviço nº ${order.number} ` +
    `do veículo ${order.vehicle} (${order.plate}). Total: ${brl(order.total)}. Friocar`;

  async function onDownload() {
    setError('');
    setBusy('pdf');
    try {
      const { file, signed } = await buildPdf(order);
      setUnsigned(!signed);
      download(file);
    } catch {
      setError('Não foi possível gerar o PDF.');
    } finally {
      setBusy(null);
    }
  }

  async function onWhatsApp() {
    setError('');
    setWaLink('');
    setBusy('wa');
    const isMobile = /Android|iPhone|iPad|iPod/i.test(navigator.userAgent);
    // Desktop: abre a aba já no clique (antes de gerar o PDF) para o navegador não bloquear o pop-up.
    const tab = isMobile ? null : window.open('about:blank', '_blank');
    try {
      const { file, signed } = await buildPdf(order);
      setUnsigned(!signed);
      // Celular: abre o compartilhamento nativo já com o PDF anexado.
      // (No desktop o Chrome/Edge abriria o compartilhamento do Windows, não o WhatsApp Web.)
      if (isMobile && navigator.canShare?.({ files: [file] })) {
        try {
          await navigator.share({ files: [file], text: message });
          return;
        } catch (e) {
          if ((e as DOMException).name === 'AbortError') return; // usuário cancelou
        }
      }
      // Desktop: baixa o PDF e abre o WhatsApp Web sem destinatário fixo,
      // para você escolher o contato e anexar o arquivo baixado.
      download(file);
      const url = `https://web.whatsapp.com/send?text=${encodeURIComponent(message)}`;
      setWaLink(url);
      if (tab && !tab.closed) tab.location.href = url;
      else window.open(url, '_blank', 'noopener');
    } catch {
      tab?.close();
      setError('Não foi possível gerar o PDF.');
    } finally {
      setBusy(null);
    }
  }

  return (
    <div className="space-y-2">
      <div className="flex flex-wrap gap-2">
        <button className="btn-accent" onClick={onDownload} disabled={busy !== null}>
          <Download size={16} /> {busy === 'pdf' ? 'Gerando…' : 'Baixar PDF'}
        </button>
        <button className="btn-whatsapp" onClick={onWhatsApp} disabled={busy !== null}>
          <MessageCircle size={16} /> {busy === 'wa' ? 'Gerando…' : 'Enviar por WhatsApp'}
        </button>
      </div>
      {waLink && (
        <p className="text-xs text-slate-600">
          PDF baixado. No WhatsApp Web, escolha o contato e anexe o arquivo baixado.{' '}
          <a href={waLink} target="_blank" rel="noopener noreferrer" className="font-semibold text-emerald-700 underline">
            Abrir WhatsApp novamente
          </a>
        </p>
      )}
      {unsigned && <p className="text-xs text-amber-700">PDF gerado sem a assinatura: não foi possível carregá-la.</p>}
      {error && <p className="text-xs text-red-600">{error}</p>}
    </div>
  );
}
