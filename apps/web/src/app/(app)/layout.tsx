'use client';

import { Contact, FilePlus2, LogOut, Search, Users, Wallet, Wrench } from 'lucide-react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { useEffect } from 'react';
import { Logo } from '@/components/Logo';
import { WhatsappIcon } from '@/components/WhatsappIcon';
import { useAuth } from '@/lib/auth-context';

const NAV = [
  { href: '/os/nova', label: 'Nova OS', icon: FilePlus2 },
  { href: '/os', label: 'Consultar OS', short: 'Consultar', icon: Search },
  { href: '/clientes', label: 'Clientes', icon: Contact },
  { href: '/servicos', label: 'Serviços', icon: Wrench },
  { href: '/financeiro', label: 'Financeiro', icon: Wallet },
  { href: '/mensagem', label: 'Mensagem', icon: WhatsappIcon },
  { href: '/usuarios', label: 'Usuários', icon: Users },
];

function isActive(pathname: string, href: string) {
  if (href === '/os') return pathname === '/os' || (pathname.startsWith('/os/') && pathname !== '/os/nova');
  return pathname === href || pathname.startsWith(href + '/');
}

export default function AppLayout({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const pathname = usePathname();
  const { user, loading, isStaff, mustChangePassword, logout } = useAuth();

  useEffect(() => {
    if (loading) return;
    if (!user) router.replace('/login');
    else if (mustChangePassword) router.replace('/trocar-senha');
  }, [loading, user, mustChangePassword, router]);

  if (loading || !user || mustChangePassword) {
    return (
      <div className="flex min-h-dvh items-center justify-center text-sm text-slate-500">Carregando…</div>
    );
  }

  if (!isStaff) {
    return (
      <div className="flex min-h-dvh flex-col items-center justify-center gap-4 p-6 text-center">
        <Logo />
        <p className="max-w-sm text-sm text-slate-600">
          Esta conta não tem permissão de acesso ao Friocar. Peça a um usuário já cadastrado para criar o seu acesso.
        </p>
        <button className="btn-secondary" onClick={() => logout()}>Sair</button>
      </div>
    );
  }

  return (
    <div className="min-h-dvh md:flex">
      {/* Menu lateral (desktop) */}
      <aside className="hidden w-60 shrink-0 flex-col border-r border-slate-200 bg-white md:flex">
        <div className="p-5"><Logo size={120} /></div>
        <nav className="flex-1 space-y-1 px-3">
          {NAV.map(({ href, label, icon: Icon }) => (
            <Link key={href} href={href}
              className={`flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-semibold transition ${
                isActive(pathname, href) ? 'bg-brand-700 text-white' : 'text-slate-600 hover:bg-brand-50 hover:text-brand-700'
              }`}>
              <Icon size={18} /> {label}
            </Link>
          ))}
        </nav>
        <div className="border-t border-slate-200 p-4">
          <p className="mb-2 truncate text-xs text-slate-500" title={user.email ?? ''}>{user.email}</p>
          <button onClick={() => logout()} className="btn-secondary w-full"><LogOut size={16} /> Sair</button>
        </div>
      </aside>

      <div className="flex min-w-0 flex-1 flex-col">
        {/* Topo (mobile) */}
        <header className="sticky top-0 z-20 flex items-center justify-between border-b border-slate-200 bg-white px-4 py-2 md:hidden">
          <Logo size={40} />
          <button onClick={() => logout()} aria-label="Sair" className="rounded-lg p-2 text-slate-500 hover:bg-slate-100">
            <LogOut size={20} />
          </button>
        </header>

        <main className="mx-auto w-full max-w-5xl flex-1 p-4 pb-24 sm:p-6 md:pb-6">{children}</main>

        {/* Barra inferior (mobile) */}
        <nav className="fixed inset-x-0 bottom-0 z-20 grid grid-cols-7 border-t border-slate-200 bg-white md:hidden">
          {NAV.map(({ href, label, short, icon: Icon }) => (
            <Link key={href} href={href}
              className={`flex flex-col items-center gap-0.5 py-2.5 text-[10px] font-semibold ${
                isActive(pathname, href) ? 'text-brand-700' : 'text-slate-500'
              }`}>
              <Icon size={20} /> {short ?? label}
            </Link>
          ))}
        </nav>
      </div>
    </div>
  );
}

