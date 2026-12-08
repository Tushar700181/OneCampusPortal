import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useState, type FormEvent, type ReactNode } from 'react';
import { Link } from 'react-router';
import { toast } from 'sonner';
import { api, fileUrl } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import type { Alumnus, Application, Drive, PlacementStats } from '@/lib/types';
import { daysUntil, initials } from '@/lib/utils';
import '@/v1/placement.css';

type Tab = 'drives' | 'offers' | 'alumni' | 'statistics';
const TABS: { key: Tab; label: string; icon: string }[] = [
  { key: 'drives', label: 'Present Drives', icon: 'fa-briefcase' },
  { key: 'offers', label: 'Past Offers', icon: 'fa-certificate' },
  { key: 'alumni', label: 'Alumni', icon: 'fa-users' },
  { key: 'statistics', label: 'Statistics', icon: 'fa-chart-column' },
];
const PIE = ['#10b981', '#3b82f6', '#f59e0b', '#8b5cf6', '#ef4444', '#06b6d4'];
const lpa = (n: number) => `₹${n % 1 ? n.toFixed(1) : n} LPA`;

function Modal({ open, title, sub, onClose, children }: { open: boolean; title: string; sub?: string; onClose: () => void; children: ReactNode }) {
  if (!open) return null;
  return (
    <div className="fixed inset-0 z-[60] flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-sm" onClick={(e) => e.target === e.currentTarget && onClose()}>
      <div className="max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-2xl bg-white shadow-2xl">
        <div className="flex items-center justify-between border-b border-slate-100 bg-slate-50 p-6">
          <div>
            <h3 className="text-xl font-bold text-slate-800">{title}</h3>
            {sub && <p className="mt-1 text-xs text-slate-500">{sub}</p>}
          </div>
          <button onClick={onClose} className="rounded-lg p-2 text-slate-400 transition-colors hover:bg-slate-100 hover:text-slate-600" aria-label="Close">
            <i className="fa-solid fa-xmark text-lg" />
          </button>
        </div>
        <div className="p-6">{children}</div>
      </div>
    </div>
  );
}

const appStatusClass = (s: string) =>
  s === 'Selected' ? 'bg-emerald-50 text-emerald-700 border-emerald-200' : s === 'Shortlisted' ? 'bg-blue-50 text-blue-700 border-blue-200' : s === 'Rejected' ? 'bg-rose-50 text-rose-700 border-rose-200' : 'bg-amber-50 text-amber-700 border-amber-200';

function ApplyModal({ drive, onClose }: { drive: Drive | null; onClose: () => void }) {
  const { user } = useAuth();
  const qc = useQueryClient();
  const [mobile, setMobile] = useState(user?.phone ?? '');
  const [skills, setSkills] = useState('');
  const [file, setFile] = useState<File | null>(null);
  const m = useMutation({
    mutationFn: () => {
      const fd = new FormData();
      fd.append('driveId', drive!._id);
      fd.append('skills', skills);
      if (mobile) fd.append('mobile', mobile);
      if (file) fd.append('resume', file);
      return api.post('/placements/apply', fd);
    },
    onSuccess: () => {
      toast.success(`Applied to ${drive?.company}`, { description: 'Good luck!' });
      qc.invalidateQueries({ queryKey: ['applications'] });
      qc.invalidateQueries({ queryKey: ['drives'] });
      setFile(null);
      setSkills('');
      onClose();
    },
    onError: (e) => toast.error(e.message),
  });
  const ro = 'w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-sm text-slate-600 outline-none';
  return (
    <Modal open={!!drive} onClose={onClose} title="Apply for Position" sub={drive ? `${drive.company} • ${drive.role}` : ''}>
      <form
        className="space-y-5"
        onSubmit={(e: FormEvent) => {
          e.preventDefault();
          m.mutate();
        }}
      >
        <div className="grid grid-cols-2 gap-4">
          <div className="space-y-1">
            <label className="text-[11px] font-bold text-slate-500 uppercase">Full Name</label>
            <input readOnly className={ro} value={user?.fullName ?? ''} />
          </div>
          <div className="space-y-1">
            <label className="text-[11px] font-bold text-slate-500 uppercase">Roll Number</label>
            <input readOnly className={`${ro} font-bold !text-emerald-600`} value={user?.idNumber ?? ''} />
          </div>
          <div className="space-y-1">
            <label className="text-[11px] font-bold text-slate-500 uppercase">Department</label>
            <input readOnly className={ro} value={user?.department ?? user?.branch ?? ''} />
          </div>
          <div className="space-y-1">
            <label className="text-[11px] font-bold text-slate-700 uppercase">
              Mobile Number <span className="text-emerald-600">*</span>
            </label>
            <input required type="tel" className="field !py-2 text-sm" placeholder="Your Phone" value={mobile} onChange={(e) => setMobile(e.target.value)} />
          </div>
        </div>
        <div className="space-y-1">
          <label className="text-[11px] font-bold text-slate-700 uppercase">
            Key Skills <span className="text-emerald-600">*</span>
          </label>
          <textarea required minLength={2} rows={3} className="field text-sm" placeholder="React, Node.js, MongoDB, DSA in C++" value={skills} onChange={(e) => setSkills(e.target.value)} />
        </div>
        <label className="flex cursor-pointer flex-col items-center gap-2 rounded-2xl border-2 border-dashed border-slate-300 p-6 text-center text-sm text-slate-500 transition hover:border-emerald-400 hover:bg-emerald-50/50">
          <i className="fa-solid fa-file-arrow-up text-2xl text-emerald-500" />
          {file ? <span className="font-medium text-slate-800">{file.name}</span> : <span>Upload resume (PDF, max 5 MB)</span>}
          <span className="text-xs">Skip this to reuse the resume from your last application.</span>
          <input type="file" accept="application/pdf" className="sr-only" onChange={(e) => setFile(e.target.files?.[0] ?? null)} />
        </label>
        <button type="submit" disabled={m.isPending} className="flex w-full items-center justify-center gap-2 rounded-xl bg-[#212529] py-3 font-bold text-white shadow-lg transition-all hover:bg-[#343A40] disabled:opacity-60">
          <i className={`fa-solid ${m.isPending ? 'fa-spinner fa-spin' : 'fa-circle-check'}`} /> {m.isPending ? 'Submitting...' : 'Submit Application'}
        </button>
      </form>
    </Modal>
  );
}

