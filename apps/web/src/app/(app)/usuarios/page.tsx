'use client';

import { createUserSchema, type CreatedUserResponse, type StaffUser } from '@friocar/shared';
import { Check, Copy, KeyRound, Trash2, UserPlus } from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import { api } from '@/lib/api';
import { useAuth } from '@/lib/auth-context';
import { dateBR } from '@/lib/format';

export default function UsersPage() {
  const { user } = useAuth();
  const [users, setUsers] = useState<StaffUser[]>([]);
  const [loading, setLoading] = useState(true);
  const [email, setEmail] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [created, setCreated] = useState<CreatedUserResponse | null>(null);
  const [copied, setCopied] = useState(false);

  const load = useCallback(() => {
    api<StaffUser[]>('/users').then(setUsers).catch((e: Error) => setError(e.message)).finally(() => setLoading(false));
  }, []);
  useEffect(load, [load]);

  async function onCreate(e: React.FormEvent) {
    e.preventDefault();
    setError('');
    setCreated(null);
    const parsed = createUserSchema.safeParse({ email });
    if (!parsed.success) return setError(parsed.error.issues[0].message);
    setBusy(true);
    try {
      setCreated(await api<CreatedUserResponse>('/users', { method: 'POST', body: JSON.stringify(parsed.data) }));
      setEmail('');
      load();
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setBusy(false);
    }
  }

  async function onRemove(u: StaffUser) {
    if (!confirm(`Remover o acesso de ${u.email}? Esta ação não pode ser desfeita.`)) return;
    setError('');
    try {
      await api<void>(`/users/${u.uid}`, { method: 'DELETE' });
      load();
    } catch (err) {
      setError((err as Error).message);
    }
  }

  const shareText = created
    ? `Acesso ao Friocar\nSite: ${window.location.origin}\nE-mail: ${created.email}\nSenha temporária: ${created.tempPassword}\n(Você vai definir uma nova senha no primeiro acesso.)`
    : '';

  async function copy() {
    await navigator.clipboard.writeText(shareText);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  }

  return (
    <div className="space-y-4">
      <h1 className="text-xl font-bold text-slate-900">Usuários</h1>

      <form onSubmit={onCreate} className="card space-y-3">
        <h2 className="section-title"><UserPlus size={16} /> Cadastrar novo usuário</h2>
        <p className="text-sm text-slate-600">
          Informe o e-mail da pessoa. Será gerada uma senha temporária para você repassar; ela será trocada no primeiro acesso.
        </p>
        <div className="flex flex-col gap-3 sm:flex-row">
          <input type="email" required placeholder="email@exemplo.com" className="input"
            value={email} onChange={(e) => setEmail(e.target.value)} />
          <button type="submit" disabled={busy} className="btn-primary shrink-0">
            <KeyRound size={16} /> {busy ? 'Criando…' : 'Criar acesso'}
          </button>
        </div>
      </form>

      {error && <p role="alert" className="rounded-lg bg-red-50 p-3 text-sm text-red-700">{error}</p>}

      {created && (
        <div className="card border-emerald-300 bg-emerald-50">
          <h2 className="mb-2 font-bold text-emerald-900">Acesso criado para {created.email}</h2>
          <p className="mb-3 text-sm text-emerald-900">
            Copie e envie agora. <strong>Esta senha não será exibida novamente.</strong>
          </p>
          <pre className="mb-3 overflow-x-auto rounded-lg bg-white p-3 text-xs whitespace-pre-wrap text-slate-800">{shareText}</pre>
          <button className="btn-primary" onClick={copy}>
            {copied ? <Check size={16} /> : <Copy size={16} />} {copied ? 'Copiado!' : 'Copiar mensagem'}
          </button>
        </div>
      )}

      <div className="card overflow-hidden p-0 sm:p-0">
        {loading ? (
          <p className="p-6 text-center text-sm text-slate-500">Carregando…</p>
        ) : (
          <ul className="divide-y divide-slate-100">
            {users.map((u) => (
              <li key={u.uid} className="flex items-center justify-between gap-3 p-4">
                <div className="min-w-0">
                  <div className="truncate font-semibold text-slate-900">
                    {u.email} {u.uid === user?.uid && <span className="text-xs font-medium text-slate-400">(você)</span>}
                  </div>
                  <div className="text-xs text-slate-500">
                    {u.mustChangePassword ? 'Aguardando 1º acesso (senha temporária)' : u.lastSignInAt ? `Último acesso: ${dateBR(new Date(u.lastSignInAt).toISOString())}` : 'Sem acessos'}
                  </div>
                </div>
                {u.uid !== user?.uid && (
                  <button className="btn-danger px-3" onClick={() => onRemove(u)} aria-label={`Remover ${u.email}`}>
                    <Trash2 size={16} />
                  </button>
                )}
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}
