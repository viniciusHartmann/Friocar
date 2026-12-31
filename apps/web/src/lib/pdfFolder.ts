/**
 * Pasta do computador onde os PDFs das OS são salvos (ex.: "OS - Friocar" na área de trabalho).
 * O navegador não cria pastas fora de Downloads sozinho: o usuário escolhe uma vez e a escolha
 * fica guardada neste navegador. Só Chrome e Edge no computador têm esse recurso.
 */

type Permission = { mode: 'readwrite' };

export type PdfFolder = FileSystemDirectoryHandle & {
  queryPermission(p: Permission): Promise<PermissionState>;
  requestPermission(p: Permission): Promise<PermissionState>;
};

type PickerWindow = Window & {
  showDirectoryPicker?: (options: Permission & { id: string; startIn: 'desktop' }) => Promise<PdfFolder>;
};

const readwrite: Permission = { mode: 'readwrite' };

export function supportsPdfFolder(): boolean {
  return Boolean((window as PickerWindow).showDirectoryPicker);
}

/** O handle da pasta só pode ser guardado no IndexedDB (não cabe no localStorage). */
async function store<T>(mode: IDBTransactionMode, run: (s: IDBObjectStore) => IDBRequest<T>): Promise<T> {
  const db = await new Promise<IDBDatabase>((resolve, reject) => {
    const open = indexedDB.open('friocar', 1);
    open.onupgradeneeded = () => open.result.createObjectStore('settings');
    open.onsuccess = () => resolve(open.result);
    open.onerror = () => reject(open.error);
  });
  return new Promise<T>((resolve, reject) => {
    const tx = db.transaction('settings', mode);
    const request = run(tx.objectStore('settings'));
    tx.oncomplete = () => resolve(request.result);
    tx.onabort = () => reject(tx.error);
  }).finally(() => db.close());
}

export async function loadPdfFolder(): Promise<PdfFolder | null> {
  if (!supportsPdfFolder()) return null;
  return store<PdfFolder | undefined>('readonly', (s) => s.get('pdfFolder'))
    .then((folder) => folder ?? null)
    .catch(() => null);
}

/** Abre a janela de escolher pasta (precisa vir de um clique). `null` se o usuário cancelar. */
export async function choosePdfFolder(): Promise<PdfFolder | null> {
  try {
    const folder = await (window as PickerWindow).showDirectoryPicker!({ ...readwrite, id: 'os-friocar', startIn: 'desktop' });
    // Falhar ao guardar não impede salvar agora; só pergunta de novo na próxima vez.
    await store('readwrite', (s) => s.put(folder, 'pdfFolder')).catch(() => undefined);
    return folder;
  } catch {
    return null;
  }
}

/** Confirma a permissão de gravar. Com `ask`, pede ao usuário (precisa vir de um clique). */
export async function canWrite(folder: PdfFolder, ask: boolean): Promise<boolean> {
  try {
    if ((await folder.queryPermission(readwrite)) === 'granted') return true;
    return ask && (await folder.requestPermission(readwrite)) === 'granted';
  } catch {
    return false;
  }
}

/** Grava sem sobrescrever: repetindo o nome, vira "nome (2).pdf". Devolve o nome usado. */
export async function saveToFolder(folder: PdfFolder, file: File): Promise<string> {
  const base = file.name.replace(/\.pdf$/i, '');
  let name = file.name;
  for (let n = 2; ; n++) {
    try {
      await folder.getFileHandle(name);
    } catch (e) {
      if ((e as DOMException).name === 'NotFoundError') break;
      throw e;
    }
    name = `${base} (${n}).pdf`;
  }
  const handle = await folder.getFileHandle(name, { create: true });
  const writable = await handle.createWritable();
  await writable.write(file);
  await writable.close();
  return name;
}
