import { useMutation, useQuery } from '@tanstack/react-query';
import { Save, Trash2 } from 'lucide-react';
import { useEffect, useState } from 'react';
import { toast } from 'sonner';
import { TimetableGrid } from '@/components/faculty';
import { Button, Card, EmptyState, Field, Input, Modal, PageHeader, Select, Skeleton } from '@/components/ui';
import { api } from '@/lib/api';
import { useUser } from '@/lib/auth';
import type { FacultyCard, Period, Slot } from '@/lib/types';

export default function TimetableEditor() {
  const user = useUser();
  const faculty = useQuery({ queryKey: ['faculty'], queryFn: () => api.get<{ faculty: FacultyCard[] }>('/faculty').then((r) => r.faculty) });
  const [facultyId, setFacultyId] = useState('');
  const [slots, setSlots] = useState<Slot[]>([]);
  const [dirty, setDirty] = useState(false);
  const [editing, setEditing] = useState<Slot | null>(null);

  useEffect(() => {
    if (!facultyId && faculty.data?.[0]) setFacultyId(faculty.data[0]._id);
  }, [faculty.data, facultyId]);

  const tt = useQuery({
    queryKey: ['admin-tt', facultyId],
    enabled: !!facultyId && user.department === 'Academic',
    queryFn: () => api.get<{ slots: Slot[]; periods: Period[] }>(`/admin/timetable/${facultyId}`),
  });
  useEffect(() => {
    if (tt.data) {
      setSlots(tt.data.slots);
      setDirty(false);
    }
  }, [tt.data]);

  const save = useMutation({
    mutationFn: () => api.put<{ message: string }>('/admin/timetable', { facultyId, slots: slots.map(({ day, period, subject, type, location }) => ({ day, period, subject, type, location })) }),
    onSuccess: (r) => {
      toast.success(r.message);
      setDirty(false);
    },
    onError: (e) => toast.error('Not saved', { description: e.message }),
  });

  if (user.department !== 'Academic') return <EmptyState title="Academic office only" description="Timetables are maintained by the Academic office." />;

  const upsert = (s: Slot) => {
    setSlots((prev) => [...prev.filter((x) => !(x.day === s.day && x.period === s.period)), s]);
    setDirty(true);
    setEditing(null);
  };
  const removeSlot = (s: Slot) => {
    setSlots((prev) => prev.filter((x) => !(x.day === s.day && x.period === s.period)));
    setDirty(true);
    setEditing(null);
  };

  return (
    <>
      <PageHeader
        title="Timetables"
        description="Click any cell to add or edit a class. Saving checks for room clashes with every other faculty member."
        actions={
          <Button disabled={!dirty} loading={save.isPending} onClick={() => save.mutate()}>
            <Save className="size-4" /> Save changes
          </Button>
        }
      />
      <Card className="p-5">
        <Field label="Faculty member" className="mb-5 max-w-sm">
          <Select
            value={facultyId}
            onChange={(e) => {
              if (dirty && !confirm('Discard unsaved changes?')) return;
              setFacultyId(e.target.value);
            }}
          >
            {faculty.data?.map((f) => (
              <option key={f._id} value={f._id}>
                {f.fullName}
              </option>
            ))}
          </Select>
        </Field>
        {tt.isLoading || !tt.data ? <Skeleton className="h-80" /> : <TimetableGrid periods={tt.data.periods} slots={slots} freeLabel="+ Add" onCell={(day, period, slot) => setEditing(slot ?? { day, period, subject: '', type: 'class', location: '' })} />}
        {dirty && <p className="mt-3 text-sm text-amber-600">You have unsaved changes.</p>}
      </Card>
      <Modal open={!!editing} onClose={() => setEditing(null)} title={editing ? `${editing.day} · ${editing.period}` : ''}>
        {editing && (
          <form
            onSubmit={(e) => {
              e.preventDefault();
              upsert(editing);
            }}
            className="grid grid-cols-2 gap-4"
          >
            <Field label="Subject" className="col-span-2">
              <Input autoFocus value={editing.subject} onChange={(e) => setEditing({ ...editing, subject: e.target.value })} />
            </Field>
            <Field label="Type">
              <Select value={editing.type} onChange={(e) => setEditing({ ...editing, type: e.target.value as Slot['type'] })}>
                <option value="class">Class</option>
                <option value="lab">Lab</option>
                <option value="meeting">Meeting</option>
              </Select>
            </Field>
            <Field label="Room">
              <Input value={editing.location} onChange={(e) => setEditing({ ...editing, location: e.target.value.toUpperCase() })} placeholder="CS101" />
            </Field>
            <div className="col-span-2 flex gap-2">
              <Button type="submit" className="flex-1">
                Apply
              </Button>
              {slots.some((s) => s.day === editing.day && s.period === editing.period) && (
                <Button type="button" variant="secondary" className="text-rose-600" onClick={() => removeSlot(editing)}>
                  <Trash2 className="size-4" /> Clear slot
                </Button>
              )}
            </div>
          </form>
        )}
      </Modal>
    </>
  );
}
