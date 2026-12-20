'use client';

import { sendPasswordResetEmail, signInWithEmailAndPassword } from 'firebase/auth';
import { useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';
import { Logo } from '@/components/Logo';
import { useAuth } from '@/lib/auth-context';
import { auth } from '@/lib/firebase';

export default function LoginPage() {
  const router = useRouter();
  const { user, loading } = useAuth();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [info, setInfo] = useState('');

  useEffect(() => {
    if (!loading && user) router.replace('/os');
  }, [loading, user, router]);

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError('');
    setInfo('');
    setBusy(true);
    try {
      await signInWithEmailAndPassword(auth, email.trim(), password);
      router.replace('/os');
    } catch (err) {
      const code = (err as { code?: string }).code;
      setError(
        code === 'auth/too-many-requests'
          ? 'Muitas tentativas. Aguarde alguns minutos ou redefina a senha.'
          : code === 'auth/user-disabled'
            ? 'Este usuário está desativado.'
            : 'E-mail ou senha incorretos.',
      );
    } finally {
      setBusy(false);
    }
  }

  async function onForgot() {
    setError('');
    setInfo('');
    if (!email.trim()) {
      setError('Digite seu e-mail acima para receber o link de redefinição.');
      return;
    }
    try {
      await sendPasswordResetEmail(auth, email.trim());
    } catch {
      // resposta genérica de propósito (não revela se o e-mail existe)
    }
    setInfo('Se o e-mail estiver cadastrado, você receberá um link para redefinir a senha.');
  }

  return (
    <main className="flex min-h-dvh items-center justify-center bg-gradient-to-br from-brand-700 to-brand-900 p-4">
      <div className="w-full max-w-sm rounded-2xl bg-white p-6 shadow-xl sm:p-8">
        <div className="mb-6 flex justify-center">
          <Logo size={120} />
        </div>
        <h1 className="mb-1 text-center text-xl font-bold text-slate-900">Entrar</h1>
        <p className="mb-6 text-center text-sm text-slate-500">Acesso restrito a usuários cadastrados.</p>

        <form onSubmit={onSubmit} className="space-y-4">
          <div>
            <label className="label" htmlFor="email">E-mail</label>
            <input id="email" type="email" autoComplete="username" required className="input"
              value={email} onChange={(e) => setEmail(e.target.value)} />
          </div>
          <div>
            <label className="label" htmlFor="password">Senha</label>
            <input id="password" type="password" autoComplete="current-password" required className="input"
              value={password} onChange={(e) => setPassword(e.target.value)} />
          </div>
          {error && <p role="alert" className="rounded-lg bg-red-50 p-3 text-sm text-red-700">{error}</p>}
          {info && <p className="rounded-lg bg-emerald-50 p-3 text-sm text-emerald-700">{info}</p>}
          <button type="submit" disabled={busy} className="btn-primary w-full">
            {busy ? 'Entrando…' : 'Entrar'}
          </button>
          <button type="button" onClick={onForgot} className="w-full text-center text-sm font-medium text-accent-600 hover:underline">
            Esqueci minha senha
          </button>
        </form>
      </div>
    </main>
  );
}

