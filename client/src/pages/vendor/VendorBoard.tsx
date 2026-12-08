import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Link } from 'react-router';
import { toast } from 'sonner';
import { VendorShell } from './VendorShell';
import { api } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import type { Order, OrderStatus } from '@/lib/types';

const NEXT: Partial<Record<OrderStatus, { to: OrderStatus; label: string }>> = {
  Pending: { to: 'Accepted', label: 'Accept' },
  Accepted: { to: 'Preparing', label: 'Preparing' },
  Preparing: { to: 'Ready', label: 'Ready' },
  Ready: { to: 'Delivered', label: 'Done' },
};
const ONGOING: OrderStatus[] = ['Pending', 'Accepted', 'Preparing', 'Ready'];

interface Stats {
  today: { orders: number; revenue: number };
  active: number;
  topItems: { name: string; qty: number }[];
}

function Row({ o, ongoing }: { o: Order; ongoing: boolean }) {
  const qc = useQueryClient();
  const move = useMutation({
    mutationFn: (status: OrderStatus) => api.patch(`/cafe/orders/${o._id}/status`, { status }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['vendor-orders'] });
      qc.invalidateQueries({ queryKey: ['vendor-stats'] });
    },
    onError: (e) => toast.error(e instanceof Error ? e.message : 'Could not update'),
  });
  const next = NEXT[o.status];
  return (
    <div className={`order-row ${ongoing ? 'ongoing-row' : 'completed-row'}`}>
      <span className="col-time">{new Date(o.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</span>
      <span className="col-id">#{o._id.slice(-4)}</span>
      <span className="col-items">
        {o.items.map((i) => `${i.name} (${i.qty})`).join(', ')}
        <br />
        <small style={{ color: '#999' }}>{o.studentName}</small>
      </span>
      <span className="col-qty">{o.items.reduce((s, i) => s + i.qty, 0)}</span>
      <span className="col-loc">{o.location || 'Dine-In'}</span>
      <span className="col-phone">{o.phone || '-'}</span>
      <span className="col-bill">₹{o.total}</span>
      <span className="col-pay" style={{ textTransform: 'uppercase' }}>
        {o.paymentMethod}
      </span>
      <div className="col-status" style={{ display: 'flex', gap: 6, justifyContent: 'flex-end', alignItems: 'center' }}>
        {ongoing && next ? (
          <>
            {o.status !== 'Pending' && <span className="status-pill">{o.status}</span>}
            <button className="status-btn process" disabled={move.isPending} onClick={() => move.mutate(next.to)}>
              {next.label}
            </button>
            {(o.status === 'Pending' || o.status === 'Accepted') && (
              <button className="status-btn reject" title="Cancel order" disabled={move.isPending} onClick={() => move.mutate('Cancelled')}>
                <i className="fa-solid fa-xmark" />
              </button>
            )}
          </>
        ) : (
          <span className="status-text" style={o.status === 'Cancelled' ? { color: '#ff4d4d' } : undefined}>
            {o.status === 'Delivered' ? 'Completed' : o.status}
          </span>
        )}
      </div>
    </div>
  );
}

/** v1 hotel_view.html: live order board for a cafe vendor. */
export default function VendorBoard() {
  const { user } = useAuth();
  const orders = useQuery({ queryKey: ['vendor-orders'], queryFn: () => api.get<{ orders: Order[] }>('/cafe/orders/vendor').then((r) => r.orders), refetchInterval: 30_000 });
  const stats = useQuery({ queryKey: ['vendor-stats'], queryFn: () => api.get<Stats>('/cafe/vendor/stats') });
  const all = orders.data ?? [];
  const ongoing = all.filter((o) => ONGOING.includes(o.status)).sort((a, b) => +new Date(a.createdAt) - +new Date(b.createdAt));
  const done = all.filter((o) => !ONGOING.includes(o.status));
  const completed = done.filter((o) => o.status === 'Delivered');

  return (
    <VendorShell active="orders">
      <div className="hotel-layout">
        <div className="left-panel">
          <h2>Quick Actions</h2>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 15 }}>
            <Link to="/vendor/menu" className="status-btn process" style={{ textDecoration: 'none', textAlign: 'center', display: 'block', padding: 15, fontSize: '1rem' }}>
              <i className="fa-solid fa-utensils" /> Manage Menu
            </Link>
            <div style={{ background: '#f9f9f9', padding: 20, borderRadius: 12, border: '1px dashed #ccc', textAlign: 'center' }}>
              <p style={{ color: '#666', fontSize: '0.9rem' }}>Keep your menu updated to attract more students!</p>
            </div>
            <div className="today-box">
              <h3>Today</h3>
              <div className="today-row">
                <span>Orders</span>
                <b>{stats.data?.today.orders ?? 0}</b>
              </div>
              <div className="today-row">
                <span>Revenue</span>
                <b>₹{stats.data?.today.revenue ?? 0}</b>
              </div>
              {!!stats.data?.topItems.length && (
                <>
                  <h3 style={{ marginTop: 14 }}>Best sellers</h3>
                  {stats.data.topItems.slice(0, 4).map((t) => (
                    <div className="today-row" key={t.name}>
                      <span>{t.name}</span>
                      <b>{t.qty}</b>
                    </div>
                  ))}
                </>
              )}
            </div>
          </div>
        </div>

        <div className="right-panel">
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 20 }}>
            <h2>Orders - {user?.cafeName}</h2>
            <button onClick={() => orders.refetch()} style={{ background: 'none', border: '1px solid #ccc', padding: '5px 10px', borderRadius: 5, cursor: 'pointer' }}>
              <i className={`fa-solid fa-sync${orders.isFetching ? ' fa-spin' : ''}`} /> Refresh
            </button>
          </div>
          <div className="orders-container">
            <div className="orders-header">
              <span className="col-time">Time</span>
              <span className="col-id">Order ID</span>
              <span className="col-items">Items</span>
              <span className="col-qty">Qty</span>
              <span className="col-loc">Loc</span>
              <span className="col-phone">Phone</span>
              <span className="col-bill">Bill</span>
              <span className="col-pay">Pay</span>
              <span className="col-status">Status</span>
            </div>
            <h3 className="order-section-title">
              Ongoing <span className="badge green">{ongoing.length}</span>
            </h3>
            <div className="orders-list ongoing">
              {ongoing.map((o) => (
                <Row key={o._id} o={o} ongoing />
              ))}
              {!ongoing.length && <p className="list-empty">No live orders. New ones pop up here instantly.</p>}
            </div>
            <h3 className="order-section-title">
              Completed <span className="badge gray">{done.length}</span>
            </h3>
            <div className="orders-list completed">
              {done.map((o) => (
                <Row key={o._id} o={o} ongoing={false} />
              ))}
            </div>
          </div>
        </div>
      </div>
      <footer className="hotel-footer">
        <div className="footer-stat">
          <span>Total Orders Completed:</span>
          <span className="val">{completed.length}</span>
        </div>
        <div className="footer-stat">
          <span>Sales Amount:</span>
          <span className="val">₹{completed.reduce((s, o) => s + o.total, 0)}</span>
        </div>
      </footer>
    </VendorShell>
  );
}
