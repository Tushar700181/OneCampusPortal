import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useState, type FormEvent, type ReactNode } from 'react';
import { Link } from 'react-router';
import { toast } from 'sonner';
import { api } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import type { Leave } from '@/lib/types';
import { formatDate } from '@/lib/utils';
import '@/v1/leave.css';

const REASONS = ['Medical', 'Family Emergency', 'Personal Work', 'Festival/Holiday', 'Academic', 'Other'];
const REBATE_REASONS = ['Going Home', 'Medical Leave', 'Academic Trip', 'Internship', 'Other'];
const today = () => new Date().toISOString().slice(0, 10);
const nowTime = () => new Date().toTimeString().slice(0, 5);
const dayCount = (a?: string, b?: string) => (a && b && b >= a ? Math.round((+new Date(b) - +new Date(a)) / 86400000) + 1 : 0);

const statusClass = (s: string) =>
  ({ Approved: 'bg-emerald-100 text-emerald-700', Rejected: 'bg-rose-100 text-rose-700', Returned: 'bg-slate-200 text-slate-700' })[s] ?? 'bg-amber-100 text-amber-700';
const statusBorder = (s: string) => ({ Approved: 'border-emerald-500', Rejected: 'border-rose-500', Returned: 'border-slate-400' })[s] ?? 'border-amber-500';

function F({ label, req, children, className = '' }: { label: string; req?: boolean; children: ReactNode; className?: string }) {
  return (
    <div className={className}>
      <label className="mb-2 block text-sm font-semibold text-gray-600">
        {label} {req && <span className="text-red-500">*</span>}
      </label>
      {children}
    </div>
  );
}

const input = 'form-input w-full rounded-xl bg-gray-50 px-4 py-3';

