import { useMutation, useQuery } from '@tanstack/react-query';
import { ChefHat, GraduationCap, MessageSquareWarning, Plane, Users } from 'lucide-react';
import { useState } from 'react';
import { toast } from 'sonner';
import { Button, Card, Field, PageHeader, Select, Skeleton, StatCard } from '@/components/ui';
import { api } from '@/lib/api';
import { useUser } from '@/lib/auth';

interface Overview {
  counts: { students: number; faculty: number; vendors: number; openComplaints: number; pendingLeaves: number };
  bySemester: { department: string; semester: number; students: number }[];
}

function Promote({ data }: { data: Overview['bySemester'] }) {
  const departments = [...new Set(data.map((d) => d.department))];
  const [department, setDepartment] = useState(departments[0] ?? 'CSE');
  const [semester, setSemester] = useState(1);
  const count = data.find((d) => d.department === department && d.semester === semester)?.students ?? 0;
  const m = useMutation({
    mutationFn: () => api.post<{ message: string; csv?: string }>('/admin/promote', { department, semester, confirm: true }),
    onSuccess: (r) => {
      toast.success(r.message);
      if (r.csv) {
        const a = document.createElement('a');
        a.href = URL.createObjectURL(new Blob([r.csv], { type: 'text/csv' }));
        a.download = `graduates-${department}-${new Date().toISOString().slice(0, 10)}.csv`;
        a.click();
      }
    },
    onError: (e) => toast.error(e.message),
  });
  return (
    <Card className="p-5">
      <h2 className="font-semibold">Semester promotion</h2>
      <p className="mt-1 mb-4 text-sm text-slate-500">Move a whole batch to the next semester. Semester 8 students are graduated: their accounts are archived and you get a CSV record.</p>
      <div className="grid gap-3 sm:grid-cols-3">
        <Field label="Department">
          <Select value={department} onChange={(e) => setDepartment(e.target.value)}>
            {departments.map((d) => (
              <option key={d}>{d}</option>
            ))}
          </Select>
        </Field>
        <Field label="Current semester">
          <Select value={semester} onChange={(e) => setSemester(Number(e.target.value))}>
            {[1, 2, 3, 4, 5, 6, 7, 8].map((s) => (
              <option key={s} value={s}>
                {s}
              </option>
            ))}
          </Select>
        </Field>
        <div className="flex items-end">
          <Button
            className="w-full"
            variant={semester === 8 ? 'danger' : 'primary'}
            disabled={count === 0}
            loading={m.isPending}
            onClick={() => confirm(semester === 8 ? `Graduate ${count} ${department} students? Their logins will be disabled.` : `Promote ${count} ${department} students to semester ${semester + 1}?`) && m.mutate()}
          >
            {semester === 8 ? `Graduate ${count}` : `Promote ${count}`}
          </Button>
        </div>
      </div>
    </Card>
  );
}

export default function Admin() {
  const user = useUser();
  const q = useQuery({ queryKey: ['admin-overview'], queryFn: () => api.get<Overview>('/admin/overview') });
  const c = q.data?.counts;
  return (
    <>
      <PageHeader title="Administration" description={`${user.department} office · ${user.position ?? ''}`} />
      <div className="mb-6 grid grid-cols-2 gap-4 lg:grid-cols-5">
        <StatCard label="Students" value={c?.students ?? '–'} icon={<GraduationCap className="size-5" />} />
        <StatCard label="Faculty" value={c?.faculty ?? '–'} icon={<Users className="size-5" />} tone="violet" />
        <StatCard label="Cafes" value={c?.vendors ?? '–'} icon={<ChefHat className="size-5" />} tone="amber" />
        <StatCard label="Open complaints" value={c?.openComplaints ?? '–'} icon={<MessageSquareWarning className="size-5" />} tone="red" />
        <StatCard label="Leaves pending" value={c?.pendingLeaves ?? '–'} icon={<Plane className="size-5" />} tone="blue" />
      </div>
      {q.isLoading && <Skeleton className="h-60" />}
      {q.data && (
        <div className="grid gap-6 lg:grid-cols-2">
          <Card className="p-5">
            <h2 className="mb-4 font-semibold">Students by semester</h2>
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="text-left text-slate-500">
                    <th className="pb-2 font-medium">Dept</th>
                    {[1, 2, 3, 4, 5, 6, 7, 8].map((s) => (
                      <th key={s} className="pb-2 text-center font-medium">
                        S{s}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {[...new Set(q.data.bySemester.map((b) => b.department))].map((d) => (
                    <tr key={d} className="border-t border-slate-100 dark:border-slate-800">
                      <td className="py-2 font-medium">{d}</td>
                      {[1, 2, 3, 4, 5, 6, 7, 8].map((s) => (
                        <td key={s} className="py-2 text-center text-slate-600 dark:text-slate-300">
                          {q.data.bySemester.find((b) => b.department === d && b.semester === s)?.students ?? '·'}
                        </td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </Card>
          {user.department === 'Academic' ? <Promote data={q.data.bySemester} /> : <Card className="p-5 text-sm text-slate-500">Semester promotion and timetables are managed by the Academic office.</Card>}
        </div>
      )}
    </>
  );
}
