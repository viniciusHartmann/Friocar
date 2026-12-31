'use client';

import {
  DEFAULT_WHATSAPP_MESSAGE,
  pdfFileName,
  renderWhatsappMessage,
  type ServiceOrder,
  type WhatsappMessageSetting,
} from '@friocar/shared';
import { Download, MessageCircle } from 'lucide-react';
import { createElement, useEffect, useState } from 'react';
import { api } from '@/lib/api';
import { whatsappNumber } from '@/lib/format';
import {
  canWrite,
  choosePdfFolder,
  loadPdfFolder,
  type PdfFolder,
  saveToFolder,
  supportsPdfFolder,
} from '@/lib/pdfFolder';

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

/** Mensagem configurada no menu Mensagem, já com os dados da OS. */
async function buildMessage(order: ServiceOrder): Promise<string> {
  const template = await api<WhatsappMessageSetting>('/settings/whatsapp-message')
    .then((s) => s.template)
    .catch(() => DEFAULT_WHATSAPP_MESSAGE);
  return renderWhatsappMessage(template, order);
}

/** O navegador sabe compartilhar PDF? Testado com um arquivo vazio, ainda no clique. */
function canSharePdf(): boolean {
  const probe = new File([], 'os.pdf', { type: 'application/pdf' });
  return Boolean(navigator.canShare?.({ files: [probe] }));
}