function DriveModal({ open, onClose }: { open: boolean; onClose: () => void }) {
  const qc = useQueryClient();
  const [v, setV] = useState<Record<string, string>>({});
  const set = (k: string) => (e: { target: { value: string } }) => setV((p) => ({ ...p, [k]: e.target.value }));
  const m = useMutation({
    mutationFn: () => api.post('/placements/drives', Object.fromEntries(Object.entries(v).filter(([, x]) => x))),
    onSuccess: () => {
      toast.success('Drive posted');
      qc.invalidateQueries({ queryKey: ['drives'] });
      setV({});
      onClose();
    },
    onError: (e) => toast.error(e.message),
  });
  const field = (k: string, label: string, type = 'text', required = true) => (
    <div className="space-y-1.5">
      <label className="text-sm font-semibold text-slate-700">{label}</label>
      <input type={type} required={required} className="field" value={v[k] ?? ''} onChange={set(k)} min={type === 'date' ? new Date().toISOString().slice(0, 10) : undefined} />
    </div>
  );
  return (
    <Modal open={open} onClose={onClose} title="Add Placement Drive">
      <form
        className="space-y-4"
        onSubmit={(e) => {
          e.preventDefault();
          m.mutate();
        }}
      >
        <div className="grid grid-cols-2 gap-4">
          {field('company', 'Company Name')}
          {field('role', 'Role Title')}
        </div>
        <div className="grid grid-cols-2 gap-4">
          {field('package', 'Package (e.g. ₹12 LPA)')}
          {field('deadline', 'Deadline', 'date')}
        </div>
        <div className="grid grid-cols-2 gap-4">
          {field('location', 'Location', 'text', false)}
          {field('eligibility', 'Eligibility', 'text', false)}
        </div>
        <button type="submit" disabled={m.isPending} className="w-full rounded-xl bg-emerald-600 py-3 font-bold text-white shadow-lg shadow-emerald-600/20 transition-all hover:bg-emerald-700">
          Add Drive
        </button>
      </form>
    </Modal>
  );
}

function AlumniModal({ open, onClose }: { open: boolean; onClose: () => void }) {
  const qc = useQueryClient();
  const [v, setV] = useState<Record<string, string>>({});
  const set = (k: string) => (e: { target: { value: string } }) => setV((p) => ({ ...p, [k]: e.target.value }));
  const m = useMutation({
    mutationFn: () => api.post('/placements/alumni', v),
    onSuccess: () => {
      toast.success('Alumnus added');
      qc.invalidateQueries({ queryKey: ['alumni'] });
      setV({});
      onClose();
    },
    onError: (e) => toast.error(e.message),
  });
  return (
    <Modal open={open} onClose={onClose} title="Add Featured Alumnus">
      <form
        className="space-y-4"
        onSubmit={(e) => {
          e.preventDefault();
          m.mutate();
        }}
      >
        <div className="grid grid-cols-2 gap-4">
          {(
            [
              ['name', 'Full Name'],
              ['batch', 'Batch (Year)'],
              ['company', 'Company'],
              ['position', 'Current Position'],
            ] as const
          ).map(([k, label]) => (
            <div key={k} className="space-y-1.5">
              <label className="text-sm font-semibold text-slate-700">{label}</label>
              <input required className="field" value={v[k] ?? ''} onChange={set(k)} />
            </div>
          ))}
        </div>
        <button type="submit" disabled={m.isPending} className="w-full rounded-xl bg-emerald-600 py-3 font-bold text-white shadow-lg shadow-emerald-600/20 transition-all hover:bg-emerald-700">
          Add Alumnus
        </button>
      </form>
    </Modal>
  );
}

