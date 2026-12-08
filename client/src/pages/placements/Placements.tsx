import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Briefcase, CalendarDays, FileUp, MapPin, Plus, Trash2, Upload, Users } from 'lucide-react';
import { lazy, Suspense, useState } from 'react';
import { useForm } from 'react-hook-form';
import { toast } from 'sonner';
import { Avatar, Badge, Button, Card, EmptyState, ErrorState, Field, Input, Loading, Modal, PageHeader, Select, Skeleton, Tabs, Textarea, statusTone } from '@/components/ui';
import { api, fileUrl } from '@/lib/api';
import { useUser } from '@/lib/auth';
import type { Alumnus, Application, Drive } from '@/lib/types';
import { cn, daysUntil, formatDate } from '@/lib/utils';

const Stats = lazy(() => import('./Stats'));

function ApplyModal({ drive, onClose }: { drive: Drive | null; onClose: () => void }) {
  const qc = useQueryClient();
  const user = useUser();
  const [skills, setSkills] = useState('');
  const [file, setFile] = useState<File | null>(null);
  const m = useMutation({
    mutationFn: () => {
      const fd = new FormData();
      fd.append('driveId', drive!._id);
      fd.append('skills', skills);
      if (user.phone) fd.append('mobile', user.phone);
      if (file) fd.append('resume', file);
      return api.post('/placements/apply', fd);
    },
    onSuccess: () => {
      toast.success(`Applied to ${drive?.company}`, { description: 'Good luck!' });
      qc.invalidateQueries({ queryKey: ['applications'] });
      qc.invalidateQueries({ queryKey: ['drives'] });
      setFile(null);
      onClose();
    },
    onError: (e) => toast.error(e.message),
  });
  return (
    <Modal open={!!drive} onClose={onClose} title={`Apply · ${drive?.company ?? ''}`}>
      <p className="mb-4 text-sm text-slate-500">
        {drive?.role} · {drive?.package}
      </p>
      <div className="mb-4 rounded-xl bg-slate-50 p-3 text-sm dark:bg-slate-800/60">
        <p className="font-medium">{user.fullName}</p>
        <p className="text-slate-500">
          {user.idNumber} · {user.department} · {user.email}
        </p>
      </div>
      <Field label="Key skills">
        <Textarea value={skills} onChange={(e) => setSkills(e.target.value)} placeholder="React, Node.js, MongoDB, DSA in C++" className="min-h-20" />
      </Field>
      <label className="mt-4 flex cursor-pointer flex-col items-center gap-2 rounded-2xl border-2 border-dashed border-slate-300 p-6 text-center text-sm text-slate-500 transition hover:border-brand-400 hover:bg-brand-50/50 dark:border-slate-700 dark:hover:bg-brand-500/5">
        <FileUp className="size-6 text-brand-500" />
        {file ? <span className="font-medium text-slate-800 dark:text-slate-200">{file.name}</span> : <span>Upload resume (PDF, max 5 MB)</span>}
        <span className="text-xs">Skip this to reuse the resume from your last application.</span>
        <input type="file" accept="application/pdf" className="sr-only" onChange={(e) => setFile(e.target.files?.[0] ?? null)} />
      </label>
      <Button className="mt-5 w-full" disabled={skills.trim().length < 2} loading={m.isPending} onClick={() => m.mutate()}>
        Submit application
      </Button>
    </Modal>
  );
}

