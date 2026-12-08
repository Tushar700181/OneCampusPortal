import { useQuery } from '@tanstack/react-query';
import { ArrowRight, CalendarClock, ChefHat, Coffee, GraduationCap, MessageSquareWarning, Plane, ReceiptText, Users } from 'lucide-react';
import type { ReactNode } from 'react';
import { Link } from 'react-router';
import { Badge, Card, StatCard } from '@/components/ui';
import { api } from '@/lib/api';
import { useUser } from '@/lib/auth';
import type { Clock, Drive } from '@/lib/types';
import { daysUntil, roleLabel } from '@/lib/utils';

interface Dashboard {
  clock: Clock;
  activeOrders: number;
  openComplaints: number;
  pendingLeaves: number;
  upcomingDrives: Drive[];
  myApplications: number;
  appointments: number;
}

function greeting(hhmm?: string) {
  const h = Number(hhmm?.slice(0, 2) ?? new Date().getHours());
  return h < 12 ? 'Good morning' : h < 17 ? 'Good afternoon' : 'Good evening';
}

function QuickLink({ to, icon, title, text }: { to: string; icon: ReactNode; title: string; text: string }) {
  return (
    <Link to={to} className="group card flex items-center gap-4 p-5 transition hover:-translate-y-0.5 hover:shadow-md">
      <div className="flex size-11 shrink-0 items-center justify-center rounded-xl bg-brand-50 text-brand-600 dark:bg-brand-500/10">{icon}</div>
      <div className="min-w-0 flex-1">
        <p className="font-medium">{title}</p>
        <p className="truncate text-sm text-slate-500">{text}</p>
      </div>
      <ArrowRight className="size-4 text-slate-300 transition group-hover:translate-x-0.5 group-hover:text-brand-500" />
    </Link>
  );
}

export default function Home() {
  const user = useUser();
  const q = useQuery({ queryKey: ['dashboard'], queryFn: () => api.get<Dashboard>('/dashboard') });
  const d = q.data;
  const first = user.fullName.replace(/^Dr\.\s*/, '').split(' ')[0];

  return (
    <>
      <div className="relative mb-8 overflow-hidden rounded-3xl bg-gradient-to-br from-brand-600 via-brand-700 to-violet-700 p-6 text-white sm:p-8">
        <div className="pointer-events-none absolute -top-20 -right-20 size-72 rounded-full bg-white/10 blur-2xl" />
        <p className="text-sm text-brand-100">
          {d ? `${d.clock.day}, ${d.clock.hhmm} on campus` : ' '} · {roleLabel[user.role]}
        </p>
        <h1 className="mt-2 text-3xl font-semibold tracking-tight">
          {greeting(d?.clock.hhmm)}, {first}
        </h1>
        <p className="mt-2 max-w-xl text-brand-100">
          {user.role === 'student' && 'Hungry, stuck on an assignment, or chasing a placement? Start here.'}
          {user.role === 'faculty' && 'Students can see when you are free. Keep your status and slots up to date.'}
          {user.role === 'admin' && `You are signed in to the ${user.department} office.`}
          {user.role === 'tpo' && 'Post drives, review applicants and keep the placement stats current.'}
          {user.role === 'cafe' && `${user.cafeName} is open for orders.`}
        </p>
      </div>

      {user.role === 'student' && (
        <div className="mb-8 grid grid-cols-2 gap-4 lg:grid-cols-4">
          <StatCard label="Active orders" value={d?.activeOrders ?? '–'} icon={<ReceiptText className="size-5" />} />
          <StatCard label="Open complaints" value={d?.openComplaints ?? '–'} icon={<MessageSquareWarning className="size-5" />} tone="amber" />
          <StatCard label="Leaves pending" value={d?.pendingLeaves ?? '–'} icon={<Plane className="size-5" />} tone="blue" />
          <StatCard label="Applications" value={d?.myApplications ?? '–'} icon={<GraduationCap className="size-5" />} tone="green" />
        </div>
      )}

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        <div className="space-y-3 lg:col-span-2">
          <h2 className="text-sm font-semibold tracking-wide text-slate-500 uppercase">Jump back in</h2>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            {user.role === 'cafe' ? (
              <>
                <QuickLink to="/app/vendor" icon={<ChefHat className="size-5" />} title="Live orders" text="Accept and prepare incoming orders" />
                <QuickLink to="/app/vendor/menu" icon={<Coffee className="size-5" />} title="Manage menu" text="Prices, availability, new dishes" />
              </>
            ) : (
              <>
                <QuickLink to="/app/cafe" icon={<Coffee className="size-5" />} title="Order food" text="Main Canteen, Night Cafe and more" />
                <QuickLink to="/app/faculty" icon={<Users className="size-5" />} title="Who’s free now?" text="Live faculty availability" />
                {user.role === 'faculty' && <QuickLink to="/app/my-schedule" icon={<CalendarClock className="size-5" />} title="My schedule" text={`${d?.appointments ?? 0} appointment request(s) waiting`} />}
                {user.role !== 'tpo' && <QuickLink to="/app/complaints" icon={<MessageSquareWarning className="size-5" />} title="Complaints" text={user.role === 'admin' ? 'Your office’s queue' : 'Raise or track a ticket'} />}
                {(user.role === 'student' || user.role === 'admin') && <QuickLink to="/app/leaves" icon={<Plane className="size-5" />} title="Hostel leave" text={user.role === 'admin' ? 'Approve requests' : 'Apply and track'} />}
                <QuickLink to="/app/placements" icon={<GraduationCap className="size-5" />} title="Placements" text="Drives, alumni and statistics" />
              </>
            )}
          </div>
        </div>

        <div className="space-y-3">
          <h2 className="text-sm font-semibold tracking-wide text-slate-500 uppercase">Closing soon</h2>
          <Card className="divide-y divide-slate-100 dark:divide-slate-800">
            {d?.upcomingDrives.length === 0 && <p className="p-5 text-sm text-slate-500">No open drives right now.</p>}
            {d?.upcomingDrives.map((dr) => {
              const left = daysUntil(dr.deadline);
              return (
                <Link key={dr._id} to="/app/placements" className="flex items-center gap-3 p-4 hover:bg-slate-50 dark:hover:bg-slate-800/50">
                  <div className="flex size-10 items-center justify-center rounded-xl bg-slate-900 text-sm font-semibold text-white dark:bg-slate-700">{dr.company[0]}</div>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-medium">{dr.company}</p>
                    <p className="truncate text-xs text-slate-500">
                      {dr.role} · {dr.package}
                    </p>
                  </div>
                  <Badge tone={left <= 3 ? 'red' : 'slate'}>{left <= 0 ? 'Today' : `${left}d left`}</Badge>
                </Link>
              );
            })}
          </Card>
        </div>
      </div>
    </>
  );
}
