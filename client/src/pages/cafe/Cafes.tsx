import { useQuery } from '@tanstack/react-query';
import { Star, Store } from 'lucide-react';
import { Link } from 'react-router';
import { EmptyState, ErrorState, PageHeader, Skeleton } from '@/components/ui';
import { api } from '@/lib/api';
import type { Cafe } from '@/lib/types';

export default function Cafes() {
  const q = useQuery({ queryKey: ['cafes'], queryFn: () => api.get<{ cafes: Cafe[] }>('/cafe/cafes').then((r) => r.cafes) });
  return (
    <>
      <PageHeader title="Order food" description="Pick a cafe. Your order goes straight to their kitchen screen." />
      {q.isError && <ErrorState error={q.error} onRetry={() => q.refetch()} />}
      <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
        {q.isLoading && [0, 1, 2].map((i) => <Skeleton key={i} className="h-64" />)}
        {q.data?.map((c) => (
          <Link key={c.name} to={`/app/cafe/${encodeURIComponent(c.name)}`} className="group card overflow-hidden transition hover:-translate-y-0.5 hover:shadow-lg">
            <div className="relative h-40 overflow-hidden bg-gradient-to-br from-amber-100 to-orange-200 dark:from-amber-900/40 dark:to-orange-900/40">
              {c.image && <img src={c.image} alt="" className="size-full object-cover transition duration-500 group-hover:scale-105" />}
              <div className="absolute inset-0 bg-gradient-to-t from-black/50 to-transparent" />
              <p className="absolute bottom-3 left-4 text-lg font-semibold text-white">{c.name}</p>
            </div>
            <div className="flex items-center justify-between p-4 text-sm text-slate-500">
              <span>{c.items} items</span>
              {c.rating ? (
                <span className="flex items-center gap-1 font-medium text-amber-600">
                  <Star className="size-4 fill-current" /> {c.rating}
                </span>
              ) : (
                <span>No ratings yet</span>
              )}
            </div>
          </Link>
        ))}
      </div>
      {q.data?.length === 0 && <EmptyState icon={<Store />} title="No cafes yet" description="Cafes appear here once a vendor signs up." />}
    </>
  );
}