function BulkModal({ type, onClose }: { type: 'drives' | 'alumni' | 'offers' | null; onClose: () => void }) {
  const qc = useQueryClient();
  const [csv, setCsv] = useState('');
  const headers = type ? { drives: 'company,role,package,deadline,location', alumni: 'name,batch,company,position', offers: 'year,company,name,branch,package' }[type] : '';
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
    <Modal open={!!type} onClose={onClose} title={type === 'offers' ? 'Bulk Upload Stats' : 'Bulk Upload Data'}>
      <div className="space-y-4">
        <div className="rounded-xl border border-emerald-100 bg-emerald-50 p-4">
          <p className="mb-1 text-xs font-medium text-emerald-800">CSV Format Requirements:</p>
          <p className="font-mono text-[10px] font-bold break-all text-emerald-600">{headers}</p>
        </div>
        <div className="space-y-1.5">
          <label className="text-sm font-semibold text-slate-700">Select CSV File</label>
          <input
            type="file"
            accept=".csv,text/csv"
            onChange={async (e) => setCsv((await e.target.files?.[0]?.text()) ?? '')}
            className="w-full text-sm text-slate-500 file:mr-4 file:rounded-xl file:border-0 file:bg-emerald-50 file:px-4 file:py-2 file:text-sm file:font-semibold file:text-emerald-700 hover:file:bg-emerald-100"
          />
        </div>
        <textarea className="field min-h-32 font-mono text-xs" placeholder={`${headers}\n…`} value={csv} onChange={(e) => setCsv(e.target.value)} />
        <button onClick={() => m.mutate()} disabled={csv.length < 10 || m.isPending} className="flex w-full items-center justify-center gap-2 rounded-xl bg-slate-900 py-3 font-bold text-white shadow-lg transition-all hover:bg-slate-800 disabled:opacity-50">
          <i className="fa-solid fa-cloud-arrow-up" /> Process Upload
        </button>
      </div>
    </Modal>
  );
}

function ApplicantsModal({ drive, onClose }: { drive: Drive | null; onClose: () => void }) {
  const qc = useQueryClient();
  const q = useQuery({ queryKey: ['applicants', drive?._id], enabled: !!drive, queryFn: () => api.get<{ applications: Application[] }>(`/placements/drives/${drive!._id}/applications`).then((r) => r.applications) });
  const m = useMutation({ mutationFn: ({ id, status }: { id: string; status: string }) => api.patch(`/placements/applications/${id}`, { status }), onSuccess: () => qc.invalidateQueries({ queryKey: ['applicants'] }) });
  return (
    <Modal open={!!drive} onClose={onClose} title={`${drive?.company ?? ''} applicants`} sub={drive?.role}>
      {q.isLoading && <p className="text-center text-slate-400">Loading…</p>}
      {q.data?.length === 0 && <p className="py-6 text-center text-slate-500">No applications yet.</p>}
      <ul className="divide-y divide-slate-100">
        {q.data?.map((a) => (
          <li key={a._id} className="flex flex-wrap items-center gap-3 py-3">
            <div className="flex size-10 items-center justify-center rounded-full bg-gradient-to-br from-[#495057] to-[#212529] text-xs font-bold text-white">{initials(a.studentDetails.fullName ?? '?')}</div>
            <div className="min-w-0 flex-1">
              <p className="text-sm font-bold text-slate-800">{a.studentDetails.fullName}</p>
              <p className="truncate text-xs text-slate-500">
                {a.studentDetails.idNumber} · {a.studentDetails.department} · {a.skills}
              </p>
            </div>
            {a.resumeUrl && (
              <a href={fileUrl(a.resumeUrl)} target="_blank" rel="noreferrer" className="text-xs font-bold text-emerald-600 hover:underline">
                Resume
              </a>
            )}
            <select className="rounded-lg border border-slate-200 px-2 py-1.5 text-xs" value={a.status} onChange={(e) => m.mutate({ id: a._id, status: e.target.value })}>
              {['Applied', 'Shortlisted', 'Selected', 'Rejected'].map((s) => (
                <option key={s}>{s}</option>
              ))}
            </select>
          </li>
        ))}
      </ul>
    </Modal>
  );
}

