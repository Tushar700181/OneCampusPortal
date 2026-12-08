import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { CalendarClock, Trash2 } from 'lucide-react';
import { useState } from 'react';
import { toast } from 'sonner';
import { AvailabilityBadge, availabilityLine, DAYS, TimetableGrid } from '@/components/faculty';
import { Badge, Button, Card, EmptyState, Field, Input, PageHeader, Select, Skeleton, statusTone } from '@/components/ui';
import { api } from '@/lib/api';
import { useAuth, useUser } from '@/lib/auth';
import type { Appointment, Availability, Period, Slot } from '@/lib/types';
import { cn, timeAgo } from '@/lib/utils';

const STATUSES = ['Auto', 'Available', 'Busy', 'In Meeting', 'On Leave'];

export default function MySchedule() {
  const user = useUser();
  const { setUser } = useAuth();
  const qc = useQueryClient();
  const tt = useQuery({ queryKey: ['faculty', user._id], queryFn: () => api.get<{ periods: Period[]; slots: Slot[]; availability: Availability }>(`/faculty/${user._id}/timetable`) });
  const appts = useQuery({ queryKey: ['appointments'], queryFn: () => api.get<{ appointments: Appointment[] }>('/faculty/appointments/mine').then((r) => r.appointments) });
  const blocks = useQuery({ queryKey: ['blocks'], queryFn: () => api.get<{ blocks: { _id: string; day: string; start: string; end: string; reason: string }[] }>('/faculty/me/blocks').then((r) => r.blocks) });

  const setStatus = useMutation({
    mutationFn: (status: string) => api.put<{ availability: Availability }>('/faculty/me/status', { status }),
    onSuccess: (r, status) => {
      setUser({ ...user, manualStatus: status });
      qc.setQueryData(['faculty', user._id], (old: object | undefined) => old && { ...old, availability: r.availability });
      qc.invalidateQueries({ queryKey: ['faculty'] });
      toast.success(status === 'Auto' ? 'Status follows your timetable again' : `Status set to ${status}`);
    },
  });

  const respond = useMutation({
    mutationFn: ({ id, status }: { id: string; status: 'accepted' | 'declined' }) => api.patch(`/faculty/appointments/${id}`, { status }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['appointments'] }),
    onError: (e) => toast.error(e.message),
  });

  const [block, setBlock] = useState({ day: 'Mon', start: '15:00', end: '16:00', reason: '' });
  const addBlock = useMutation({
    mutationFn: () => api.post('/faculty/me/blocks', block),
    onSuccess: () => {
      toast.success('Blocked. Students will see you as unavailable then.');
      qc.invalidateQueries({ queryKey: ['blocks'] });
    },
    onError: (e) => toast.error(e.message),
  });
  const delBlock = useMutation({ mutationFn: (id: string) => api.delete(`/faculty/me/blocks/${id}`), onSuccess: () => qc.invalidateQueries({ queryKey: ['blocks'] }) });

  const current = user.manualStatus ?? 'Auto';
  const pending = appts.data?.filter((a) => a.status === 'pending') ?? [];

  return (
    <>
      <PageHeader title="My schedule" description="What students see on the faculty page comes from here." />
      <div className="grid gap-6 lg:grid-cols-3">
        <Card className="p-5">
          <p className="text-sm text-slate-500">Students currently see</p>
          <div className="mt-2 flex items-center gap-2">{tt.data && <AvailabilityBadge a={tt.data.availability} />}</div>
          <p className="mt-1 text-sm text-slate-500">{tt.data && availabilityLine(tt.data.availability)}</p>
          <p className="mt-5 mb-2 text-sm font-medium">Override</p>
          <div className="flex flex-wrap gap-2">
            {STATUSES.map((s) => (
              <button key={s} onClick={() => setStatus.mutate(s)} className={cn('rounded-full px-3 py-1.5 text-xs font-medium ring-1 transition', current === s ? 'bg-brand-600 text-white ring-brand-600' : 'ring-slate-200 hover:ring-brand-400 dark:ring-slate-700')}>
                {s === 'Auto' ? 'Auto (timetable)' : s}
              </button>
            ))}
          </div>
        </Card>

        <Card className="p-5 lg:col-span-2">
          <div className="mb-3 flex items-center justify-between">
            <h2 className="font-semibold">Appointment requests</h2>
            {pending.length > 0 && <Badge tone="amber">{pending.length} waiting</Badge>}
          </div>
          {appts.isLoading && <Skeleton className="h-24" />}
          {appts.data?.length === 0 && <EmptyState icon={<CalendarClock />} title="No requests yet" />}
          <ul className="divide-y divide-slate-100 dark:divide-slate-800">
            {appts.data?.slice(0, 8).map((a) => (
              <li key={a._id} className="flex flex-wrap items-center gap-3 py-3">
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-medium">
                    {a.studentName} <span className="font-normal text-slate-500">· {a.studentRoll}</span>
                  </p>
                  <p className="text-sm text-slate-500">
                    {a.day} {a.period} · {a.reason}
                  </p>
                  <p className="text-xs text-slate-400">{timeAgo(a.requestedAt)}</p>
                </div>
                {a.status === 'pending' ? (
                  <div className="flex gap-2">
                    <Button size="sm" variant="success" onClick={() => respond.mutate({ id: a._id, status: 'accepted' })}>
                      Accept
                    </Button>
                    <Button size="sm" variant="secondary" onClick={() => respond.mutate({ id: a._id, status: 'declined' })}>
                      Decline
                    </Button>
                  </div>
                ) : (
                  <Badge tone={statusTone[a.status]}>{a.status}</Badge>
                )}
              </li>
            ))}
          </ul>
        </Card>
      </div>

      <Card className="mt-6 p-5">
        <h2 className="mb-4 font-semibold">My week</h2>
        {tt.data ? <TimetableGrid periods={tt.data.periods} slots={tt.data.slots} today={new Date().toLocaleDateString('en-US', { weekday: 'short' })} /> : <Skeleton className="h-64" />}
        <p className="mt-3 text-xs text-slate-500">The Academic office manages the official timetable.</p>
      </Card>

      <Card className="mt-6 p-5">
        <h2 className="font-semibold">Personal blocks</h2>
        <p className="mb-4 text-sm text-slate-500">Recurring times you’re unavailable outside of classes (research, meetings, lunch).</p>
        <div className="grid gap-3 sm:grid-cols-5">
          <Field label="Day">
            <Select value={block.day} onChange={(e) => setBlock({ ...block, day: e.target.value })}>
              {DAYS.map((d) => (
                <option key={d}>{d}</option>
              ))}
            </Select>
          </Field>
          <Field label="From">
            <Input type="time" value={block.start} onChange={(e) => setBlock({ ...block, start: e.target.value })} />
          </Field>
          <Field label="To">
            <Input type="time" value={block.end} onChange={(e) => setBlock({ ...block, end: e.target.value })} />
          </Field>
          <Field label="Reason">
            <Input value={block.reason} onChange={(e) => setBlock({ ...block, reason: e.target.value })} placeholder="Research" />
          </Field>
          <div className="flex items-end">
            <Button className="w-full" loading={addBlock.isPending} onClick={() => addBlock.mutate()}>
              Add block
            </Button>
          </div>
        </div>
        <ul className="mt-4 flex flex-wrap gap-2">
          {blocks.data?.map((b) => (
            <li key={b._id} className="flex items-center gap-2 rounded-full bg-slate-100 py-1 pr-1 pl-3 text-sm dark:bg-slate-800">
              {b.day} {b.start}–{b.end} {b.reason && `· ${b.reason}`}
              <button onClick={() => delBlock.mutate(b._id)} className="rounded-full p-1 text-slate-400 hover:bg-white hover:text-rose-600 dark:hover:bg-slate-900" aria-label="Remove block">
                <Trash2 className="size-3.5" />
              </button>
            </li>
          ))}
        </ul>
      </Card>
    </>
  );
}
