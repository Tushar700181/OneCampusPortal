import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { CalendarDays, MapPin, Phone, Plane, Plus } from 'lucide-react';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { toast } from 'sonner';
import { Badge, Button, Card, EmptyState, ErrorState, Field, Input, Modal, PageHeader, Select, Skeleton, StatCard, Tabs, Textarea, statusTone } from '@/components/ui';
import { api } from '@/lib/api';
import { useUser } from '@/lib/auth';
import type { Leave, LeaveStatus } from '@/lib/types';
import { formatDate } from '@/lib/utils';

const days = (l: Leave) => Math.round((+new Date(l.toDate) - +new Date(l.fromDate)) / 86400000) + 1;

function ApplyLeave({ open, onClose }: { open: boolean; onClose: () => void }) {
  const qc = useQueryClient();
  const today = new Date().toISOString().slice(0, 10);
  const { register, handleSubmit, reset } = useForm({ defaultValues: { leaveType: 'Home', fromDate: today, toDate: today, reason: '', destination: '', parentContact: '' } });
  const m = useMutation({
    mutationFn: (v: object) => api.post('/leaves', v),
    onSuccess: () => {
      toast.success('Leave request sent to the warden');
      qc.invalidateQueries({ queryKey: ['my-leaves'] });
      reset();
      onClose();
    },
    onError: (e) => toast.error(e.message),
  });
  return (
    <Modal open={open} onClose={onClose} title="Apply for leave">
      <form onSubmit={handleSubmit((v) => m.mutate(v))} className="grid grid-cols-2 gap-4">
        <Field label="Type" className="col-span-2">
          <Select {...register('leaveType')}>
            {['Home', 'Medical', 'Outing', 'Academic', 'Other'].map((t) => (
              <option key={t}>{t}</option>
            ))}
          </Select>
        </Field>
        <Field label="From">
          <Input type="date" min={today} required {...register('fromDate')} />
        </Field>
        <Field label="To">
          <Input type="date" min={today} required {...register('toDate')} />
        </Field>
        <Field label="Going to" className="col-span-2">
          <Input required placeholder="City / address" {...register('destination')} />
        </Field>
        <Field label="Parent’s phone" className="col-span-2">
          <Input required inputMode="tel" placeholder="98765 43210" {...register('parentContact')} />
        </Field>
        <Field label="Reason" className="col-span-2">
          <Textarea required minLength={5} {...register('reason')} />
        </Field>
        <Button type="submit" className="col-span-2" loading={m.isPending}>
          Send request
        </Button>
      </form>
    </Modal>
  );
}

function LeaveCard({ l, admin }: { l: Leave; admin?: boolean }) {
  const qc = useQueryClient();
  const user = useUser();
  const [comment, setComment] = useState('');
  const decide = useMutation({
    mutationFn: (status: 'Approved' | 'Rejected') => api.patch(`/leaves/${l._id}/status`, { status, adminComment: comment || undefined }),
    onSuccess: (_r, status) => {
      toast.success(`Leave ${status.toLowerCase()}`);
      qc.invalidateQueries({ queryKey: ['all-leaves'] });
    },
    onError: (e) => toast.error(e.message),
  });
  const returned = useMutation({
    mutationFn: () => api.patch(`/leaves/${l._id}/return`),
    onSuccess: () => {
      toast.success('Welcome back! Return recorded.');
      qc.invalidateQueries({ queryKey: ['my-leaves'] });
      qc.invalidateQueries({ queryKey: ['all-leaves'] });
    },
    onError: (e) => toast.error(e.message),
  });
  return (
    <Card className="p-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          {admin && (
            <p className="font-semibold">
              {l.studentName} <span className="font-normal text-slate-500">· {l.idNumber} · {l.hostelName} {l.roomNo}</span>
            </p>
          )}
          <p className={admin ? 'mt-1 text-sm' : 'font-semibold'}>
            {l.leaveType} leave · {days(l)} day{days(l) > 1 ? 's' : ''}
          </p>
        </div>
        <Badge tone={statusTone[l.status]} dot>
          {l.status}
        </Badge>
      </div>
      <div className="mt-3 grid gap-2 text-sm text-slate-600 sm:grid-cols-3 dark:text-slate-300">
        <p className="flex items-center gap-2">
          <CalendarDays className="size-4 text-slate-400" /> {formatDate(l.fromDate)} → {formatDate(l.toDate)}
        </p>
        <p className="flex items-center gap-2">
          <MapPin className="size-4 text-slate-400" /> {l.destination}
        </p>
        <p className="flex items-center gap-2">
          <Phone className="size-4 text-slate-400" /> {l.parentContact}
        </p>
      </div>
      <p className="mt-3 text-sm text-slate-500">“{l.reason}”</p>
      {l.adminComment && <p className="mt-2 text-sm text-slate-600 dark:text-slate-300">Warden: {l.adminComment}</p>}
      {l.actualReturnDate && <p className="mt-2 text-xs text-slate-500">Returned on {formatDate(l.actualReturnDate)}</p>}

      {admin && l.status === 'Pending' && user.department === 'Hostel' && (
        <div className="mt-4 flex flex-wrap gap-2 border-t border-slate-100 pt-4 dark:border-slate-800">
          <Input className="flex-1" placeholder="Comment (optional)" value={comment} onChange={(e) => setComment(e.target.value)} />
          <Button variant="success" loading={decide.isPending && decide.variables === 'Approved'} onClick={() => decide.mutate('Approved')}>
            Approve
          </Button>
          <Button variant="secondary" className="text-rose-600" loading={decide.isPending && decide.variables === 'Rejected'} onClick={() => decide.mutate('Rejected')}>
            Reject
          </Button>
        </div>
      )}
      {l.status === 'Approved' && (!admin || user.department === 'Hostel') && (
        <Button size="sm" variant="secondary" className="mt-4" loading={returned.isPending} onClick={() => returned.mutate()}>
          {admin ? 'Mark returned' : 'I’m back on campus'}
        </Button>
      )}
    </Card>
  );
}

