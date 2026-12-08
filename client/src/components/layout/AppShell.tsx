import { LogOut, Menu, Moon, Sun, X } from 'lucide-react';
import { useState } from 'react';
import { Link, NavLink, Outlet, useLocation, useNavigate } from 'react-router';
import { Avatar, Badge } from '@/components/ui';
import { Logo } from '@/components/Logo';
import { useAuth, useUser } from '@/lib/auth';
import { fileUrl } from '@/lib/api';
import { useRealtime } from '@/lib/realtime';
import { useTheme } from '@/lib/theme';
import { cn, roleLabel } from '@/lib/utils';
import { navFor } from './nav';

function Sidebar({ onNavigate }: { onNavigate?: () => void }) {
  const user = useUser();
  return (
    <nav className="flex flex-1 flex-col gap-1 overflow-y-auto px-3 py-4" aria-label="Main">
      {navFor(user.role).map(({ to, label, icon: Icon }) => (
        <NavLink
          key={to}
          to={to}
          end={to === '/app' || to === '/app/vendor' || to === '/app/admin'}
          onClick={onNavigate}
          className={({ isActive }) =>
            cn(
              'flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition',
              isActive ? 'bg-brand-50 text-brand-700 dark:bg-brand-500/15 dark:text-brand-300' : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-slate-100',
            )
          }
        >
          <Icon className="size-[18px] shrink-0" />
          {label}
        </NavLink>
      ))}
    </nav>
  );
}

export function AppShell() {
  const user = useUser();
  const { logout } = useAuth();
  const { theme, toggle } = useTheme();
  const live = useRealtime();
  const [open, setOpen] = useState(false);
  const navigate = useNavigate();
  const location = useLocation();

  const signOut = async () => {
    await logout();
    navigate('/login');
  };

  const userCard = (
    <div className="border-t border-slate-200 p-3 dark:border-slate-800">
      <Link to="/app/profile" onClick={() => setOpen(false)} className="flex items-center gap-3 rounded-xl p-2 hover:bg-slate-100 dark:hover:bg-slate-800">
        <Avatar name={user.fullName} src={fileUrl(user.avatarUrl)} size="sm" />
        <div className="min-w-0 flex-1">
          <p className="truncate text-sm font-medium">{user.fullName}</p>
          <p className="truncate text-xs text-slate-500">{user.role === 'cafe' ? user.cafeName : user.role === 'admin' ? `${user.department} office` : roleLabel[user.role]}</p>
        </div>
      </Link>
      <div className="mt-2 flex gap-1">
        <button onClick={toggle} className="flex flex-1 items-center justify-center gap-2 rounded-lg py-2 text-xs text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800" aria-label="Toggle dark mode">
          {theme === 'dark' ? <Sun className="size-4" /> : <Moon className="size-4" />} {theme === 'dark' ? 'Light' : 'Dark'}
        </button>
        <button onClick={signOut} className="flex flex-1 items-center justify-center gap-2 rounded-lg py-2 text-xs text-slate-500 hover:bg-rose-50 hover:text-rose-600 dark:hover:bg-rose-500/10">
          <LogOut className="size-4" /> Sign out
        </button>
      </div>
    </div>
  );

  return (
    <div className="flex min-h-dvh">
      <aside className="sticky top-0 hidden h-dvh w-64 shrink-0 flex-col border-r border-slate-200 bg-white lg:flex dark:border-slate-800 dark:bg-slate-900">
        <div className="flex h-16 items-center px-5">
          <Link to="/app">
            <Logo />
          </Link>
        </div>
        <Sidebar />
        {userCard}
      </aside>

      {open && (
        <div className="fixed inset-0 z-40 lg:hidden">
          <div className="absolute inset-0 bg-slate-900/50" onClick={() => setOpen(false)} />
          <aside className="relative flex h-full w-72 animate-slide-up flex-col bg-white dark:bg-slate-900">
            <div className="flex h-16 items-center justify-between px-5">
              <Logo />
              <button onClick={() => setOpen(false)} aria-label="Close menu" className="rounded-lg p-1.5 hover:bg-slate-100 dark:hover:bg-slate-800">
                <X className="size-5" />
              </button>
            </div>
            <Sidebar onNavigate={() => setOpen(false)} />
            {userCard}
          </aside>
        </div>
      )}

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-30 flex h-16 items-center gap-3 border-b border-slate-200 bg-white/80 px-4 backdrop-blur lg:hidden dark:border-slate-800 dark:bg-slate-900/80">
          <button onClick={() => setOpen(true)} aria-label="Open menu" className="rounded-lg p-2 hover:bg-slate-100 dark:hover:bg-slate-800">
            <Menu className="size-5" />
          </button>
          <Logo />
        </header>
        <main key={location.pathname} className="mx-auto w-full max-w-7xl flex-1 animate-fade-in px-4 py-6 sm:px-6 lg:px-8 lg:py-8">
          <Outlet />
        </main>
        <footer className="flex items-center justify-between gap-2 px-6 pb-4 text-xs text-slate-400 lg:px-8">
          <span>OneCampus · demo data is fictional</span>
          <Badge tone={live ? 'green' : 'slate'} dot>
            {live ? 'Live updates on' : 'Connecting…'}
          </Badge>
        </footer>
      </div>
    </div>
  );
}
