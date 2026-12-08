import { ArrowRight, CalendarClock, ChefHat, GraduationCap, Code2, MessageSquareWarning, Plane, Radio, ShieldCheck, Map } from 'lucide-react';
import { Link } from 'react-router';
import { Logo } from '@/components/Logo';
import { Button } from '@/components/ui';
import { useAuth } from '@/lib/auth';

const FEATURES = [
  { icon: ChefHat, title: 'Campus food ordering', text: 'Browse cafe menus, order in a tap, and watch the status change live as the kitchen accepts, prepares and hands it over.' },
  { icon: CalendarClock, title: 'Faculty availability', text: 'See who is free right now, worked out from the timetable, personal blocks and manual status. Book an appointment in a free period.' },
  { icon: MessageSquareWarning, title: 'Complaints that get routed', text: 'Raise a ticket and it lands in the right office’s queue (Hostel, Mess or Academic) with a tracking ID and replies.' },
  { icon: Plane, title: 'Hostel leave approvals', text: 'Apply for leave, get approved by the warden, and mark your return. Overlapping requests are caught automatically.' },
  { icon: GraduationCap, title: 'Placement hub', text: 'Open drives with countdowns, one-click applications with a PDF resume, alumni, and live statistics with charts.' },
  { icon: Map, title: 'Interactive campus map', text: 'Every building, floor and room, with directions, so freshers never get lost again.' },
];

const STACK = ['React 19', 'TypeScript', 'Vite', 'Tailwind CSS', 'TanStack Query', 'React Router', 'Node.js', 'Express 5', 'MongoDB', 'Socket.IO', 'Zod', 'JWT', 'Vitest', 'Docker', 'GitHub Actions'];

export default function Landing() {
  const { user } = useAuth();
  return (
    <div className="min-h-dvh bg-white dark:bg-slate-950">
      <div className="relative overflow-hidden bg-slate-950">
        <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(60rem_40rem_at_20%_-10%,rgba(99,102,241,0.45),transparent),radial-gradient(40rem_30rem_at_90%_10%,rgba(168,85,247,0.35),transparent)]" />
        <header className="relative mx-auto flex max-w-6xl items-center justify-between px-6 py-5">
          <Logo light />
          <div className="flex items-center gap-2">
            <a href="https://github.com/Tushar700181/final_fsd" target="_blank" rel="noreferrer" className="hidden items-center gap-2 rounded-xl px-3 py-2 text-sm text-slate-300 hover:text-white sm:flex">
              <Code2 className="size-4" /> Source
            </a>
            <Link to={user ? '/app' : '/login'}>
              <Button variant="secondary" className="border-white/20 bg-white/10 text-white hover:bg-white/20 dark:bg-white/10">
                {user ? 'Open app' : 'Sign in'}
              </Button>
            </Link>
          </div>
        </header>

        <section className="relative mx-auto max-w-6xl px-6 pt-16 pb-28 text-center sm:pt-24">
          <span className="inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/5 px-3 py-1 text-xs text-slate-300">
            <Radio className="size-3.5 text-emerald-400" /> Real-time · role-based · full-stack
          </span>
          <h1 className="mx-auto mt-6 max-w-3xl text-4xl font-semibold tracking-tight text-white sm:text-6xl">
            Everything on campus, <span className="bg-gradient-to-r from-brand-300 to-fuchsia-300 bg-clip-text text-transparent">in one place.</span>
          </h1>
          <p className="mx-auto mt-6 max-w-2xl text-lg text-slate-300">
            OneCampus brings food ordering, complaints, hostel leaves, faculty availability and placements together for students, faculty, admins and vendors.
          </p>
          <div className="mt-10 flex flex-col items-center justify-center gap-3 sm:flex-row">
            <Link to="/login">
              <Button size="lg" className="bg-white text-slate-900 hover:bg-slate-100">
                Try the live demo <ArrowRight className="size-4" />
              </Button>
            </Link>
            <span className="text-sm text-slate-400">One-click sign-in as any role. No sign-up needed.</span>
          </div>
        </section>
      </div>

      <section className="relative z-10 mx-auto -mt-14 max-w-6xl px-6">
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {FEATURES.map(({ icon: Icon, title, text }) => (
            <div key={title} className="card p-6 transition hover:-translate-y-0.5 hover:shadow-md">
              <div className="flex size-11 items-center justify-center rounded-xl bg-brand-50 text-brand-600 dark:bg-brand-500/10">
                <Icon className="size-5" />
              </div>
              <h3 className="mt-4 font-semibold">{title}</h3>
              <p className="mt-2 text-sm leading-relaxed text-slate-500 dark:text-slate-400">{text}</p>
            </div>
          ))}
        </div>
      </section>

      <section className="mx-auto max-w-6xl px-6 py-20">
        <div className="grid items-center gap-10 lg:grid-cols-2">
          <div>
            <h2 className="text-3xl font-semibold tracking-tight">Built like a production app</h2>
            <ul className="mt-6 space-y-4 text-slate-600 dark:text-slate-300">
              {[
                'Signed JWT sessions in httpOnly cookies, with role and department based access on every route.',
                'Every request body validated with Zod. Prices and totals are always computed on the server.',
                'Socket.IO pushes order, complaint, leave and appointment updates to the right people instantly.',
                'Uploads (avatars, resumes) stored in MongoDB GridFS, so they survive redeploys.',
                'Integration tests against a real MongoDB run in GitHub Actions on every push.',
              ].map((t) => (
                <li key={t} className="flex gap-3">
                  <ShieldCheck className="mt-0.5 size-5 shrink-0 text-emerald-500" /> {t}
                </li>
              ))}
            </ul>
          </div>
          <div className="card p-6">
            <p className="text-sm font-medium text-slate-500">Tech stack</p>
            <div className="mt-4 flex flex-wrap gap-2">
              {STACK.map((s) => (
                <span key={s} className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-1.5 text-sm dark:border-slate-700 dark:bg-slate-800">
                  {s}
                </span>
              ))}
            </div>
          </div>
        </div>
      </section>

      <footer className="border-t border-slate-200 py-8 text-center text-sm text-slate-500 dark:border-slate-800">
        OneCampus · All people and data in the demo are fictional.
      </footer>
    </div>
  );
}