function DriveModal({ open, onClose }: { open: boolean; onClose: () => void }) {
  const qc = useQueryClient();
  const { register, handleSubmit, reset } = useForm<Record<string, string>>();
  const m = useMutation({
    mutationFn: (v: Record<string, string>) => api.post('/placements/drives', Object.fromEntries(Object.entries(v).filter(([, x]) => x))),
    onSuccess: () => {
      toast.success('Drive posted');
      qc.invalidateQueries({ queryKey: ['drives'] });
      reset();
      onClose();
    },
    onError: (e) => toast.error(e.message),
  });
  return (
    <Modal open={open} onClose={onClose} title="Post a placement drive" wide>
      <form onSubmit={handleSubmit((v) => m.mutate(v))} className="grid gap-4 sm:grid-cols-2">
        <Field label="Company">
          <Input required {...register('company')} />
        </Field>
        <Field label="Role">
          <Input required {...register('role')} />
        </Field>
        <Field label="Package">
          <Input required placeholder="₹18 LPA" {...register('package')} />
        </Field>
        <Field label="Apply by">
          <Input type="date" required min={new Date().toISOString().slice(0, 10)} {...register('deadline')} />
        </Field>
        <Field label="Location">
          <Input {...register('location')} />
        </Field>
        <Field label="Eligibility">
          <Input placeholder="CSE/ECE, CGPA ≥ 7" {...register('eligibility')} />
        </Field>
        <Field label="Description" className="sm:col-span-2">
          <Textarea {...register('description')} />
        </Field>
        <Button type="submit" className="sm:col-span-2" loading={m.isPending}>
          Post drive
        </Button>
      </form>
    </Modal>
  );
}

function ImportModal({ open, onClose }: { open: boolean; onClose: () => void }) {
  const qc = useQueryClient();
  const [type, setType] = useState<'drives' | 'alumni' | 'offers'>('offers');
  const [csv, setCsv] = useState('');
  const headers = { drives: 'company,role,package,deadline,location', alumni: 'name,batch,company,position', offers: 'year,company,name,branch,package' }[type];
  const m = useMutation({
    mutationFn: () => api.post<{ inserted: number; errors: string[] }>('/placements/import', { type, csv }),
    onSuccess: (r) => {
      toast.success(`Imported ${r.inserted} rows`, { description: r.errors.length ? `${r.errors.length} skipped: ${r.errors.slice(0, 2).join('; ')}` : undefined });
      qc.invalidateQueries();
      setCsv('');
      onClose();
    },
    onError: (e) => toast.error(e.message),
  });
  return (
    <Modal open={open} onClose={onClose} title="Import from CSV" wide>
      <Field label="What are you importing?">
        <Select value={type} onChange={(e) => setType(e.target.value as typeof type)}>
          <option value="offers">Past offers (updates statistics)</option>
          <option value="drives">Placement drives</option>
          <option value="alumni">Alumni</option>
        </Select>
      </Field>
      <p className="mt-3 text-xs text-slate-500">
        Header row: <code className="rounded bg-slate-100 px-1.5 py-0.5 dark:bg-slate-800">{headers}</code>
      </p>
      <label className="mt-3 inline-flex cursor-pointer items-center gap-2 text-sm text-brand-600 hover:underline">
        <Upload className="size-4" /> Choose a .csv file
        <input type="file" accept=".csv,text/csv" className="sr-only" onChange={async (e) => setCsv((await e.target.files?.[0]?.text()) ?? '')} />
      </label>
      <Textarea className="mt-3 min-h-40 font-mono text-xs" placeholder={`${headers}\n…`} value={csv} onChange={(e) => setCsv(e.target.value)} />
      <Button className="mt-4 w-full" disabled={csv.length < 10} loading={m.isPending} onClick={() => m.mutate()}>
        Import
      </Button>
    </Modal>
  );
}

function ApplicantsModal({ drive, onClose }: { drive: Drive | null; onClose: () => void }) {
  const qc = useQueryClient();
  const q = useQuery({ queryKey: ['applicants', drive?._id], enabled: !!drive, queryFn: () => api.get<{ applications: Application[] }>(`/placements/drives/${drive!._id}/applications`).then((r) => r.applications) });
  const m = useMutation({
    mutationFn: ({ id, status }: { id: string; status: string }) => api.patch(`/placements/applications/${id}`, { status }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['applicants'] }),
  });
  return (
    <Modal open={!!drive} onClose={onClose} title={`${drive?.company} applicants`} wide>
      {q.isLoading && <Loading />}
      {q.data?.length === 0 && <EmptyState icon={<Users />} title="No applications yet" />}
      <ul className="divide-y divide-slate-100 dark:divide-slate-800">
        {q.data?.map((a) => (
          <li key={a._id} className="flex flex-wrap items-center gap-3 py-3">
            <Avatar name={a.studentDetails.fullName ?? '?'} size="sm" />
            <div className="min-w-0 flex-1">
              <p className="text-sm font-medium">{a.studentDetails.fullName}</p>
              <p className="truncate text-xs text-slate-500">
                {a.studentDetails.idNumber} · {a.studentDetails.department} · {a.skills}
              </p>
            </div>
            {a.resumeUrl && (
              <a href={fileUrl(a.resumeUrl)} target="_blank" rel="noreferrer" className="text-xs font-medium text-brand-600 hover:underline">
                Resume
              </a>
            )}
            <Select className="w-36 py-1.5 text-xs" value={a.status} onChange={(e) => m.mutate({ id: a._id, status: e.target.value })}>
              {['Applied', 'Shortlisted', 'Selected', 'Rejected'].map((s) => (
                <option key={s}>{s}</option>
              ))}
            </Select>
          </li>
        ))}
      </ul>
    </Modal>
  );
}

