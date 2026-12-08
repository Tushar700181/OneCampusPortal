import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { toast } from 'sonner';
import { CafeHeader, CafeSidebar } from './CafeSidebar';
import { api } from '@/lib/api';
import type { Order } from '@/lib/types';
import '@/v1/cafe-orders.css';
import '@/v1/cafe-shared.css';

const STEPS = ['Pending', 'Accepted', 'Preparing', 'Ready', 'Delivered'] as const;
const ONGOING = new Set(['Pending', 'Accepted', 'Preparing', 'Ready']);

function RateModal({ order, onClose }: { order: Order; onClose: () => void }) {
  const [stars, setStars] = useState(5);
  const [comment, setComment] = useState('');
  const rate = useMutation({
    mutationFn: () => Promise.all(order.items.map((i) => api.post(`/cafe/items/${i.itemId}/rate`, { rating: stars, comment }))),
    onSuccess: () => {
      toast.success('Thanks for rating!');
      onClose();
    },
    onError: (e) => toast.error(e instanceof Error ? e.message : 'Could not save rating'),
  });
  return (
    <div className="campuseats-modal-overlay" onClick={(e) => e.target === e.currentTarget && onClose()}>
      <div className="campuseats-modal">
        <h2>Rate your order</h2>
        <p>
          {order.cafeName} · {order.items.map((i) => i.name).join(', ')}
        </p>
        <div className="stars-input">
          {[1, 2, 3, 4, 5].map((v) => (
            <i key={v} className={`${v <= stars ? 'fa-solid' : 'fa-regular'} fa-star`} onClick={() => setStars(v)} />
          ))}
        </div>
        <textarea rows={3} placeholder="Anything to tell the kitchen? (optional)" value={comment} onChange={(e) => setComment(e.target.value)} />
        <div className="actions">
          <button className="ghost" onClick={onClose}>
            Cancel
          </button>
          <button className="go" disabled={rate.isPending} onClick={() => rate.mutate()}>
            Submit
          </button>
        </div>
      </div>
    </div>
  );
}

function OrderCard({ o, ongoing, onRate }: { o: Order; ongoing: boolean; onRate: () => void }) {
  const qc = useQueryClient();
  const cancel = useMutation({
    mutationFn: () => api.patch(`/cafe/orders/${o._id}/status`, { status: 'Cancelled' }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['my-orders'] }),
    onError: (e) => toast.error(e instanceof Error ? e.message : 'Could not cancel'),
  });
  const d = new Date(o.createdAt);
  const step = STEPS.indexOf(o.status as (typeof STEPS)[number]);
  return (
    <div className={`order-card ${ongoing ? 'processing' : 'history'}`}>
      <div className="order-info">
        <div className="info-group">
          <strong>Order ID</strong>
          <div className="detail-row">#{o._id.slice(-6).toUpperCase()}</div>
          <div style={{ fontSize: '0.75rem', color: '#95a5a6', marginTop: 8 }}>
            {d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' })}, {d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
          </div>
        </div>
        <div className="info-group">
          <strong>Cafe</strong>
          <div className="detail-row" style={{ color: 'var(--primary-green)', fontWeight: 600 }}>
            {o.cafeName}
          </div>
          <div style={{ fontSize: '0.75rem', color: '#95a5a6', marginTop: 8 }}>{o.location || 'Dine-In'}</div>
        </div>
        <div className="info-group">
          <strong>Items</strong>
          <div style={{ maxHeight: 80, overflowY: 'auto' }}>
            {o.items.map((i) => (
              <div key={i.itemId} className="detail-row" style={{ fontSize: 13 }}>
                {i.name} <span style={{ color: '#95a5a6', fontSize: 11 }}>x{i.qty}</span>
              </div>
            ))}
          </div>
        </div>
        <div className="info-group">
          <strong>Payment</strong>
          <div className="detail-row" style={{ fontWeight: 700 }}>
            ₹{o.total}
          </div>
          <div style={{ fontSize: '0.75rem', color: '#95a5a6', marginTop: 8, textTransform: 'uppercase' }}>{o.paymentMethod}</div>
        </div>
        <div className="status-badge-container" style={{ textAlign: 'right' }}>
          <span className={`status-badge status-${o.status.toLowerCase()}`}>{o.status}</span>
        </div>
      </div>
      {ongoing && (
        <>
          <div className="order-progress">
            {STEPS.slice(0, 4).map((s, i) => (
              <div key={s} className={`step${i <= step ? ' done' : ''}`} />
            ))}
          </div>
          <div className="order-progress-labels">
            <span>Placed</span>
            <span>Accepted</span>
            <span>Preparing</span>
            <span>Ready</span>
          </div>
        </>
      )}
      {(o.status === 'Pending' || o.status === 'Delivered') && (
        <div className="card-actions">
          {o.status === 'Pending' && (
            <button className="danger" disabled={cancel.isPending} onClick={() => cancel.mutate()}>
              Cancel order
            </button>
          )}
          {o.status === 'Delivered' && (
            <button onClick={onRate}>
              <i className="fa-regular fa-star" /> Rate
            </button>
          )}
        </div>
      )}
    </div>
  );
}

