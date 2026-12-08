import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { Link } from 'react-router';
import { toast } from 'sonner';
import { api } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import type { Leave } from '@/lib/types';
import { formatDate, initials } from '@/lib/utils';
import { useLogout } from '@/v1/common';
import '@/v1/leave.css';

const badge = (s: string) =>
  ({ Approved: 'bg-emerald-100 text-emerald-700', Rejected: 'bg-rose-100 text-rose-700', Returned: 'bg-slate-200 text-slate-600' })[s] ?? 'bg-amber-100 text-amber-700';

/** v1 LeaveAdmin.html: hostel office approves; Academic and Mess offices get read-only access. */
export default function LeaveAdmin() {
  const { user } = useAuth();
  const logout = useLogout();
  const qc = useQueryClient();
  const [open, setOpen] = useState<Leave | null>(null);
  const [comment, setComment] = useState('');
  const [filter, setFilter] = useState<'all' | 'Pending' | 'rebate'>('all');
  const q = useQuery({ queryKey: ['all-leaves'], queryFn: () => api.get<{ leaves: Leave[]; onLeaveNow: number }>('/leaves/all') });
  const isHostel = user?.department === 'Hostel';
  const leaves = q.data?.leaves ?? [];
  const today = new Date().toDateString();
  const shown = leaves.filter((l) => (filter === 'all' ? true : filter === 'Pending' ? l.status === 'Pending' : !!l.messRebate));

  const decide = useMutation({
    mutationFn: (status: 'Approved' | 'Rejected') => api.patch(`/leaves/${open!._id}/status`, { status, adminComment: comment || undefined }),
    onSuccess: (_r, status) => {
      toast.success(`Application ${status.toLowerCase()}`);
      setOpen(null);
      setComment('');
      qc.invalidateQueries({ queryKey: ['all-leaves'] });
    },
    onError: (e) => toast.error(e instanceof Error ? e.message : 'Could not update'),
  });

  const history = open ? leaves.filter((l) => l.idNumber === open.idNumber && l._id !== open._id) : [];
  const detail = (k: string, v?: string | number | null) =>
    v ? (
      <div className="flex justify-between gap-4 text-sm">
        <span className="font-medium text-slate-500">{k}</span>
        <span className="text-right font-semibold text-slate-800">{v}</span>
      </div>
    ) : null;

  return (
    <div className="v1-leave tw min-h-screen bg-slate-50">
      <div className="flex">
        <aside className="fixed hidden h-screen w-64 flex-col bg-slate-900 p-6 text-white md:flex">
          <div className="mb-10 flex items-center gap-2 text-2xl font-bold">
            <div className="size-8 rounded-lg bg-indigo-500" />
            OneCampus
          </div>
          <nav className="space-y-4">
            <a className="flex items-center gap-3 rounded-xl bg-indigo-600 p-3">
              <i className="fa-regular fa-clipboard" /> Leave Requests
            </a>
            <Link to="/complaints/admin" className="flex items-center gap-3 rounded-xl p-3 transition-colors hover:bg-slate-800">
              <i className="fa-regular fa-comment-dots" /> Complaints
            </Link>
            <Link to="/" className="flex items-center gap-3 rounded-xl p-3 transition-colors hover:bg-slate-800">
              <i className="fa-solid fa-house" /> Home
            </Link>
          </nav>
          <button onClick={logout} className="mt-auto flex items-center gap-3 rounded-xl p-3 text-left text-rose-300 transition-colors hover:bg-slate-800">
            <i className="fa-solid fa-right-from-bracket" /> Logout
          </button>
        </aside>

        <main className="flex-1 p-6 md:ml-64 md:p-8">
          <header className="mb-8 flex items-center justify-between">
            <div>
              <h1 className="text-2xl font-bold text-slate-800">{isHostel ? 'Leave Administration' : 'Leave Records Viewer'}</h1>
              <p className="text-slate-500">{isHostel ? 'Review and manage student leave applications' : `Read-only access for ${user?.department} Admin`}</p>
            </div>
            <div className="flex items-center gap-4">
              <span className="hidden font-medium text-slate-700 sm:inline">{user?.fullName}</span>
              <div className="flex size-10 items-center justify-center rounded-full bg-slate-200 font-bold text-slate-600">{initials(user?.fullName ?? 'A')}</div>
            </div>
          </header>

          <div className="mb-8 grid grid-cols-1 gap-6 md:grid-cols-4">
            {[
              ['Pending Approvals', leaves.filter((l) => l.status === 'Pending').length, 'text-orange-500'],
              ['Approved Today', leaves.filter((l) => l.status === 'Approved' && new Date(l.fromDate).toDateString() === today).length, 'text-emerald-500'],
              ['On Leave Now', q.data?.onLeaveNow ?? 0, 'text-indigo-500'],
              ['Total Processed', leaves.filter((l) => l.status !== 'Pending').length, 'text-slate-800'],
            ].map(([label, n, tone]) => (
              <div key={label} className="rounded-2xl border border-slate-100 bg-white p-6 shadow-sm">
                <p className="text-sm font-medium text-slate-500">{label}</p>
                <h3 className={`text-3xl font-bold ${tone}`}>{n}</h3>
              </div>
            ))}
          </div>

          <div className="overflow-hidden rounded-2xl border border-slate-100 bg-white shadow-sm">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 p-6">
              <h2 className="font-bold text-slate-800">Recent Applications</h2>
              <div className="flex items-center gap-2">
                {(
                  [
                    ['all', 'All'],
                    ['Pending', 'Pending'],
                    ['rebate', 'Mess rebate'],
                  ] as const
                ).map(([k, label]) => (
                  <button key={k} onClick={() => setFilter(k)} className={`rounded-lg px-3 py-1.5 text-xs font-bold ${filter === k ? 'bg-indigo-600 text-white' : 'bg-slate-100 text-slate-600 hover:bg-slate-200'}`}>
                    {label}
                  </button>
                ))}
                <button onClick={() => q.refetch()} className="rounded-lg p-2 text-slate-500 transition-colors hover:bg-slate-50" aria-label="Refresh">
                  <i className={`fa-solid fa-rotate${q.isFetching ? ' fa-spin' : ''}`} />
                </button>
              </div>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left">
                <thead className="bg-slate-50 text-sm text-slate-500 uppercase">
                  <tr>
                    <th className="px-6 py-4 font-semibold">Student</th>
                    <th className="px-6 py-4 font-semibold">Roll No</th>
                    <th className="px-6 py-4 font-semibold">Dates</th>
                    <th className="px-6 py-4 font-semibold">Reason</th>
                    <th className="px-6 py-4 font-semibold">Status</th>
                    <th className="px-6 py-4 text-right font-semibold">{isHostel ? 'Action' : 'Details'}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {shown.map((l) => (
                    <tr key={l._id} className="transition-colors hover:bg-slate-50/60">
                      <td className="px-6 py-4">
                        <p className="font-semibold text-slate-800">{l.studentName}</p>
                        <p className="text-xs text-slate-400">
                          {l.roomNo} {l.hostelName}
                        </p>
                      </td>
                      <td className="px-6 py-4 text-sm text-slate-600">{l.idNumber}</td>
                      <td className="px-6 py-4 text-sm text-slate-600">
                        {formatDate(l.fromDate)} → {formatDate(l.toDate)}
                        {l.messRebate && <span className="ml-2 rounded bg-indigo-50 px-1.5 py-0.5 text-[10px] font-bold text-indigo-600">REBATE {l.messRebate.days}d</span>}
                      </td>
                      <td className="px-6 py-4 text-sm text-slate-600">{l.leaveType}</td>
                      <td className="px-6 py-4">
                        <span className={`rounded-full px-3 py-1 text-[10px] font-extrabold uppercase ${badge(l.status)}`}>{l.status}</span>
                      </td>
                      <td className="px-6 py-4 text-right">
                        <button onClick={() => setOpen(l)} className="rounded-lg bg-indigo-50 px-4 py-2 text-sm font-bold text-indigo-600 transition-colors hover:bg-indigo-100">
                          {isHostel && l.status === 'Pending' ? 'Review' : 'View'}
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
              {!q.isLoading && !shown.length && <p className="p-10 text-center text-slate-400">No applications here.</p>}
            </div>
          </div>
        </main>
      </div>

      {open && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4" onClick={(e) => e.target === e.currentTarget && setOpen(null)}>
          <div className="flex max-h-[90vh] w-full max-w-4xl flex-col overflow-hidden rounded-3xl bg-white shadow-2xl">
            <div className="flex items-center justify-between border-b border-slate-100 p-6">
              <h3 className="text-xl font-bold text-slate-800">{isHostel && open.status === 'Pending' ? 'Review Leave Application' : 'View Leave Details'}</h3>
              <button onClick={() => setOpen(null)} className="text-2xl text-slate-400 hover:text-slate-600">
                &times;
              </button>
            </div>
            <div className="flex-1 overflow-auto p-8">
              <div className="grid grid-cols-1 gap-8 md:grid-cols-2">
                <div>
                  <h4 className="mb-4 flex items-center gap-2 font-bold text-slate-800">
                    <span className="h-4 w-1 rounded bg-indigo-500" /> Current Request
                  </h4>
                  <div className="space-y-3 rounded-2xl bg-slate-50 p-6">
                    {detail('Student', open.studentName)}
                    {detail('Roll No', open.idNumber)}
                    {detail('Room', [open.roomNo, open.hostelName].filter(Boolean).join(', '))}
                    {detail('Semester', open.semester)}
                    {detail('Reason', open.leaveType)}
                    {detail('Details', open.reason)}
                    {detail('Leaving', `${formatDate(open.fromDate)}${open.outTime ? ` at ${open.outTime}` : ''}`)}
                    {detail('Returning', formatDate(open.toDate))}
                    {detail('Destination', open.destination)}
                    {detail('Student phone', open.studentPhone)}
                    {detail('Parent', [open.parentName, open.parentContact].filter(Boolean).join(' · '))}
                    {open.messRebate && detail('Mess rebate', `${open.messRebate.days} days · ${open.messRebate.reason} (${formatDate(open.messRebate.from)} → ${formatDate(open.messRebate.to)})`)}
                    {detail('Remarks', open.adminComment)}
                  </div>
                  {isHostel && open.status === 'Pending' && (
                    <div className="mt-6">
                      <label className="mb-2 block text-sm font-bold text-slate-700">Admin Remarks</label>
                      <textarea
                        className="w-full rounded-xl border border-slate-200 px-4 py-3 transition-all outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500"
                        rows={3}
                        placeholder="Add a reason for approval/rejection..."
                        value={comment}
                        onChange={(e) => setComment(e.target.value)}
                      />
                    </div>
                  )}
                </div>
                <div>
                  <h4 className="mb-4 flex items-center gap-2 font-bold text-slate-800">
                    <span className="h-4 w-1 rounded bg-orange-500" /> Candidate History
                  </h4>
                  <div className="max-h-[400px] space-y-3 overflow-auto pr-2">
                    {history.length ? (
                      history.map((h) => (
                        <div key={h._id} className="rounded-xl border border-slate-100 p-4">
                          <div className="flex items-center justify-between">
                            <span className="text-sm font-bold text-slate-700">{h.leaveType}</span>
                            <span className={`rounded-full px-2 py-0.5 text-[10px] font-extrabold uppercase ${badge(h.status)}`}>{h.status}</span>
                          </div>
                          <p className="mt-1 text-xs text-slate-500">
                            {formatDate(h.fromDate)} → {formatDate(h.toDate)} · {h.destination}
                          </p>
                        </div>
                      ))
                    ) : (
                      <p className="text-sm text-slate-400">No earlier applications.</p>
                    )}
                  </div>
                </div>
              </div>
            </div>
            {isHostel && open.status === 'Pending' && (
              <div className="flex justify-end gap-4 border-t border-slate-100 bg-slate-50 p-6">
                <button disabled={decide.isPending} onClick={() => decide.mutate('Rejected')} className="rounded-xl border border-slate-200 bg-white px-8 py-3 font-bold text-rose-600 transition-all hover:border-rose-200 hover:bg-rose-50">
                  Reject Application
                </button>
                <button disabled={decide.isPending} onClick={() => decide.mutate('Approved')} className="rounded-xl bg-indigo-600 px-8 py-3 font-bold text-white shadow-lg shadow-indigo-200 transition-all hover:-translate-y-0.5">
                  Approve Application
                </button>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
