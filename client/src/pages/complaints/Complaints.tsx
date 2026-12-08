import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { CheckCircle2, MessageSquareWarning, Plus } from 'lucide-react';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { toast } from 'sonner';
import { Badge, Button, Card, EmptyState, ErrorState, Field, Input, Modal, PageHeader, Select, Skeleton, Tabs, Textarea, statusTone } from '@/components/ui';
import { api } from '@/lib/api';
import { useUser } from '@/lib/auth';
import type { Complaint, ComplaintStatus, Department } from '@/lib/types';
import { timeAgo } from '@/lib/utils';

const CATEGORIES: Record<Department, string[]> = {
  Hostel: ['Maintenance', 'Electrical', 'Plumbing', 'Internet', 'Cleanliness', 'Security'],
  Mess: ['Food Quality', 'Hygiene', 'Menu', 'Timing', 'Billing'],
  Academic: ['Classroom', 'Timetable', 'Exams', 'Library', 'Lab Equipment'],
};

function NewComplaint({ open, onClose }: { open: boolean; onClose: () => void }) {
  const qc = useQueryClient();
  const { register, handleSubmit, watch, reset } = useForm<{ assignedTo: Department; category: string; title: string; description: string }>({ defaultValues: { assignedTo: 'Hostel' } });
  const dept = watch('assignedTo');
  const m = useMutation({
    mutationFn: (v: object) => api.post<{ complaint: Complaint }>('/complaints', v),
    onSuccess: (r) => {
      toast.success(`Complaint ${r.complaint.code} raised`, { description: `Sent to the ${r.complaint.assignedTo} office` });
      qc.invalidateQueries({ queryKey: ['my-complaints'] });
      reset();
      onClose();
    },
    onError: (e) => toast.error(e.message),
  });
  return (
    <Modal open={open} onClose={onClose} title="Raise a complaint">
      <form onSubmit={handleSubmit((v) => m.mutate(v))} className="grid grid-cols-2 gap-4">
        <Field label="Which office?">
          <Select {...register('assignedTo')}>
            <option>Hostel</option>
            <option>Mess</option>
            <option>Academic</option>
          </Select>
        </Field>
        <Field label="Category">
          <Select {...register('category')}>
            {CATEGORIES[dept].map((c) => (
              <option key={c}>{c}</option>
            ))}
          </Select>
        </Field>
        <Field label="Title" className="col-span-2">
          <Input required minLength={4} placeholder="Water cooler not working on 2nd floor" {...register('title')} />
        </Field>
        <Field label="Details" className="col-span-2" hint="Where, since when, and anything that helps fix it faster.">
          <Textarea required minLength={10} {...register('description')} />
        </Field>
        <Button type="submit" className="col-span-2" loading={m.isPending}>
          Submit
        </Button>
      </form>
    </Modal>
  );
}

