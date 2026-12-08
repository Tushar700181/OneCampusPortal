import { useMutation, useQuery } from '@tanstack/react-query';
import { ArrowLeft, DoorOpen, Mail } from 'lucide-react';
import { useState } from 'react';
import { Link, useParams } from 'react-router';
import { toast } from 'sonner';
import { AvailabilityBadge, availabilityLine, TimetableGrid } from '@/components/faculty';
import { Avatar, Button, Card, ErrorState, Field, Loading, Modal, Textarea } from '@/components/ui';
import { api, fileUrl } from '@/lib/api';
import { useUser } from '@/lib/auth';
import type { Availability, FacultyCard, Period, Slot } from '@/lib/types';

interface Data {
  faculty: Omit<FacultyCard, 'availability'>;
  periods: Period[];
  slots: Slot[];
  hidden: boolean;
  availability: Availability;
}

export default function FacultyProfile() {
  const { id } = useParams();
  const user = useUser();
  const [pick, setPick] = useState<{ day: string; period: string } | null>(null);
  const [reason, setReason] = useState('');
  const q = useQuery({ queryKey: ['faculty', id], queryFn: () => api.get<Data>(`/faculty/${id}/timetable`) });
  const today = new Date().toLocaleDateString('en-US', { weekday: 'short' });

  const book = useMutation({
    mutationFn: () => api.post('/faculty/appointments', { facultyId: id, ...pick, reason }),
    onSuccess: () => {
      toast.success('Request sent', { description: 'You’ll be notified when they respond.' });
      setPick(null);
      setReason('');
    },
    onError: (e) => toast.error(e.message),
  });

  if (q.isLoading) return <Loading />;
  if (q.isError) return <ErrorState error={q.error} onRetry={() => q.refetch()} />;
  const { faculty: f, periods, slots, hidden, availability } = q.data!;
  const canBook = user.role === 'student' && !hidden;

  return (
    <>
      <Link to="/app/faculty" className="mb-4 inline-flex items-center gap-1 text-sm text-slate-500 hover:text-slate-800 dark:hover:text-slate-200">
        <ArrowLeft className="size-4" /> All faculty
      </Link>
      <Card className="mb-6 p-6">
        <div className="flex flex-col gap-5 sm:flex-row sm:items-center">
          <Avatar name={f.fullName} src={fileUrl(f.avatarUrl)} size="lg" />
          <div className="flex-1">
            <h1 className="text-2xl font-semibold tracking-tight">{f.fullName}</h1>
            <p className="text-slate-500">
              {f.designation} · {f.department}
            </p>
            <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-sm text-slate-600 dark:text-slate-300">
              {f.cabin && (
                <span className="flex items-center gap-1.5">
                  <DoorOpen className="size-4" /> Cabin {f.cabin}
                </span>
              )}
              <a href={`mailto:${f.email}`} className="flex items-center gap-1.5 hover:text-brand-600">
                <Mail className="size-4" /> {f.email}
              </a>
            </div>
            {f.focusAreas && <p className="mt-2 text-sm text-slate-500">Research: {f.focusAreas}</p>}
          </div>
          <div className="text-left sm:text-right">
            <AvailabilityBadge a={availability} />
            <p className="mt-1 text-sm text-slate-500">{availabilityLine(availability)}</p>
          </div>
        </div>
      </Card>

      <Card className="p-5">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
          <h2 className="font-semibold">Weekly timetable</h2>
          {canBook && <p className="text-sm text-slate-500">Tap a free slot to request a meeting.</p>}
        </div>
        {hidden ? (
          <p className="py-10 text-center text-sm text-slate-500">This faculty member keeps their timetable private.</p>
        ) : (
          <TimetableGrid
            periods={periods}
            slots={slots}
            today={today}
            freeLabel={canBook ? 'Free · book' : 'Free'}
            onCell={canBook ? (day, period, slot) => (slot ? toast.info('They’re teaching then. Pick a free slot.') : setPick({ day, period })) : undefined}
          />
        )}
      </Card>

      <Modal open={!!pick} onClose={() => setPick(null)} title={`Meet ${f.fullName}`}>
        <p className="mb-4 text-sm text-slate-500">
          {pick?.day}, {pick?.period} ({periods.find((p) => p.period === pick?.period)?.start_time}–{periods.find((p) => p.period === pick?.period)?.end_time}) at cabin {f.cabin || 'TBD'}
        </p>
        <Field label="What’s it about?">
          <Textarea value={reason} onChange={(e) => setReason(e.target.value)} placeholder="e.g. Discuss my project proposal" />
        </Field>
        <Button className="mt-4 w-full" disabled={reason.trim().length < 5} loading={book.isPending} onClick={() => book.mutate()}>
          Send request
        </Button>
      </Modal>
    </>
  );
}