/** v1 myorders.html, now live: the vendor's status changes arrive over Socket.IO. */
export default function MyOrders() {
  const [q, setQ] = useState('');
  const [rating, setRating] = useState<Order | null>(null);
  const { data, isLoading, refetch, isFetching } = useQuery({ queryKey: ['my-orders'], queryFn: () => api.get<{ orders: Order[] }>('/cafe/orders/mine').then((r) => r.orders) });
  const term = q.trim().toLowerCase();
  const orders = (data ?? []).filter((o) => !term || o.cafeName.toLowerCase().includes(term) || o._id.toLowerCase().includes(term) || o.items.some((i) => i.name.toLowerCase().includes(term)));
  const ongoing = orders.filter((o) => ONGOING.has(o.status));
  const past = orders.filter((o) => !ONGOING.has(o.status));

  return (
    <div className="v1-myorders">
      <div className="container">
        <CafeSidebar active="orders" />
        <main className="menu-content">
          <CafeHeader
            right={
              <div className="header-search">
                <i className="fa-solid fa-magnifying-glass" />
                <input type="text" placeholder="Search orders..." value={q} onChange={(e) => setQ(e.target.value)} />
                <button onClick={() => refetch()} style={{ background: 'none', border: 'none', cursor: 'pointer', color: 'var(--primary-green)', padding: '0 10px' }} aria-label="Refresh">
                  <i className={`fa-solid fa-rotate${isFetching ? ' fa-spin' : ''}`} />
                </button>
              </div>
            }
          />
          <h2 className="main-title">My Orders</h2>
          <section className="order-section">
            <h2 className="sub-heading">
              Ongoing Orders{' '}
              <span style={{ background: 'var(--primary-green)', color: 'white', padding: '2px 8px', borderRadius: 10, fontSize: '0.8rem', verticalAlign: 'middle' }}>{ongoing.length}</span>
            </h2>
            {isLoading ? (
              <p style={{ color: '#888', padding: 20 }}>Fetching active orders...</p>
            ) : ongoing.length ? (
              ongoing.map((o) => <OrderCard key={o._id} o={o} ongoing onRate={() => setRating(o)} />)
            ) : (
              <div className="empty-state">
                <i className="fa-solid fa-mug-hot" />
                <p>No active orders right now. Start ordering to see them here!</p>
              </div>
            )}
          </section>
          <section className="order-section">
            <h2 className="sub-heading">Order History</h2>
            {isLoading ? (
              <p style={{ color: '#888', padding: 20 }}>Fetching history...</p>
            ) : past.length ? (
              past.map((o) => <OrderCard key={o._id} o={o} ongoing={false} onRate={() => setRating(o)} />)
            ) : (
              <div className="empty-state">
                <i className="fa-solid fa-folder-open" />
                <p>Your order history is empty. Time to grab a bite?</p>
              </div>
            )}
          </section>
        </main>
      </div>
      {rating && <RateModal order={rating} onClose={() => setRating(null)} />}
    </div>
  );
}
