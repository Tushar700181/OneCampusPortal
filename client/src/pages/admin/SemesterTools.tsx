import { useMutation, useQuery } from '@tanstack/react-query';
import { useState } from 'react';
import { Link } from 'react-router';
import { toast } from 'sonner';
import { api } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import '@/v1/admin-grid.css';

interface Overview {
  counts: { students: number; faculty: number; vendors: number; openComplaints: number; pendingLeaves: number };
  bySemester: { department: string; semester: number; students: number }[];
}
const SEMS = [1, 2, 3, 4, 5, 6, 7, 8];

/** Academic office tools that v1 did by hand: batch promotion and graduation. Styled like the Admin Grid. */
export default function SemesterTools() {
  const { user } = useAuth();
  const q = useQuery({ queryKey: ['admin-overview'], queryFn: () => api.get<Overview>('/admin/overview') });
  const rows = q.data?.bySemester ?? [];
  const departments = [...new Set(rows.map((d) => d.department))];
  const [department, setDepartment] = useState('');
  const [semester, setSemester] = useState(1);
  const dept = department || departments[0] || 'CSE';
  const count = rows.find((d) => d.department === dept && d.semester === semester)?.students ?? 0;
  const academic = user?.department === 'Academic';
  const m = useMutation({
    mutationFn: () => api.post<{ message: string; csv?: string }>('/admin/promote', { department: dept, semester, confirm: true }),
    onSuccess: (r) => {
      toast.success(r.message);
      q.refetch();
      if (r.csv) {
        const a = document.createElement('a');
        a.href = URL.createObjectURL(new Blob([r.csv], { type: 'text/csv' }));
        a.download = `graduates-${dept}-${new Date().toISOString().slice(0, 10)}.csv`;
        a.click();
      }
    },
    onError: (e) => toast.error(e.message),
  });
  const c = q.data?.counts;
  const stats = [
    ['Students', c?.students, 'fa-user-graduate'],
    ['Faculty', c?.faculty, 'fa-chalkboard-user'],
    ['Cafes', c?.vendors, 'fa-store'],
    ['Open complaints', c?.openComplaints, 'fa-triangle-exclamation'],
    ['Leaves pending', c?.pendingLeaves, 'fa-plane-departure'],
  ] as const;

  return (
    <div className="v1-admingrid tw">
      <div className="header">
        <div style={{ display: 'flex', alignItems: 'center', gap: '2rem' }}>
          <h1>OneCampus</h1>
          <Link to="/" className="hdr-link">
            <i className="fas fa-home" /> Home
          </Link>
          {academic && (
            <Link to="/faculty/admin" className="hdr-link teal">
              <i className="fas fa-table" /> Timetables
            </Link>
          )}
        </div>
        <span className="badge">
          <i className="fas fa-shield-alt" /> &nbsp;{user?.department} Admin
        </span>
      </div>
      <div style={{ maxWidth: 1100, margin: '0 auto', padding: '2rem 1.5rem', fontFamily: 'Inter, sans-serif' }}>
        <div className="grid grid-cols-2 gap-4 md:grid-cols-5">
          {stats.map(([label, value, icon]) => (
            <div key={label} className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
              <i className={`fas ${icon} text-teal-500`} />
              <p className="mt-3 text-2xl font-extrabold text-slate-900">{value ?? '–'}</p>
              <p className="text-xs font-semibold tracking-wide text-slate-500 uppercase">{label}</p>
            </div>
          ))}
        </div>
        <div className="mt-6 grid gap-6 lg:grid-cols-2">
          <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
            <h2 className="mb-4 font-bold text-slate-900">Students by semester</h2>
            <table className="w-full text-sm">
              <thead>
                <tr className="text-left text-slate-500">
                  <th className="pb-2">Dept</th>
                  {SEMS.map((s) => (
                    <th key={s} className="pb-2 text-center">
                      S{s}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {departments.map((d) => (
                  <tr key={d} className="border-t border-slate-100">
                    <td className="py-2 font-semibold">{d}</td>
                    {SEMS.map((s) => (
                      <td key={s} className="py-2 text-center text-slate-600">
                        {rows.find((b) => b.department === d && b.semester === s)?.students ?? '·'}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
            <h2 className="font-bold text-slate-900">Semester promotion</h2>
            {academic ? (
              <>
                <p className="mt-1 mb-4 text-sm text-slate-500">Move a whole batch to the next semester. Semester 8 students graduate: their accounts are archived and you get a CSV record.</p>
                <div className="grid gap-3 sm:grid-cols-3">
                  <select className="rounded-lg border border-slate-300 px-3 py-2" value={dept} onChange={(e) => setDepartment(e.target.value)}>
                    {departments.map((d) => (
                      <option key={d}>{d}</option>
                    ))}
                  </select>
                  <select className="rounded-lg border border-slate-300 px-3 py-2" value={semester} onChange={(e) => setSemester(Number(e.target.value))}>
                    {SEMS.map((s) => (
                      <option key={s} value={s}>
                        Semester {s}
                      </option>
                    ))}
                  </select>
                  <button
                    className={`rounded-lg px-4 py-2 font-bold disabled:opacity-50 ${semester === 8 ? 'bg-red-500 text-white' : 'bg-slate-900 text-teal-300'}`}
                    disabled={!count || m.isPending}
                    onClick={() => window.confirm(semester === 8 ? `Graduate ${count} ${dept} students? Their logins will be disabled.` : `Promote ${count} ${dept} students to semester ${semester + 1}?`) && m.mutate()}
                  >
                    {semester === 8 ? `Graduate ${count}` : `Promote ${count}`}
                  </button>
                </div>
              </>
            ) : (
              <p className="mt-2 text-sm text-slate-500">Semester promotion and timetables are managed by the Academic office.</p>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