function Drives({ onAdd, onBulk }: { onAdd: () => void; onBulk: () => void }) {
  const { user } = useAuth();
  const qc = useQueryClient();
  const [applying, setApplying] = useState<Drive | null>(null);
  const [viewing, setViewing] = useState<Drive | null>(null);
  const drives = useQuery({ queryKey: ['drives'], queryFn: () => api.get<{ drives: Drive[] }>('/placements/drives').then((r) => r.drives) });
  const apps = useQuery({ queryKey: ['applications'], enabled: user?.role === 'student', queryFn: () => api.get<{ applications: Application[] }>('/placements/applications/mine').then((r) => r.applications) });
  const remove = useMutation({ mutationFn: (id: string) => api.delete(`/placements/drives/${id}`), onSuccess: () => qc.invalidateQueries({ queryKey: ['drives'] }) });
  const applied = new Set(apps.data?.map((a) => a.driveId));
  const tpo = user?.role === 'tpo';

  return (
    <section className="fade-in">
      <div className="mb-6 flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h2 className="text-xl font-semibold text-slate-800">Active Recruitment Drives</h2>
          <p className="mt-1 text-sm text-slate-500">{drives.data ? `${drives.data.length} drives currently accepting applications` : 'Fetching active drives...'}</p>
        </div>
        {tpo && (
          <div className="flex items-center gap-2">
            <button onClick={onBulk} className="inline-flex items-center gap-2 rounded-xl bg-slate-800 px-4 py-2.5 text-sm font-medium text-white shadow-sm transition-colors hover:bg-slate-900">
              <i className="fa-solid fa-cloud-arrow-up" /> Bulk Upload
            </button>
            <button onClick={onAdd} className="inline-flex items-center gap-2 rounded-xl bg-emerald-600 px-4 py-2.5 text-sm font-medium text-white shadow-sm transition-colors hover:bg-emerald-700">
              <i className="fa-solid fa-plus" /> Add Drive
            </button>
          </div>
        )}
      </div>
      <div className="grid grid-cols-1 gap-5 md:grid-cols-2 lg:grid-cols-3">
        {drives.data?.map((d) => {
          const left = daysUntil(d.deadline);
          const closing = left <= 3;
          return (
            <div key={d._id} className="card-hover group relative overflow-hidden border-[#DEE2E6] bg-[#F8F9FA] p-7">
              {tpo && (
                <button
                  className="absolute right-6 bottom-6 z-10 rounded-xl border border-rose-100 bg-rose-50 p-2.5 text-rose-600 opacity-0 shadow-lg transition-all group-hover:opacity-100 hover:bg-rose-600 hover:text-white"
                  aria-label="Delete drive"
                  onClick={() => window.confirm(`Delete the ${d.company} drive?`) && remove.mutate(d._id)}
                >
                  <i className="fa-solid fa-trash" />
                </button>
              )}
              <div className="mb-6 flex items-start justify-between">
                <div className="flex size-14 items-center justify-center rounded-2xl bg-gradient-to-br from-slate-800 to-black text-xl font-black text-white shadow-lg">{d.company[0]}</div>
                <span
                  className={`rounded-full border px-5 py-2 text-[10px] font-black tracking-[0.2em] uppercase shadow-sm backdrop-blur-sm ${closing ? 'border-orange-200 bg-orange-50 text-orange-600' : 'border-emerald-200 bg-emerald-100/50 text-emerald-800'}`}
                >
                  {closing ? (left <= 0 ? 'Last day' : `${left}d left`) : 'Open'}
                </span>
              </div>
              <h3 className="mb-1 text-2xl font-black tracking-tight text-slate-900 transition-colors group-hover:text-emerald-700">{d.company}</h3>
              <p className="mb-7 text-sm font-bold text-slate-500 italic underline decoration-emerald-500/30 decoration-2 underline-offset-4 opacity-80">"{d.role}"</p>
              <div className="mb-7 space-y-4 pl-1">
                <div className="flex items-center gap-4 text-sm">
                  <div className="flex size-10 items-center justify-center rounded-2xl border border-emerald-100/50 bg-emerald-50 text-emerald-600 shadow-inner">
                    <i className="fa-solid fa-indian-rupee-sign" />
                  </div>
                  <span className="text-lg font-black text-slate-800">{d.package}</span>
                </div>
                <div className="flex items-center gap-4 text-sm">
                  <div className="flex size-10 items-center justify-center rounded-2xl border border-slate-200/50 bg-slate-50 text-slate-400 shadow-inner">
                    <i className="fa-regular fa-calendar" />
                  </div>
                  <span className="font-bold text-slate-600">Closes {new Date(d.deadline).toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' })}</span>
                </div>
                {(d.location || d.eligibility) && (
                  <div className="flex items-center gap-4 text-sm">
                    <div className="flex size-10 items-center justify-center rounded-2xl border border-slate-200/50 bg-slate-50 text-slate-400 shadow-inner">
                      <i className="fa-solid fa-location-dot" />
                    </div>
                    <span className="font-bold text-slate-600">{[d.location, d.eligibility].filter(Boolean).join(' · ')}</span>
                  </div>
                )}
              </div>
              {tpo ? (
                <button onClick={() => setViewing(d)} className="w-full rounded-2xl bg-[#212529] py-4 text-sm font-black tracking-widest text-[#F8F9FA] uppercase shadow-xl transition-all hover:bg-[#343A40]">
                  {d.applicants} Applicant{d.applicants === 1 ? '' : 's'}
                </button>
              ) : user?.role !== 'student' ? (
                <div className="w-full rounded-2xl border border-slate-200 bg-slate-100/80 py-4 text-center text-[11px] font-black tracking-[0.25em] text-slate-500 uppercase backdrop-blur-sm">View only</div>
              ) : applied.has(d._id) ? (
                <div className="w-full rounded-2xl border border-emerald-200 bg-emerald-50 py-4 text-center text-sm font-black tracking-widest text-emerald-700 uppercase">✓ Applied</div>
              ) : (
                <button onClick={() => setApplying(d)} className="w-full rounded-2xl bg-[#212529] py-4 text-sm font-black tracking-widest text-[#F8F9FA] uppercase shadow-xl transition-all hover:bg-[#343A40] active:scale-[0.96]">
                  Submit Application
                </button>
              )}
            </div>
          );
        })}
      </div>
      {drives.data?.length === 0 && <p className="py-16 text-center text-slate-500">No open drives right now. New drives are posted by the placement office.</p>}

      {user?.role === 'student' && !!apps.data?.length && (
        <div className="mt-12 mb-8 border-t border-slate-200 pt-8">
          <div className="mb-6">
            <h2 className="text-xl font-semibold text-slate-800">Past Applied Jobs</h2>
            <p className="mt-1 text-sm text-slate-500">Track your application status and history</p>
          </div>
          <div className="grid grid-cols-1 gap-5 md:grid-cols-2 lg:grid-cols-3">
            {apps.data.map((a) => (
              <div key={a._id} className="card-hover group flex flex-col justify-between border border-[#DEE2E6] bg-[#F8F9FA] p-7 shadow-lg">
                <div>
                  <div className="mb-6 flex items-start justify-between">
                    <div className="flex size-12 items-center justify-center rounded-2xl bg-gradient-to-br from-slate-700 to-slate-900 text-lg font-black text-white">{a.company[0]}</div>
                    <span className={`rounded-full border px-4 py-1.5 text-[10px] font-black tracking-widest uppercase shadow-md ${appStatusClass(a.status)}`}>{a.status}</span>
                  </div>
                  <h3 className="mb-1 text-xl font-black tracking-tight text-slate-950 transition-colors group-hover:text-blue-700">{a.company}</h3>
                  <p className="mb-7 text-sm font-bold text-slate-500 italic">"{a.role}"</p>
                </div>
                <div className="flex items-center gap-2.5 border-t border-slate-100 py-3 text-[11px] font-black tracking-widest text-slate-400 uppercase">
                  <i className="fa-regular fa-clock" /> Applied {new Date(a.appliedAt).toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' })}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
      <ApplyModal drive={applying} onClose={() => setApplying(null)} />
      <ApplicantsModal drive={viewing} onClose={() => setViewing(null)} />
    </section>
  );
}

function useStats() {
  return useQuery({ queryKey: ['placement-stats'], queryFn: () => api.get<{ stats: PlacementStats | null }>('/placements/stats').then((r) => r.stats) });
}

function Offers({ onBulk }: { onBulk: () => void }) {
  const { user } = useAuth();
  const { data: s } = useStats();
  const max = Math.max(1, ...(s?.yearly.map((y) => y.offers) ?? [1]));
  const cards = [
    [`Total Offers ${s?.latestYear ?? ''}`, s?.offersThisYear ?? 0, 'Updated recently', 'text-emerald-600'],
    ['Highest Package', lpa(s?.highestPackage ?? 0), 'Current Year', 'text-slate-500'],
    ['Average Package', lpa(s?.averagePackage ?? 0), `${s?.totalOffers ?? 0} offers on record`, 'text-emerald-600'],
    [`Companies Visited ${s?.latestYear ?? ''}`, s?.companiesVisited ?? 0, 'Academic Year Data', 'text-slate-500'],
  ] as const;
  return (
    <section className="fade-in">
      <div className="mb-6 flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h2 className="text-xl font-semibold text-slate-800">Past Placement Offers</h2>
          <p className="mt-1 text-sm text-slate-500">Historical placement data and statistics</p>
        </div>
        {user?.role === 'tpo' && (
          <button onClick={onBulk} className="inline-flex items-center gap-2 rounded-xl bg-slate-800 px-4 py-2.5 text-sm font-medium text-white shadow-sm transition-colors hover:bg-slate-900">
            <i className="fa-solid fa-cloud-arrow-up" /> Bulk Upload Stats
          </button>
        )}
      </div>
      <div className="mb-8 grid grid-cols-2 gap-4 lg:grid-cols-4">
        {cards.map(([label, value, note, tone]) => (
          <div key={label} className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
            <p className="mb-1 text-sm text-slate-500">{label}</p>
            <p className="text-2xl font-bold text-slate-800">{value}</p>
            <p className={`mt-1 text-xs ${tone}`}>{note}</p>
          </div>
        ))}
      </div>
      <div className="mb-8 rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
        <h3 className="mb-6 text-lg font-semibold text-slate-800">Offers Per Year</h3>
        <div className="flex h-56 items-end justify-between gap-4 pt-8 pb-2">
          {s?.yearly.map((o) => (
            <div key={o.year} className="relative flex h-full flex-1 flex-col items-center justify-end gap-2">
              <div className="flex w-full max-w-[60px] items-end justify-center" style={{ height: '100%' }}>
                <div className="group relative w-full origin-bottom rounded-t-lg bg-gradient-to-t from-emerald-600 to-emerald-400 shadow-md transition-all duration-500 hover:scale-x-105 hover:from-emerald-500 hover:to-emerald-300" style={{ height: `${(o.offers / max) * 100}%` }}>
                  <div className="absolute -top-7 left-1/2 z-20 -translate-x-1/2 rounded bg-slate-800 px-2 py-0.5 text-[10px] font-bold whitespace-nowrap text-white opacity-0 shadow-sm transition-opacity group-hover:opacity-100">avg {lpa(o.average)}</div>
                  <span className="absolute -top-6 left-1/2 -translate-x-1/2 text-[10px] font-black text-slate-600 transition-opacity group-hover:opacity-0">{o.offers}</span>
                </div>
              </div>
              <span className="text-[10px] font-bold tracking-tighter text-slate-500 uppercase">{o.year}</span>
            </div>
          ))}
        </div>
      </div>
      <h3 className="mb-4 text-lg font-semibold text-slate-800">Recent Top Offers</h3>
      <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
        {s?.topCompanies.map((o) => (
          <div key={o.company} className="flex items-center justify-between rounded-xl border border-slate-100 bg-white p-4 shadow-sm">
            <div>
              <p className="font-bold text-slate-800">{o.company}</p>
              <p className="text-xs text-slate-500">
                {o.offers} offer{o.offers === 1 ? '' : 's'}
              </p>
            </div>
            <p className="font-bold text-emerald-600">{lpa(o.best)}</p>
          </div>
        ))}
      </div>
    </section>
  );
}

function Alumni({ onAdd, onBulk }: { onAdd: () => void; onBulk: () => void }) {
  const { user } = useAuth();
  const q = useQuery({ queryKey: ['alumni'], queryFn: () => api.get<{ alumni: Alumnus[] }>('/placements/alumni').then((r) => r.alumni) });
  return (
    <section className="fade-in">
      <div className="mb-6 flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h2 className="text-xl font-semibold text-slate-800">Notable Alumni</h2>
          <p className="mt-1 text-sm text-slate-500">Connect with successful graduates from our institution</p>
        </div>
        {user?.role === 'tpo' && (
          <div className="flex items-center gap-2">
            <button onClick={onBulk} className="inline-flex items-center gap-2 rounded-xl bg-slate-800 px-4 py-2.5 text-sm font-medium text-white shadow-sm hover:bg-slate-900">
              <i className="fa-solid fa-cloud-arrow-up" /> Bulk Upload
            </button>
            <button onClick={onAdd} className="inline-flex items-center gap-2 rounded-xl bg-emerald-600 px-4 py-2.5 text-sm font-medium text-white shadow-sm hover:bg-emerald-700">
              <i className="fa-solid fa-user-plus" /> Add Alumnus
            </button>
          </div>
        )}
      </div>
      <div className="grid grid-cols-1 gap-5 md:grid-cols-2 lg:grid-cols-3">
        {q.data?.map((p) => (
          <div key={p._id} className="card-hover rounded-2xl border border-slate-200 !bg-white p-6 shadow-sm">
            <div className="mb-4 flex items-center gap-4">
              <div className="flex size-16 items-center justify-center rounded-full bg-gradient-to-br from-slate-600 to-slate-700 text-xl font-semibold text-white">{initials(p.name)}</div>
              <div>
                <h3 className="font-semibold text-slate-800">{p.name}</h3>
                <p className="text-sm text-slate-500">Batch of {p.batch}</p>
              </div>
            </div>
            <div className="space-y-2">
              <div className="flex items-center gap-2 text-sm">
                <i className="fa-solid fa-building w-4 text-slate-400" />
                <span className="text-slate-700">{p.company}</span>
              </div>
              {p.position && (
                <div className="flex items-center gap-2 text-sm">
                  <i className="fa-solid fa-briefcase w-4 text-slate-400" />
                  <span className="text-slate-600">{p.position}</span>
                </div>
              )}
              {p.linkedin && (
                <a href={p.linkedin} target="_blank" rel="noreferrer" className="flex items-center gap-2 text-sm font-medium text-blue-600 hover:underline">
                  <i className="fa-solid fa-link w-4" /> LinkedIn
                </a>
              )}
            </div>
          </div>
        ))}
      </div>
    </section>
  );
}

function Statistics() {
  const { data: s } = useStats();
  if (!s) return <p className="py-16 text-center text-slate-500">No statistics yet.</p>;
  const ys = s.yearly;
  const maxY = Math.max(1, ...ys.map((y) => y.offers));
  const pts = ys.map((y, i) => [50 + ((i + 0.5) * 330) / Math.max(1, ys.length), 170 - (y.offers / maxY) * 140] as const);
  const total = s.branches.reduce((a, b) => a + b.count, 0) || 1;
  let offset = 0;
  const bandTotal = s.packageBands.reduce((a, b) => a + b.count, 0) || 1;
  return (
    <section className="fade-in">
      <div className="mb-6">
        <h2 className="text-xl font-semibold text-slate-800">Placement Statistics</h2>
        <p className="mt-1 text-sm text-slate-500">Visual insights into placement trends and distributions</p>
      </div>
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
          <h3 className="mb-6 text-lg font-semibold text-slate-800">Year-wise Placement Growth</h3>
          <svg viewBox="0 0 400 200" className="h-64 w-full">
            {[30, 65, 100, 135].map((y) => (
              <line key={y} x1="50" y1={y} x2="380" y2={y} stroke="#f1f5f9" strokeWidth="1" />
            ))}
            <line x1="50" y1="170" x2="380" y2="170" stroke="#e2e8f0" strokeWidth="1" />
            <polyline points={pts.map((p) => p.join(',')).join(' ')} fill="none" stroke="#10b981" strokeWidth="3" />
            {pts.map(([x, y], i) => (
              <g key={ys[i].year}>
                <circle cx={x} cy={y} r="4" fill="#10b981" />
                <text x={x} y={y - 10} textAnchor="middle" className="fill-slate-600 text-[10px] font-bold">
                  {ys[i].offers}
                </text>
                <text x={x} y="188" textAnchor="middle" className="fill-slate-500 text-[10px]">
                  {ys[i].year}
                </text>
              </g>
            ))}
          </svg>
          <div className="mt-4 flex items-center justify-center gap-2">
            <div className="size-3 rounded-full bg-emerald-500" />
            <span className="text-sm text-slate-600">Students Placed</span>
          </div>
        </div>
        <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
          <h3 className="mb-6 text-lg font-semibold text-slate-800">Branch-wise Distribution ({s.latestYear})</h3>
          <div className="flex flex-col items-center">
            <svg viewBox="0 0 200 200" className="size-52 -rotate-90">
              {s.branches.map((b, i) => {
                const dash = (b.count / total) * 502.6;
                const seg = <circle key={b.branch} cx="100" cy="100" r="80" fill="none" stroke={PIE[i % PIE.length]} strokeWidth="30" strokeDasharray={`${dash} 502.6`} strokeDashoffset={-offset} className="pie-segment" />;
                offset += dash;
                return seg;
              })}
              <g className="rotate-90" style={{ transformOrigin: '100px 100px' }}>
                <text x="100" y="98" textAnchor="middle" className="fill-slate-800 text-2xl font-bold">
                  {total}
                </text>
                <text x="100" y="116" textAnchor="middle" className="fill-slate-500 text-xs">
                  Total Placements
                </text>
              </g>
            </svg>
            <div className="mt-6 grid grid-cols-2 gap-x-8 gap-y-3">
              {s.branches.map((b, i) => (
                <div key={b.branch} className="flex items-center gap-2">
                  <div className="size-3 rounded-full" style={{ backgroundColor: PIE[i % PIE.length] }} />
                  <span className="text-sm text-slate-600">
                    {b.branch} <span className="text-slate-400">({Math.round((b.count / total) * 100)}%)</span>
                  </span>
                </div>
              ))}
            </div>
          </div>
        </div>
        <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm lg:col-span-2">
          <h3 className="mb-6 text-lg font-semibold text-slate-800">Package Distribution ({s.latestYear})</h3>
          <div className="space-y-4">
            {s.packageBands.map((b) => {
              const pct = Math.round((b.count / bandTotal) * 100);
              return (
                <div key={b.label} className="space-y-1">
                  <div className="flex justify-between text-[11px] font-black tracking-wider uppercase">
                    <span className="text-slate-500">{b.label}</span>
                    <span className="text-slate-800">
                      {pct}% · {b.count}
                    </span>
                  </div>
                  <div className="h-2 overflow-hidden rounded-full bg-slate-100">
                    <div className="h-full bg-emerald-500 transition-all duration-1000" style={{ width: `${pct}%` }} />
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </section>
  );
}

/** v1 Placement.html: drives, past offers, alumni and statistics in one tabbed page. */
export default function Placements() {
  const { user } = useAuth();
  const [tab, setTab] = useState<Tab>('drives');
  const [driveModal, setDriveModal] = useState(false);
  const [alumniModal, setAlumniModal] = useState(false);
  const [bulk, setBulk] = useState<'drives' | 'alumni' | 'offers' | null>(null);
  return (
    <div className="v1-placement tw">
      <header className="sticky top-0 z-50 border-b border-[#CED4DA] bg-[#F8F9FA]/90 shadow-md backdrop-blur-xl">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="flex h-16 items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="flex size-10 items-center justify-center rounded-xl bg-gradient-to-br from-emerald-500 to-teal-600 text-white">
                <i className="fa-solid fa-graduation-cap" />
              </div>
              <span className="text-xl font-semibold text-slate-800">OneCampus</span>
            </div>
            <div className="flex items-center gap-4">
              <Link to="/" className="flex items-center gap-2 rounded-lg bg-slate-100 px-4 py-2 text-sm font-medium text-slate-600 transition-colors hover:bg-slate-200 hover:text-slate-900">
                <i className="fa-solid fa-arrow-left" /> Home
              </Link>
              <Link to="/profile" title={user?.fullName} className="flex size-9 items-center justify-center rounded-full bg-gradient-to-br from-[#495057] to-[#212529] text-sm font-bold text-[#F8F9FA] shadow-inner">
                {initials(user?.fullName ?? '')}
              </Link>
            </div>
          </div>
        </div>
      </header>
      <main className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
        <div className="mb-8">
          <h1 className="mb-2 text-3xl font-bold text-slate-800">PLACEMENTS</h1>
          <p className="text-slate-500">{user?.role === 'tpo' ? 'Training & Placement Office · manage drives, alumni and statistics' : 'Your gateway to campus recruitment'}</p>
        </div>
        <nav className="mb-8 flex flex-wrap gap-1 rounded-2xl border border-[#CED4DA] bg-[#F8F9FA] p-1.5 shadow-lg">
          {TABS.map((t) => (
            <button
              key={t.key}
              onClick={() => setTab(t.key)}
              className={`min-w-fit flex-1 rounded-xl px-6 py-3 text-sm transition-all ${tab === t.key ? 'border-[#ADB5BD] bg-[#DEE2E6] font-bold text-[#212529]' : 'font-medium text-slate-600 hover:bg-slate-50 hover:text-slate-800'}`}
            >
              <span className="flex items-center justify-center gap-2">
                <i className={`fa-solid ${t.icon}`} /> {t.label}
              </span>
            </button>
          ))}
        </nav>
        {tab === 'drives' && <Drives onAdd={() => setDriveModal(true)} onBulk={() => setBulk('drives')} />}
        {tab === 'offers' && <Offers onBulk={() => setBulk('offers')} />}
        {tab === 'alumni' && <Alumni onAdd={() => setAlumniModal(true)} onBulk={() => setBulk('alumni')} />}
        {tab === 'statistics' && <Statistics />}
      </main>
      <DriveModal open={driveModal} onClose={() => setDriveModal(false)} />
      <AlumniModal open={alumniModal} onClose={() => setAlumniModal(false)} />
      <BulkModal type={bulk} onClose={() => setBulk(null)} />
    </div>
  );
}
