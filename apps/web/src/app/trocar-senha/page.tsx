'use client';

import { updatePassword } from 'firebase/auth';
import { useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';
import { Logo } from '@/components/Logo';
import { api } from '@/lib/api';
import { useAuth } from '@/lib/auth-context';

export default function ChangePasswordPage() {
  const router = useRouter();
  const { user, loading, mustChangePassword, refreshClaims, logout } = useAuth();
  const [pw, setPw] = useState('');
  const [pw2, setPw2] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (loading) return;
    if (!user) router.replace('/login');
    else if (!mustChangePassword) router.replace('/os');
  }, [loading, user, mustChangePassword, router]);

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError('');
    if (pw.length < 8) return setError('A nova senha deve ter ao menos 8 caracteres.');
    if (pw !== pw2) return setError('As senhas não conferem.');
    if (!user) return;
    setBusy(true);
    try {
      await updatePassword(user, pw);
      await api<void>('/users/me/password-changed', { method: 'POST' });
      await refreshClaims();
      router.replace('/os');
    } catch (err) {
      const code = (err as { code?: string }).code;
      setError(
        code === 'auth/requires-recent-login'
          ? 'Por segurança, saia e entre novamente com a senha temporária, e então troque a senha.'
          : code === 'auth/weak-password'
            ? 'Senha fraca. Use ao menos 8 caracteres.'
            : (err as Error).message || 'Não foi possível trocar a senha.',
      );
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="flex min-h-dvh items-center justify-center bg-gradient-to-br from-brand-700 to-brand-900 p-4">
      <div className="w-full max-w-sm rounded-2xl bg-white p-6 shadow-xl sm:p-8">
        <div className="mb-6 flex justify-center"><Logo size={120} /></div>
        <h1 className="mb-1 text-center text-xl font-bold text-slate-900">Defina sua senha</h1>
        <p className="mb-6 text-center text-sm text-slate-500">
          Você entrou com uma senha temporária. Crie uma senha pessoal para continuar.
        </p>
        <form onSubmit={onSubmit} className="space-y-4">
          <div>
            <label className="label" htmlFor="pw">Nova senha</label>
            <input id="pw" type="password" autoComplete="new-password" required minLength={8} className="input"
              value={pw} onChange={(e) => setPw(e.target.value)} />
          </div>
          <div>
            <label className="label" htmlFor="pw2">Confirmar nova senha</label>
            <input id="pw2" type="password" autoComplete="new-password" required minLength={8} className="input"
              value={pw2} onChange={(e) => setPw2(e.target.value)} />
          </div>
          {error && <p role="alert" className="rounded-lg bg-red-50 p-3 text-sm text-red-700">{error}</p>}
          <button type="submit" disabled={busy} className="btn-primary w-full">
            {busy ? 'Salvando…' : 'Salvar nova senha'}
          </button>
          <button type="button" onClick={() => logout()} className="w-full text-center text-sm text-slate-500 hover:underline">
            Sair
          </button>
        </form>
      </div>
    </main>
  );
}