function Drives() {
  const user = useUser();
  const qc = useQueryClient();
  const [applying, setApplying] = useState<Drive | null>(null);
  const [viewing, setViewing] = useState<Drive | null>(null);
  const drives = useQuery({ queryKey: ['drives'], queryFn: () => api.get<{ drives: Drive[] }>('/placements/drives').then((r) => r.drives) });
  const apps = useQuery({ queryKey: ['applications'], enabled: user.role === 'student', queryFn: () => api.get<{ applications: Application[] }>('/placements/applications/mine').then((r) => r.applications) });
  const remove = useMutation({ mutationFn: (id: string) => api.delete(`/placements/drives/${id}`), onSuccess: () => qc.invalidateQueries({ queryKey: ['drives'] }) });
  const applied = new Set(apps.data?.map((a) => a.driveId));

  if (drives.isError) return <ErrorState error={drives.error} onRetry={() => drives.refetch()} />;
  return (
    <>
      <div className="grid gap-4 md:grid-cols-2">
        {drives.isLoading && [0, 1, 2, 3].map((i) => <Skeleton key={i} className="h-52" />)}
        {drives.data?.map((d) => {
          const left = daysUntil(d.deadline);
          const done = applied.has(d._id);
          return (
            <Card key={d._id} className="flex flex-col p-5">
              <div className="flex items-start gap-4">
                <div className="flex size-12 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-slate-800 to-slate-950 text-lg font-semibold text-white">{d.company[0]}</div>
                <div className="min-w-0 flex-1">
                  <p className="font-semibold">{d.company}</p>
                  <p className="text-sm text-slate-500">{d.role}</p>
                </div>
                <Badge tone="green" className="text-sm">
                  {d.package}
                </Badge>
              </div>
              {d.description && <p className="mt-4 line-clamp-2 text-sm text-slate-600 dark:text-slate-300">{d.description}</p>}
              <div className="mt-4 flex flex-wrap gap-x-4 gap-y-1 text-xs text-slate-500">
                {d.location && (
                  <span className="flex items-center gap-1">
                    <MapPin className="size-3.5" /> {d.location}
                  </span>
                )}
                <span className={cn('flex items-center gap-1', left <= 3 && 'font-medium text-rose-600')}>
                  <CalendarDays className="size-3.5" /> {left <= 0 ? 'Closes today' : `${left} days left`} · {formatDate(d.deadline)}
                </span>
                {d.eligibility && <span>{d.eligibility}</span>}
              </div>
              <div className="mt-auto flex items-center gap-2 pt-5">
                {user.role === 'student' &&
                  (done ? (
                    <Badge tone="green" className="py-1.5">
                      ✓ Applied
                    </Badge>
                  ) : (
                    <Button onClick={() => setApplying(d)}>Apply now</Button>
                  ))}
                {user.role === 'tpo' && (
                  <>
                    <Button variant="secondary" onClick={() => setViewing(d)}>
                      <Users className="size-4" /> {d.applicants} applicant{d.applicants === 1 ? '' : 's'}
                    </Button>
                    <Button variant="ghost" className="text-rose-600" aria-label="Delete drive" onClick={() => confirm(`Delete the ${d.company} drive?`) && remove.mutate(d._id)}>
                      <Trash2 className="size-4" />
                    </Button>
                  </>
                )}
                {user.role !== 'tpo' && <span className="ml-auto text-xs text-slate-400">{d.applicants} applied</span>}
              </div>
            </Card>
          );
        })}
      </div>
      {drives.data?.length === 0 && <EmptyState icon={<Briefcase />} title="No open drives" description="New drives are posted by the placement office." />}
      <ApplyModal drive={applying} onClose={() => setApplying(null)} />
      <ApplicantsModal drive={viewing} onClose={() => setViewing(null)} />
    </>
  );
}