function ComplaintRow({ c, admin }: { c: Complaint; admin?: boolean }) {
  const qc = useQueryClient();
  const [reply, setReply] = useState(c.adminResponse);
  const [open, setOpen] = useState(false);
  const m = useMutation({
    mutationFn: (body: { status?: ComplaintStatus; adminResponse?: string }) => api.patch(`/complaints/${c.code}`, body),
    onSuccess: () => {
      toast.success(`${c.code} updated`);
      qc.invalidateQueries({ queryKey: ['complaint-queue'] });
    },
    onError: (e) => toast.error(e.message),
  });
  return (
    <div className="p-5">
      <div className="flex flex-wrap items-start gap-3">
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <span className="font-mono text-xs text-slate-400">{c.code}</span>
            <Badge tone="slate">{c.assignedTo}</Badge>
            <Badge tone="slate">{c.category}</Badge>
          </div>
          <p className="mt-1.5 font-medium">{c.title}</p>
          <p className="mt-1 text-sm text-slate-500">{c.description}</p>
          <p className="mt-2 text-xs text-slate-400">
            {admin && `${c.studentName} · `}
            {timeAgo(c.createdAt)}
          </p>
        </div>
        <Badge tone={statusTone[c.status]} dot>
          {c.status}
        </Badge>
      </div>
      {!admin && c.adminResponse && (
        <div className="mt-3 flex gap-2 rounded-xl bg-emerald-50 p-3 text-sm text-emerald-800 dark:bg-emerald-500/10 dark:text-emerald-300">
          <CheckCircle2 className="mt-0.5 size-4 shrink-0" /> {c.adminResponse}
        </div>
      )}
      {admin && (
        <div className="mt-4">
          {!open ? (
            <div className="flex flex-wrap gap-2">
              {c.status === 'Pending' && (
                <Button size="sm" variant="secondary" loading={m.isPending} onClick={() => m.mutate({ status: 'In Progress' })}>
                  Start working
                </Button>
              )}
              <Button size="sm" variant="ghost" onClick={() => setOpen(true)}>
                Reply / resolve
              </Button>
            </div>
          ) : (
            <div className="space-y-2">
              <Textarea placeholder="Reply to the student" value={reply} onChange={(e) => setReply(e.target.value)} className="min-h-16" />
              <div className="flex flex-wrap gap-2">
                <Button size="sm" variant="success" loading={m.isPending} onClick={() => m.mutate({ status: 'Resolved', adminResponse: reply })}>
                  Resolve
                </Button>
                <Button size="sm" variant="secondary" onClick={() => m.mutate({ adminResponse: reply })}>
                  Just reply
                </Button>
                <Button size="sm" variant="ghost" className="text-rose-600" onClick={() => m.mutate({ status: 'Rejected', adminResponse: reply })}>
                  Reject
                </Button>
                <Button size="sm" variant="ghost" onClick={() => setOpen(false)}>
                  Cancel
                </Button>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

function AdminQueue() {
  const user = useUser();
  const [status, setStatus] = useState<'' | ComplaintStatus>('');
  const [dept, setDept] = useState('');
  const params = new URLSearchParams({ ...(status && { status }), ...(dept && { dept }) });
  const q = useQuery({
    queryKey: ['complaint-queue', status, dept],
    queryFn: () => api.get<{ complaints: Complaint[]; counts: Record<string, number> }>(`/complaints/queue?${params}`),
  });
  const counts = q.data?.counts ?? {};
  return (
    <>
      <PageHeader title={`${user.department} complaints`} description={user.department === 'Academic' ? 'The Academic office can see every queue.' : 'Tickets routed to your office. New ones appear live.'} />
      <div className="mb-5 flex flex-wrap items-center gap-3">
        <Tabs
          value={status}
          onChange={setStatus}
          tabs={[
            { value: '', label: 'All', count: Object.values(counts).reduce((a, b) => a + b, 0) },
            { value: 'Pending', label: 'Pending', count: counts.Pending ?? 0 },
            { value: 'In Progress', label: 'In progress', count: counts['In Progress'] ?? 0 },
            { value: 'Resolved', label: 'Resolved', count: counts.Resolved ?? 0 },
          ]}
        />
        {user.department === 'Academic' && (
          <Select className="w-40" value={dept} onChange={(e) => setDept(e.target.value)}>
            <option value="">All offices</option>
            <option>Hostel</option>
            <option>Mess</option>
            <option>Academic</option>
          </Select>
        )}
      </div>
      {q.isError && <ErrorState error={q.error} onRetry={() => q.refetch()} />}
      {q.isLoading && <Skeleton className="h-64" />}
      {q.data?.complaints.length === 0 && <EmptyState icon={<CheckCircle2 />} title="Queue is clear" description="Nothing needs your attention here." />}
      {!!q.data?.complaints.length && (
        <Card className="divide-y divide-slate-100 dark:divide-slate-800">
          {q.data.complaints.map((c) => (
            <ComplaintRow key={c._id} c={c} admin />
          ))}
        </Card>
      )}
    </>
  );
}

function MyComplaints() {
  const [open, setOpen] = useState(false);
  const q = useQuery({ queryKey: ['my-complaints'], queryFn: () => api.get<{ complaints: Complaint[] }>('/complaints/mine').then((r) => r.complaints) });
  return (
    <>
      <PageHeader
        title="Complaints"
        description="Each ticket goes to the office that can fix it. You’ll get a notification when it moves."
        actions={
          <Button onClick={() => setOpen(true)}>
            <Plus className="size-4" /> New complaint
          </Button>
        }
      />
      {q.isError && <ErrorState error={q.error} onRetry={() => q.refetch()} />}
      {q.isLoading && <Skeleton className="h-64" />}
      {q.data?.length === 0 && <EmptyState icon={<MessageSquareWarning />} title="No complaints yet" description="Hopefully it stays that way." />}
      {!!q.data?.length && (
        <Card className="divide-y divide-slate-100 dark:divide-slate-800">
          {q.data.map((c) => (
            <ComplaintRow key={c._id} c={c} />
          ))}
        </Card>
      )}
      <NewComplaint open={open} onClose={() => setOpen(false)} />
    </>
  );
}

export default function Complaints() {
  const user = useUser();
  return user.role === 'admin' ? <AdminQueue /> : <MyComplaints />;
}
