import { useQuery } from '@tanstack/react-query';
import { Award, Building2, IndianRupee, TrendingUp } from 'lucide-react';
import { Bar, BarChart, CartesianGrid, Cell, Line, LineChart, Pie, PieChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { Card, EmptyState, Skeleton, StatCard } from '@/components/ui';
import { api } from '@/lib/api';
import type { PlacementStats } from '@/lib/types';

const COLORS = ['#6366f1', '#8b5cf6', '#06b6d4', '#10b981', '#f59e0b', '#f43f5e'];
const axis = { fontSize: 12, fill: '#94a3b8' };

export default function Stats() {
  const q = useQuery({ queryKey: ['placement-stats'], queryFn: () => api.get<{ stats: PlacementStats | null }>('/placements/stats').then((r) => r.stats) });
  if (q.isLoading) return <Skeleton className="h-96" />;
  const s = q.data;
  if (!s) return <EmptyState title="No statistics yet" description="The placement office can import past offers as CSV." />;
  return (
    <div className="space-y-6">
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <StatCard label={`Offers in ${s.latestYear}`} value={s.offersThisYear} icon={<Award className="size-5" />} />
        <StatCard label="Highest package" value={`₹${s.highestPackage} LPA`} icon={<TrendingUp className="size-5" />} tone="green" />
        <StatCard label="Average package" value={`₹${s.averagePackage} LPA`} icon={<IndianRupee className="size-5" />} tone="blue" />
        <StatCard label="Companies" value={s.companiesVisited} icon={<Building2 className="size-5" />} tone="violet" />
      </div>
      <div className="grid gap-6 lg:grid-cols-2">
        <Card className="p-5">
          <h3 className="mb-4 font-semibold">Offers per year</h3>
          <ResponsiveContainer width="100%" height={240}>
            <BarChart data={s.yearly}>
              <CartesianGrid vertical={false} stroke="#e2e8f0" strokeDasharray="3 3" />
              <XAxis dataKey="year" tick={axis} axisLine={false} tickLine={false} />
              <YAxis tick={axis} axisLine={false} tickLine={false} width={30} />
              <Tooltip cursor={{ fill: 'rgba(99,102,241,0.08)' }} contentStyle={{ borderRadius: 12, border: '1px solid #e2e8f0' }} />
              <Bar dataKey="offers" fill="#6366f1" radius={[8, 8, 0, 0]} isAnimationActive={false} />
            </BarChart>
          </ResponsiveContainer>
        </Card>
        <Card className="p-5">
          <h3 className="mb-4 font-semibold">Average package trend (LPA)</h3>
          <ResponsiveContainer width="100%" height={240}>
            <LineChart data={s.yearly}>
              <CartesianGrid vertical={false} stroke="#e2e8f0" strokeDasharray="3 3" />
              <XAxis dataKey="year" tick={axis} axisLine={false} tickLine={false} />
              <YAxis tick={axis} axisLine={false} tickLine={false} width={30} />
              <Tooltip contentStyle={{ borderRadius: 12, border: '1px solid #e2e8f0' }} />
              <Line type="monotone" dataKey="average" stroke="#10b981" strokeWidth={3} dot={{ r: 5 }} isAnimationActive={false} />
            </LineChart>
          </ResponsiveContainer>
        </Card>
        <Card className="p-5">
          <h3 className="mb-4 font-semibold">{s.latestYear} offers by branch</h3>
          <div className="flex flex-col items-center gap-4 sm:flex-row">
            <ResponsiveContainer width="100%" height={220}>
              <PieChart>
                <Pie data={s.branches} dataKey="count" nameKey="branch" innerRadius={55} outerRadius={90} paddingAngle={3} isAnimationActive={false}>
                  {s.branches.map((_, i) => (
                    <Cell key={i} fill={COLORS[i % COLORS.length]} />
                  ))}
                </Pie>
                <Tooltip contentStyle={{ borderRadius: 12, border: '1px solid #e2e8f0' }} />
              </PieChart>
            </ResponsiveContainer>
            <ul className="w-full space-y-2 text-sm sm:w-48">
              {s.branches.map((b, i) => (
                <li key={b.branch} className="flex items-center gap-2">
                  <span className="size-3 rounded-sm" style={{ background: COLORS[i % COLORS.length] }} /> {b.branch}
                  <span className="ml-auto font-medium">{b.count}</span>
                </li>
              ))}
            </ul>
          </div>
        </Card>
        <Card className="p-5">
          <h3 className="mb-4 font-semibold">{s.latestYear} package bands</h3>
          <ResponsiveContainer width="100%" height={220}>
            <BarChart data={s.packageBands} layout="vertical">
              <XAxis type="number" hide />
              <YAxis type="category" dataKey="label" tick={axis} axisLine={false} tickLine={false} width={80} />
              <Tooltip cursor={{ fill: 'rgba(99,102,241,0.08)' }} contentStyle={{ borderRadius: 12, border: '1px solid #e2e8f0' }} />
              <Bar dataKey="count" fill="#8b5cf6" radius={[0, 8, 8, 0]} isAnimationActive={false} />
            </BarChart>
          </ResponsiveContainer>
        </Card>
      </div>
      <Card className="p-5">
        <h3 className="mb-4 font-semibold">Top recruiters (all years)</h3>
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {s.topCompanies.map((c) => (
            <div key={c.company} className="flex items-center gap-3 rounded-xl bg-slate-50 p-3 dark:bg-slate-800/50">
              <div className="flex size-10 items-center justify-center rounded-lg bg-white font-semibold shadow-sm dark:bg-slate-900">{c.company[0]}</div>
              <div>
                <p className="text-sm font-medium">{c.company}</p>
                <p className="text-xs text-slate-500">
                  {c.offers} offers · up to ₹{c.best} LPA
                </p>
              </div>
            </div>
          ))}
        </div>
      </Card>
    </div>
  );
}