/** v1 Leaveform.html: leave + mess rebate in one form, with the student's history below. */
export default function LeaveForm() {
  const { user } = useAuth();
  const qc = useQueryClient();
  const blank = () => ({
    semester: user?.semester ? String(user.semester) : '',
    branch: user?.branch ?? '',
    studentPhone: user?.phone ?? '',
    alternatePhone: '',
    parentName: '',
    parentContact: '',
    destination: user?.address ?? '',
    fromDate: today(),
    outTime: nowTime(),
    toDate: '',
    leaveType: '',
    reason: '',
    rebateReason: '',
    rebateFrom: today(),
    rebateTo: '',
  });
  const [f, setF] = useState<Record<string, string>>(blank);
  const set = (k: string) => (e: { target: { value: string } }) => setF((p) => ({ ...p, [k]: e.target.value }));
  const history = useQuery({ queryKey: ['my-leaves'], queryFn: () => api.get<{ leaves: Leave[] }>('/leaves/mine').then((r) => r.leaves) });
  const total = dayCount(f.rebateFrom, f.rebateTo);

  const submit = useMutation({
    mutationFn: () =>
      api.post('/leaves', {
        leaveType: f.leaveType || 'Other',
        reason: f.reason,
        fromDate: f.fromDate,
        toDate: f.toDate || f.fromDate,
        outTime: f.outTime,
        destination: f.destination || 'Home',
        parentContact: f.parentContact,
        parentName: f.parentName,
        studentPhone: f.studentPhone || undefined,
        alternatePhone: f.alternatePhone,
        semester: f.semester || undefined,
        branch: f.branch,
        messRebate: f.rebateReason && f.rebateTo ? { reason: f.rebateReason, from: f.rebateFrom, to: f.rebateTo } : undefined,
      }),
    onSuccess: () => {
      toast.success('Leave form submitted. The hostel office has been notified.');
      setF(blank());
      qc.invalidateQueries({ queryKey: ['my-leaves'] });
    },
    onError: (e) => toast.error(e instanceof Error ? e.message : 'Could not submit'),
  });
  const markReturned = useMutation({
    mutationFn: (id: string) => api.patch(`/leaves/${id}/return`),
    onSuccess: () => {
      toast.success('Welcome back! Marked as returned.');
      qc.invalidateQueries({ queryKey: ['my-leaves'] });
    },
  });

  const onSubmit = (e: FormEvent) => {
    e.preventDefault();
    submit.mutate();
  };
  const active = history.data?.some((l) => l.status === 'Pending' || (l.status === 'Approved' && !l.actualReturnDate));

  return (
    <div className="v1-leave tw min-h-screen bg-gradient-to-br from-slate-50 via-indigo-50 to-purple-50 px-4 py-8 md:px-8">
      <header className="mx-auto mb-8 max-w-4xl px-4 sm:px-6 lg:px-8">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="flex size-12 items-center justify-center rounded-xl bg-gradient-to-br from-indigo-500 to-purple-600 text-xl text-white shadow-lg">
              <i className="fa-regular fa-building" />
            </div>
            <div>
              <h1 className="text-2xl font-extrabold text-gray-800 md:text-3xl">OneCampus</h1>
              <p className="text-sm font-medium text-gray-500">Leave &amp; Mess Rebate Management</p>
            </div>
          </div>
          <div className="flex items-center gap-4">
            <div className={`status-badge flex items-center gap-2 rounded-full px-4 py-2 text-sm font-semibold ${active ? 'bg-amber-100 text-amber-700' : 'bg-emerald-100 text-emerald-700'}`}>
              <span className={`size-2 animate-pulse rounded-full ${active ? 'bg-amber-500' : 'bg-emerald-500'}`} /> {active ? 'On leave / pending' : 'Active'}
            </div>
            <Link to="/" className="flex items-center gap-2 rounded-full border border-slate-200 bg-white px-4 py-2 text-sm font-bold text-slate-600 shadow-sm transition-all hover:bg-slate-50">
              <i className="fa-solid fa-house text-xs" /> Home
            </Link>
          </div>
        </div>
      </header>

      <form onSubmit={onSubmit} className="card-shadow mx-auto mb-10 max-w-4xl rounded-3xl bg-white p-6 transition-shadow md:p-10">
        <section className="mb-10">
          <h2 className="section-title mb-6 text-lg font-bold text-gray-800">Student Details</h2>
          <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
            <F label="Name" req>
              <input className={input} readOnly value={user?.fullName ?? ''} />
            </F>
            <F label="Roll Number" req>
              <input className={input} readOnly value={user?.idNumber ?? ''} />
            </F>
            <F label="Department">
              <input className={input} readOnly value={user?.department ?? ''} />
            </F>
            <F label="Semester" req>
              <select required className={input} value={f.semester} onChange={set('semester')}>
                <option value="">Select Semester</option>
                {[1, 2, 3, 4, 5, 6, 7, 8].map((s) => (
                  <option key={s} value={s}>
                    {s}
                    {s === 1 ? 'st' : s === 2 ? 'nd' : s === 3 ? 'rd' : 'th'} Semester
                  </option>
                ))}
              </select>
            </F>
            <F label="Branch">
              <input className={input} placeholder="e.g., CSE, ECE, ME" value={f.branch} onChange={set('branch')} />
            </F>
            <F label="Room Number">
              <input className={input} readOnly value={user?.roomNo ? `${user.roomNo}${user.hostelName ? `, ${user.hostelName}` : ''}` : ''} />
            </F>
            <F label="Cell Number" req>
              <input required type="tel" className={input} placeholder="Student contact" value={f.studentPhone} onChange={set('studentPhone')} />
            </F>
            <F label="Alternate Number">
              <input type="tel" className={input} placeholder="Alternate number" value={f.alternatePhone} onChange={set('alternatePhone')} />
            </F>
            <F label="Parent Name">
              <input className={input} placeholder="Parent/Guardian name" value={f.parentName} onChange={set('parentName')} />
            </F>
            <F label="Parent Phone" req>
              <input required type="tel" className={input} placeholder="Parent contact" value={f.parentContact} onChange={set('parentContact')} />
            </F>
            <F label="Address / Destination" req className="md:col-span-2">
              <input required minLength={2} className={input} placeholder="Where you'll be staying" value={f.destination} onChange={set('destination')} />
            </F>
          </div>
        </section>

        <section className="mb-10">
          <h2 className="section-title mb-6 text-lg font-bold text-gray-800">Leave Details</h2>
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-4">
            <F label="Leaving Date" req>
              <input required type="date" min={today()} className={input} value={f.fromDate} onChange={(e) => setF((p) => ({ ...p, fromDate: e.target.value, rebateFrom: e.target.value }))} />
            </F>
            <F label="OUT Time" req>
              <input required type="time" className={input} value={f.outTime} onChange={set('outTime')} />
            </F>
            <F label="Expected Return Date">
              <input type="date" min={f.fromDate} className={input} value={f.toDate} onChange={(e) => setF((p) => ({ ...p, toDate: e.target.value, rebateTo: p.rebateTo || e.target.value }))} />
            </F>
            <F label="Reason for Leave" className="md:col-span-2 lg:col-span-1">
              <select required className={input} value={f.leaveType} onChange={set('leaveType')}>
                <option value="">Select Reason</option>
                {REASONS.map((r) => (
                  <option key={r}>{r}</option>
                ))}
              </select>
            </F>
            <F label="Details (optional)" className="md:col-span-2 lg:col-span-4">
              <input className={input} placeholder="Anything the warden should know" value={f.reason} onChange={set('reason')} />
            </F>
          </div>
        </section>

        <section className="mb-10">
          <h2 className="section-title mb-6 text-lg font-bold text-gray-800">Mess Rebate Details</h2>
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-4">
            <F label="Reason for Application">
              <select className={input} value={f.rebateReason} onChange={set('rebateReason')}>
                <option value="">No rebate</option>
                {REBATE_REASONS.map((r) => (
                  <option key={r}>{r}</option>
                ))}
              </select>
            </F>
            <F label="Absence From">
              <input type="date" className={input} value={f.rebateFrom} onChange={set('rebateFrom')} disabled={!f.rebateReason} />
            </F>
            <F label="Absence To">
              <input type="date" min={f.rebateFrom} className={input} value={f.rebateTo} onChange={set('rebateTo')} disabled={!f.rebateReason} />
            </F>
            <F label="Total Days">
              <input type="number" readOnly className={`${input} !bg-gray-100 font-bold text-indigo-600`} value={f.rebateReason ? total : 0} />
            </F>
          </div>
        </section>

        <div className="flex flex-wrap gap-4">
          <button type="submit" disabled={submit.isPending} className="btn-primary flex items-center gap-2 rounded-xl px-8 py-3 font-bold text-white shadow-lg disabled:opacity-60">
            <i className={`fa-solid ${submit.isPending ? 'fa-spinner fa-spin' : 'fa-paper-plane'}`} /> Submit Leave
          </button>
          <button type="button" onClick={() => setF(blank())} className="flex items-center gap-2 rounded-xl bg-gray-100 px-6 py-3 font-bold text-gray-700 transition-all hover:bg-gray-200">
            <i className="fa-solid fa-rotate-left" /> Clear Form
          </button>
        </div>
      </form>

      <section className="mx-auto max-w-4xl">
        <div className="mb-6 flex items-center justify-between">
          <h2 className="flex items-center gap-3 text-xl font-bold text-gray-800">
            <div className="flex size-10 items-center justify-center rounded-xl bg-indigo-100 text-indigo-600">
              <i className="fa-solid fa-clock-rotate-left" />
            </div>
            History of Past Forms
          </h2>
          <span className="rounded-full bg-gray-100 px-3 py-1 text-sm font-medium text-gray-500">{history.data?.length ?? 0} Records</span>
        </div>
        {history.data?.length ? (
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
            {history.data.map((h) => (
              <div key={h._id} className={`history-card rounded-2xl border-l-4 bg-white p-6 shadow-sm transition-all hover:shadow-md ${statusBorder(h.status)}`}>
                <div className="mb-4 flex items-start justify-between">
                  <span className="text-xs font-bold tracking-wider text-gray-400 uppercase">{formatDate(h.createdAt)}</span>
                  <span className={`rounded-full px-3 py-1 text-[10px] font-extrabold uppercase ${statusClass(h.status)}`}>{h.status}</span>
                </div>
                <h3 className="mb-1 font-bold text-gray-800">{h.leaveType}</h3>
                <p className="mb-3 text-sm text-gray-500">
                  {formatDate(h.fromDate)} → {formatDate(h.toDate)} · {h.destination}
                </p>
                {h.messRebate && (
                  <p className="mb-2 text-xs font-semibold text-indigo-600">
                    <i className="fa-solid fa-utensils" /> Mess rebate: {h.messRebate.days} day{h.messRebate.days === 1 ? '' : 's'} ({h.messRebate.reason})
                  </p>
                )}
                {h.adminComment && <p className="rounded-lg bg-gray-50 p-2 text-xs text-gray-600 italic">“{h.adminComment}”</p>}
                {h.status === 'Approved' && (
                  <button onClick={() => markReturned.mutate(h._id)} className="mt-4 w-full rounded-xl bg-gradient-to-br from-emerald-500 to-emerald-600 py-2 text-sm font-bold text-white transition-all hover:-translate-y-0.5">
                    <i className="fa-solid fa-person-walking-arrow-loop-left" /> I'm back on campus
                  </button>
                )}
                {h.status === 'Returned' && h.actualReturnDate && <p className="mt-3 text-xs font-semibold text-slate-500">Returned on {formatDate(h.actualReturnDate)}</p>}
              </div>
            ))}
          </div>
        ) : (
          <div className="rounded-3xl bg-white/60 py-16 text-center">
            <div className="mx-auto mb-4 flex size-16 items-center justify-center rounded-full bg-gray-100 text-2xl text-gray-400">
              <i className="fa-regular fa-folder-open" />
            </div>
            <h3 className="mb-2 text-lg font-bold text-gray-700">No Records Yet</h3>
            <p className="text-gray-500">Submit a leave form to see your history here</p>
          </div>
        )}
      </section>
    </div>
  );
}