function MyApplications() {
  const q = useQuery({ queryKey: ['applications'], queryFn: () => api.get<{ applications: Application[] }>('/placements/applications/mine').then((r) => r.applications) });
  if (q.isLoading) return <Skeleton className="h-40" />;
  if (!q.data?.length) return <EmptyState icon={<Briefcase />} title="No applications yet" description="Apply to an open drive and track it here." />;
  return (
    <Card className="divide-y divide-slate-100 dark:divide-slate-800">
      {q.data.map((a) => (
        <div key={a._id} className="flex flex-wrap items-center gap-4 p-4">
          <div className="flex size-10 items-center justify-center rounded-xl bg-slate-900 font-semibold text-white dark:bg-slate-700">{a.company[0]}</div>
          <div className="min-w-0 flex-1">
            <p className="font-medium">{a.company}</p>
            <p className="text-sm text-slate-500">
              {a.role} · applied {formatDate(a.appliedAt)}
            </p>
          </div>
          {a.resumeUrl && (
            <a href={fileUrl(a.resumeUrl)} target="_blank" rel="noreferrer" className="text-xs font-medium text-brand-600 hover:underline">
              Resume
            </a>
          )}
          <Badge tone={statusTone[a.status]} dot>
            {a.status}
          </Badge>
        </div>
      ))}
    </Card>
  );
}

function AlumniList() {
  const q = useQuery({ queryKey: ['alumni'], queryFn: () => api.get<{ alumni: Alumnus[] }>('/placements/alumni').then((r) => r.alumni) });
  if (q.isLoading) return <Skeleton className="h-40" />;
  return (
    <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
      {q.data?.map((a) => (
        <Card key={a._id} className="flex items-center gap-4 p-5">
          <Avatar name={a.name} />
          <div className="min-w-0">
            <p className="font-medium">{a.name}</p>
            <p className="truncate text-sm text-slate-500">
              {a.position} @ {a.company}
            </p>
            <p className="text-xs text-slate-400">Batch of {a.batch}</p>
          </div>
        </Card>
      ))}
    </div>
  );
}

type Tab = 'drives' | 'mine' | 'stats' | 'alumni';

export default function Placements() {
  const user = useUser();
  const [tab, setTab] = useState<Tab>('drives');
  const [posting, setPosting] = useState(false);
  const [importing, setImporting] = useState(false);
  const tabs: { value: Tab; label: string }[] = [
    { value: 'drives', label: 'Open drives' },
    ...(user.role === 'student' ? [{ value: 'mine' as Tab, label: 'My applications' }] : []),
    { value: 'stats', label: 'Statistics' },
    { value: 'alumni', label: 'Alumni' },
  ];
  return (
    <>
      <PageHeader
        title="Placements"
        description="Drives, applications, alumni and placement statistics."
        actions={
          user.role === 'tpo' && (
            <>
              <Button variant="secondary" onClick={() => setImporting(true)}>
                <Upload className="size-4" /> Import CSV
              </Button>
              <Button onClick={() => setPosting(true)}>
                <Plus className="size-4" /> Post drive
              </Button>
            </>
          )
        }
      />
      <div className="mb-6">
        <Tabs value={tab} onChange={setTab} tabs={tabs} />
      </div>
      {tab === 'drives' && <Drives />}
      {tab === 'mine' && <MyApplications />}
      {tab === 'stats' && (
        <Suspense fallback={<Loading />}>
          <Stats />
        </Suspense>
      )}
      {tab === 'alumni' && <AlumniList />}
      <DriveModal open={posting} onClose={() => setPosting(false)} />
      <ImportModal open={importing} onClose={() => setImporting(false)} />
    </>
  );
}
