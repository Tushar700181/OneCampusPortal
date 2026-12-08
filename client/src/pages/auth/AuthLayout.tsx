import type { ReactNode } from 'react';
import { Link } from 'react-router';
import { Logo } from '@/components/Logo';

export function AuthLayout({ title, subtitle, children }: { title: string; subtitle: string; children: ReactNode }) {
  return (
    <div className="grid min-h-dvh lg:grid-cols-2">
      <div className="relative hidden overflow-hidden bg-slate-950 lg:block">
        <div className="absolute inset-0 bg-[radial-gradient(50rem_40rem_at_10%_0%,rgba(99,102,241,0.55),transparent),radial-gradient(40rem_30rem_at_100%_100%,rgba(168,85,247,0.4),transparent)]" />
        <div className="relative flex h-full flex-col justify-between p-12">
          <Link to="/">
            <Logo light />
          </Link>
          <div>
            <p className="text-3xl leading-snug font-semibold text-white">“Order lunch, check if my professor is free, and apply to a drive, all before class starts.”</p>
            <p className="mt-4 text-slate-400">The whole campus, one sign-in.</p>
          </div>
        </div>
      </div>
      <div className="flex items-center justify-center px-6 py-12">
        <div className="w-full max-w-md">
          <Link to="/" className="mb-10 inline-block lg:hidden">
            <Logo />
          </Link>
          <h1 className="text-2xl font-semibold tracking-tight">{title}</h1>
          <p className="mt-1 mb-8 text-sm text-slate-500">{subtitle}</p>
          {children}
        </div>
      </div>
    </div>
  );
}
