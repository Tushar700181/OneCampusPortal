import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { ReceiptText } from 'lucide-react';
import { Link } from 'react-router';
import { toast } from 'sonner';
import { OrderProgress } from '@/components/OrderProgress';
import { Badge, Button, Card, EmptyState, ErrorState, PageHeader, Skeleton, statusTone } from '@/components/ui';
import { api } from '@/lib/api';
import type { Order } from '@/lib/types';
import { formatDateTime, rupees } from '@/lib/utils';

const ACTIVE = ['Pending', 'Accepted', 'Preparing', 'Ready'];

export default function Orders() {
  const qc = useQueryClient();
  const q = useQuery({ queryKey: ['my-orders'], queryFn: () => api.get<{ orders: Order[] }>('/cafe/orders/mine').then((r) => r.orders) });
  const cancel = useMutation({
    mutationFn: (id: string) => api.patch(`/cafe/orders/${id}/status`, { status: 'Cancelled' }),
    onSuccess: () => {
      toast.success('Order cancelled');
      qc.invalidateQueries({ queryKey: ['my-orders'] });
    },
    onError: (e) => toast.error(e.message),
  });

  const active = q.data?.filter((o) => ACTIVE.includes(o.status)) ?? [];
  const past = q.data?.filter((o) => !ACTIVE.includes(o.status)) ?? [];

  return (
    <>
      <PageHeader title="My orders" description="Status updates arrive live. No need to refresh." actions={<Link to="/app/cafe"><Button>Order food</Button></Link>} />
      {q.isError && <ErrorState error={q.error} onRetry={() => q.refetch()} />}
      {q.isLoading && <Skeleton className="h-40" />}

      {active.length > 0 && (
        <section className="mb-10 space-y-4">
          <h2 className="text-sm font-semibold tracking-wide text-slate-500 uppercase">In progress</h2>
          {active.map((o) => (
            <Card key={o._id} className="p-5">
              <div className="mb-5 flex flex-wrap items-start justify-between gap-3">
                <div>
                  <p className="font-semibold">{o.cafeName}</p>
                  <p className="text-sm text-slate-500">
                    {o.items.map((i) => `${i.qty}× ${i.name}`).join(', ')} · {rupees(o.total)}
                  </p>
                </div>
                {o.status === 'Pending' && (
                  <Button variant="ghost" size="sm" className="text-rose-600" loading={cancel.isPending && cancel.variables === o._id} onClick={() => cancel.mutate(o._id)}>
                    Cancel
                  </Button>
                )}
              </div>
              <OrderProgress status={o.status} />
            </Card>
          ))}
        </section>
      )}

      <section className="space-y-3">
        <h2 className="text-sm font-semibold tracking-wide text-slate-500 uppercase">History</h2>
        {q.data && past.length === 0 && <EmptyState icon={<ReceiptText />} title="No past orders" description="Your delivered and cancelled orders show up here." />}
        <Card className="divide-y divide-slate-100 dark:divide-slate-800">
          {past.map((o) => (
            <div key={o._id} className="flex flex-wrap items-center gap-3 p-4">
              <div className="min-w-0 flex-1">
                <p className="text-sm font-medium">{o.cafeName}</p>
                <p className="truncate text-xs text-slate-500">{o.items.map((i) => `${i.qty}× ${i.name}`).join(', ')}</p>
              </div>
              <p className="text-xs text-slate-500">{formatDateTime(o.createdAt)}</p>
              <Badge tone={statusTone[o.status]}>{o.status}</Badge>
              <p className="w-16 text-right text-sm font-semibold">{rupees(o.total)}</p>
            </div>
          ))}
        </Card>
      </section>
    </>
  );
}