function AdminLeaves() {
  const [tab, setTab] = useState<'' | LeaveStatus>('Pending');
  const q = useQuery({ queryKey: ['all-leaves'], queryFn: () => api.get<{ leaves: Leave[]; onLeaveNow: number }>('/leaves/all') });
  const list = (q.data?.leaves ?? []).filter((l) => !tab || l.status === tab);
  const count = (s: LeaveStatus) => q.data?.leaves.filter((l) => l.status === s).length ?? 0;
  return (
    <>
      <PageHeader title="Hostel leave requests" description="Approve or reject requests. Students are notified instantly." />
      <div className="mb-6 grid grid-cols-2 gap-4 lg:grid-cols-3">
        <StatCard label="Waiting for you" value={count('Pending')} tone="amber" icon={<Plane className="size-5" />} />
        <StatCard label="Away right now" value={q.data?.onLeaveNow ?? '–'} tone="blue" icon={<MapPin className="size-5" />} />
      </div>
      <Tabs
        value={tab}
        onChange={setTab}
        tabs={[
          { value: 'Pending', label: 'Pending', count: count('Pending') },
          { value: 'Approved', label: 'Approved', count: count('Approved') },
          { value: 'Returned', label: 'Returned' },
          { value: 'Rejected', label: 'Rejected' },
          { value: '', label: 'All' },
        ]}
      />
      <div className="mt-5 space-y-4">
        {q.isError && <ErrorState error={q.error} onRetry={() => q.refetch()} />}
        {q.isLoading && <Skeleton className="h-40" />}
        {q.data && list.length === 0 && <EmptyState icon={<Plane />} title="Nothing here" />}
        {list.map((l) => (
          <LeaveCard key={l._id} l={l} admin />
        ))}
      </div>
    </>
  );
}

function MyLeaves() {
  const [open, setOpen] = useState(false);
  const q = useQuery({ queryKey: ['my-leaves'], queryFn: () => api.get<{ leaves: Leave[] }>('/leaves/mine').then((r) => r.leaves) });
  return (
    <>
      <PageHeader
        title="Hostel leave"
        description="Apply, get approved by the warden, and check back in when you return."
        actions={
          <Button onClick={() => setOpen(true)}>
            <Plus className="size-4" /> Apply for leave
          </Button>
        }
      />
      <div className="space-y-4">
        {q.isError && <ErrorState error={q.error} onRetry={() => q.refetch()} />}
        {q.isLoading && <Skeleton className="h-40" />}
        {q.data?.length === 0 && <EmptyState icon={<Plane />} title="No leave requests yet" />}
        {q.data?.map((l) => (
          <LeaveCard key={l._id} l={l} />
        ))}
      </div>
      <ApplyLeave open={open} onClose={() => setOpen(false)} />
    </>
  );
}

export default function Leaves() {
  return useUser().role === 'admin' ? <AdminLeaves /> : <MyLeaves />;
}
