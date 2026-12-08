import { useQuery } from '@tanstack/react-query';
import { DoorOpen, Search, Users } from 'lucide-react';
import { useState } from 'react';
import { Link } from 'react-router';
import { AvailabilityBadge, availabilityLine } from '@/components/faculty';
import { Avatar, Card, EmptyState, ErrorState, Input, PageHeader, Skeleton, Tabs } from '@/components/ui';
import { api, fileUrl } from '@/lib/api';
import type { Clock, FacultyCard } from '@/lib/types';

export default function Directory() {
  const [query, setQuery] = useState('');
  const [filter, setFilter] = useState<'all' | 'free'>('all');
  const q = useQuery({
    queryKey: ['faculty'],
    queryFn: () => api.get<{ faculty: FacultyCard[]; clock: Clock }>('/faculty'),
    refetchInterval: 60_000,
  });
  const list = (q.data?.faculty ?? []).filter(
    (f) => (filter === 'all' || f.availability.status === 'Available') && `${f.fullName} ${f.focusAreas} ${f.department}`.toLowerCase().includes(query.toLowerCase()),
  );
  const free = q.data?.faculty.filter((f) => f.availability.status === 'Available').length ?? 0;

  return (
    <>
      <PageHeader title="Faculty" description={q.data ? `Live status as of ${q.data.clock.day} ${q.data.clock.hhmm}. Refreshes every minute.` : 'Live availability from timetables and status updates.'} />
      <div className="mb-6 flex flex-col gap-3 sm:flex-row sm:items-center">
        <div className="relative flex-1">
          <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-slate-400" />
          <Input className="pl-9" placeholder="Search by name or research area" value={query} onChange={(e) => setQuery(e.target.value)} />
        </div>
        <Tabs
          value={filter}
          onChange={setFilter}
          tabs={[
            { value: 'all', label: 'Everyone', count: q.data?.faculty.length },
            { value: 'free', label: 'Free now', count: free },
          ]}
        />
      </div>
      {q.isError && <ErrorState error={q.error} onRetry={() => q.refetch()} />}
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
        {q.isLoading && [0, 1, 2, 3, 4, 5].map((i) => <Skeleton key={i} className="h-40" />)}
        {list.map((f) => (
          <Link key={f._id} to={`/app/faculty/${f._id}`}>
            <Card className="h-full p-5 transition hover:-translate-y-0.5 hover:shadow-md">
              <div className="flex items-start gap-3">
                <Avatar name={f.fullName} src={fileUrl(f.avatarUrl)} />
                <div className="min-w-0 flex-1">
                  <p className="truncate font-medium">{f.fullName}</p>
                  <p className="truncate text-xs text-slate-500">
                    {f.designation} · {f.department}
                  </p>
                </div>
                <AvailabilityBadge a={f.availability} />
              </div>
              <p className="mt-4 line-clamp-1 text-sm text-slate-600 dark:text-slate-300">{availabilityLine(f.availability) || ' '}</p>
              <div className="mt-3 flex items-center justify-between text-xs text-slate-500">
                <span className="line-clamp-1">{f.focusAreas}</span>
                {f.cabin && (
                  <span className="flex shrink-0 items-center gap-1">
                    <DoorOpen className="size-3.5" /> {f.cabin}
                  </span>
                )}
              </div>
            </Card>
          </Link>
        ))}
      </div>
      {q.data && list.length === 0 && <EmptyState icon={<Users />} title="No one matches" description={filter === 'free' ? 'Nobody is free right now. Check back after this period.' : 'Try a different search.'} />}
    </>
  );
}
