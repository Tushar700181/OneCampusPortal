import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Clock, IndianRupee, MapPin, Phone, ShoppingBag, TrendingUp } from 'lucide-react';
import { toast } from 'sonner';
import { Badge, Button, Card, ErrorState, PageHeader, Skeleton, StatCard, statusTone } from '@/components/ui';
import { api } from '@/lib/api';
import { useUser } from '@/lib/auth';
import type { Order, OrderStatus } from '@/lib/types';
import { rupees, timeAgo } from '@/lib/utils';

const COLUMNS: { status: OrderStatus; title: string; next?: OrderStatus; action?: string }[] = [
  { status: 'Pending', title: 'New', next: 'Accepted', action: 'Accept' },
  { status: 'Accepted', title: 'Accepted', next: 'Preparing', action: 'Start cooking' },
  { status: 'Preparing', title: 'Cooking', next: 'Ready', action: 'Mark ready' },
  { status: 'Ready', title: 'Ready', next: 'Delivered', action: 'Handed over' },
];

interface Stats {
  today: { orders: number; revenue: number };
  active: number;
  topItems: { name: string; qty: number }[];
}

export default function Board() {
  const user = useUser();
  const qc = useQueryClient();
  const orders = useQuery({ queryKey: ['vendor-orders'], queryFn: () => api.get<{ orders: Order[] }>('/cafe/orders/vendor').then((r) => r.orders), refetchInterval: 60_000 });
  const stats = useQuery({ queryKey: ['vendor-stats'], queryFn: () => api.get<Stats>('/cafe/vendor/stats') });

  const move = useMutation({
    mutationFn: ({ id, status }: { id: string; status: OrderStatus }) => api.patch(`/cafe/orders/${id}/status`, { status }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['vendor-orders'] });
      qc.invalidateQueries({ queryKey: ['vendor-stats'] });
    },
    onError: (e) => toast.error(e.message),
  });

  return (
    <>
      <PageHeader title={`${user.cafeName} · Live orders`} description="New orders pop in automatically. Move them along as you go; students see every step." />
      <div className="mb-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard label="Orders today" value={stats.data?.today.orders ?? '–'} icon={<ShoppingBag className="size-5" />} />
        <StatCard label="Revenue today" value={stats.data ? rupees(stats.data.today.revenue) : '–'} icon={<IndianRupee className="size-5" />} tone="green" />
        <StatCard label="In the kitchen" value={stats.data?.active ?? '–'} icon={<Clock className="size-5" />} tone="amber" />
        <StatCard label="Best seller" value={<span className="text-lg">{stats.data?.topItems[0]?.name ?? '–'}</span>} hint={stats.data?.topItems[0] ? `${stats.data.topItems[0].qty} sold` : undefined} icon={<TrendingUp className="size-5" />} tone="violet" />
      </div>
      {orders.isError && <ErrorState error={orders.error} onRetry={() => orders.refetch()} />}
      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
        {COLUMNS.map((col) => {
          const list = (orders.data ?? []).filter((o) => o.status === col.status).sort((a, b) => +new Date(a.createdAt) - +new Date(b.createdAt));
          return (
            <section key={col.status} className="rounded-2xl bg-slate-100/70 p-3 dark:bg-slate-900/60">
              <header className="mb-3 flex items-center justify-between px-1">
                <h2 className="text-sm font-semibold">{col.title}</h2>
                <Badge tone={statusTone[col.status]}>{list.length}</Badge>
              </header>
              <div className="space-y-3">
                {orders.isLoading && <Skeleton className="h-32" />}
                {list.map((o) => (
                  <Card key={o._id} className="animate-slide-up p-4">
                    <div className="flex items-center justify-between">
                      <p className="text-sm font-semibold">{o.studentName}</p>
                      <span className="text-xs text-slate-400">{timeAgo(o.createdAt)}</span>
                    </div>
                    <ul className="mt-2 space-y-0.5 text-sm text-slate-600 dark:text-slate-300">
                      {o.items.map((i) => (
                        <li key={i.itemId}>
                          <span className="font-medium">{i.qty}×</span> {i.name}
                        </li>
                      ))}
                    </ul>
                    <div className="mt-3 space-y-1 text-xs text-slate-500">
                      {o.location && (
                        <p className="flex items-center gap-1.5">
                          <MapPin className="size-3.5" /> {o.location}
                        </p>
                      )}
                      {o.phone && (
                        <p className="flex items-center gap-1.5">
                          <Phone className="size-3.5" /> {o.phone}
                        </p>
                      )}
                    </div>
                    <div className="mt-3 flex items-center justify-between border-t border-slate-100 pt-3 dark:border-slate-800">
                      <span className="text-sm font-semibold">
                        {rupees(o.total)} <span className="text-xs font-normal text-slate-400 uppercase">{o.paymentMethod}</span>
                      </span>
                      <div className="flex gap-1">
                        {(o.status === 'Pending' || o.status === 'Accepted') && (
                          <Button size="sm" variant="ghost" className="text-rose-600" onClick={() => move.mutate({ id: o._id, status: 'Cancelled' })}>
                            Reject
                          </Button>
                        )}
                        <Button size="sm" loading={move.isPending && move.variables?.id === o._id} onClick={() => move.mutate({ id: o._id, status: col.next! })}>
                          {col.action}
                        </Button>
                      </div>
                    </div>
                  </Card>
                ))}
                {orders.data && list.length === 0 && <p className="px-1 py-6 text-center text-xs text-slate-400">Nothing here</p>}
              </div>
            </section>
          );
        })}
      </div>
    </>
  );
}