export function PdfActions({ order }: { order: ServiceOrder }) {
  const [busy, setBusy] = useState<'pdf' | 'wa' | null>(null);
  const [error, setError] = useState('');
  const [waLink, setWaLink] = useState('');
  const [unsigned, setUnsigned] = useState(false);
  // Computador: PDF compartilhado com o WhatsApp Desktop, como no celular.
  const [share, setShare] = useState<{ file: File; message: string; retry: boolean } | null>(null);
  const [copied, setCopied] = useState<'phone' | 'message' | null>(null);
  const phone = whatsappNumber(order.phone);
  // Pasta do computador para os PDFs (Chrome/Edge). Sem ela, vai para Downloads.
  const [folderSupported, setFolderSupported] = useState(false);
  const [folder, setFolder] = useState<PdfFolder | null>(null);
  const [saved, setSaved] = useState('');

  useEffect(() => {
    setFolderSupported(supportsPdfFolder());
    void loadPdfFolder().then(setFolder);
  }, []);

  // OS alterada: o PDF guardado ficou desatualizado.
  useEffect(() => {
    setShare(null);
    setWaLink('');
    setSaved('');
  }, [order]);

  /** Salva na pasta escolhida; se não der (sem pasta, sem permissão, pasta apagada), baixa normalmente. */
  async function savePdf(file: File, target: PdfFolder | null) {
    if (target && (await canWrite(target, false))) {
      try {
        const name = await saveToFolder(target, file);
        setSaved(`PDF salvo na pasta “${target.name}”: ${name}`);
        return;
      } catch {
        // cai no download comum
      }
    }
    download(file);
    setSaved(target ? `Não foi possível salvar na pasta “${target.name}”: o PDF foi para Downloads.` : '');
  }

  async function onChooseFolder() {
    const chosen = await choosePdfFolder();
    if (!chosen) return;
    setFolder(chosen);
    setSaved('');
  }

  async function onDownload() {
    setError('');
    setSaved('');
    setBusy('pdf');
    try {
      // Pasta e permissão são pedidas antes de gerar o PDF, enquanto o clique ainda vale.
      let target = folder;
      if (!target && folderSupported) {
        target = await choosePdfFolder();
        if (target) setFolder(target);
      }
      if (target) await canWrite(target, true);
      const { file, signed } = await buildPdf(order);
      setUnsigned(!signed);
      await savePdf(file, target);
    } catch {
      setError('Não foi possível gerar o PDF.');
    } finally {
      setBusy(null);
    }
  }

  async function copy(what: 'phone' | 'message') {
    try {
      await navigator.clipboard.writeText(what === 'phone' ? phone : (share?.message ?? ''));
      setCopied(what);
    } catch {
      setCopied(null); // sem permissão: o envio continua
    }
  }

  /** Salva o PDF e abre o WhatsApp Web (na conversa do cliente, se a OS tiver número). */
  function sendByWeb(file: File, message: string, tab?: Window | null) {
    const webUrl = `https://web.whatsapp.com/send?${phone ? `phone=${phone}&` : ''}text=${encodeURIComponent(message)}`;
    void savePdf(file, folder);
    setWaLink(webUrl);
    if (tab && !tab.closed) tab.location.href = webUrl;
    else window.open(webUrl, '_blank', 'noopener');
  }

  /** Janela de compartilhar do Windows, onde se escolhe o WhatsApp e o contato. */
  async function shareOnDesktop(file: File, message: string) {
    setShare({ file, message, retry: false });
    try {
      await navigator.share({ files: [file], text: message });
    } catch (e) {
      const { name } = e as DOMException;
      if (name === 'AbortError') return; // usuário cancelou
      // O PDF demorou e o navegador exige um novo clique.
      if (name === 'NotAllowedError') return setShare({ file, message, retry: true });
      setShare(null);
      sendByWeb(file, message);
    }
  }

  async function onWhatsApp() {
    setError('');
    setWaLink('');
    setShare(null);
    setCopied(null);
    setSaved('');
    setBusy('wa');
    const isMobile = /Android|iPhone|iPad|iPod/i.test(navigator.userAgent);
    const useShare = !isMobile && canSharePdf();
    // O compartilhamento não deixa escolher o contato: o número, se houver, vai copiado para colar na busca.
    if (useShare && phone) void copy('phone');
    // WhatsApp Web: abre a aba já no clique (antes de gerar o PDF) para o navegador não bloquear o pop-up.
    const tab = isMobile || useShare ? null : window.open('about:blank', '_blank');
    try {
      const [{ file, signed }, message] = await Promise.all([buildPdf(order), buildMessage(order)]);
      setUnsigned(!signed);
      if (useShare) return await shareOnDesktop(file, message);
      // Celular: abre o compartilhamento nativo já com o PDF anexado.
      if (isMobile && navigator.canShare?.({ files: [file] })) {
        try {
          await navigator.share({ files: [file], text: message });
          return;
        } catch (e) {
          if ((e as DOMException).name === 'AbortError') return; // usuário cancelou
        }
      }
      // Navegador sem compartilhamento de arquivos: baixa o PDF para anexar no WhatsApp Web.
      sendByWeb(file, message, tab);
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
      {share && (
        <div className="space-y-1 text-xs text-slate-600">
          {share.retry ? (
            <button className="btn-whatsapp" onClick={() => shareOnDesktop(share.file, share.message)}>
              <MessageCircle size={16} /> Compartilhar PDF
            </button>
          ) : (
            <p>
              Escolha o <strong>WhatsApp</strong>,{' '}
              {phone ? (
                <>cole o número <strong>+{phone}</strong> na busca</>
              ) : (
                'escolha o contato'
              )}
              , revise e envie. Se a mensagem não aparecer, copie e cole na legenda.
            </p>
          )}
          <p className="flex flex-wrap gap-3 font-semibold text-emerald-700">
            {phone && (
              <button type="button" className="underline" onClick={() => copy('phone')}>
                {copied === 'phone' ? 'Número copiado' : 'Copiar número'}
              </button>
            )}
            <button type="button" className="underline" onClick={() => copy('message')}>
              {copied === 'message' ? 'Mensagem copiada' : 'Copiar mensagem'}
            </button>
            <button
              type="button"
              className="underline"
              onClick={() => {
                setShare(null);
                sendByWeb(share.file, share.message);
              }}
            >
              Usar WhatsApp Web
            </button>
          </p>
        </div>
      )}
      {waLink && (
        <p className="text-xs text-slate-600">
          No WhatsApp Web, {phone ? 'confira a conversa' : 'escolha o contato'} e anexe o PDF salvo.{' '}
          <a href={waLink} target="_blank" rel="noopener noreferrer" className="font-semibold text-emerald-700 underline">
            Abrir WhatsApp novamente
          </a>
        </p>
      )}
      {saved && <p className="text-xs text-slate-600">{saved}</p>}
      {folderSupported && (
        <p className="text-xs text-slate-500">
          {folder ? (
            <>PDFs salvos na pasta <strong>{folder.name}</strong>. </>
          ) : (
            <>Crie a pasta <strong>OS - Friocar</strong> na área de trabalho para guardar os PDFs. </>
          )}
          <button type="button" className="font-semibold underline" onClick={onChooseFolder} disabled={busy !== null}>
            {folder ? 'Trocar pasta' : 'Escolher pasta'}
          </button>
        </p>
      )}
      {unsigned &&<p className="text-xs text-amber-700">PDF gerado sem a assinatura: não foi possível carregá-la.</p>}
      {error && <p className="text-xs text-red-600">{error}</p>}
    </div>
  );
}
