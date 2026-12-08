import { useQueries, useQuery } from '@tanstack/react-query';
import { useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router';
import { toast } from 'sonner';
import { CafeHeader, CafeSidebar } from './CafeSidebar';
import { api } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { useCart } from '@/lib/cart';
import type { Cafe, MenuItem } from '@/lib/types';
import '@/v1/cafe-menu.css';
import '@/v1/cafe-shared.css';

const FALLBACK = '/assets/cafe/placeholder.svg';

function FoodCard({ item, fav, onFav }: { item: MenuItem; fav: boolean; onFav: () => void }) {
  const { add } = useCart();
  const [added, setAdded] = useState(false);
  const rating = item.totalRatings ? item.averageRating : 0;
  return (
    <div className="food-card">
      <div className="card-top">
        <img src={item.image || FALLBACK} alt={item.name} onError={(e) => (e.currentTarget.src = FALLBACK)} />
        <i className={`${fav ? 'fa-solid active' : 'fa-regular'} fa-heart`} onClick={onFav} role="button" aria-label={fav ? 'Remove from favourites' : 'Add to favourites'} />
      </div>
      <h3>{item.name}</h3>
      <p className="description">
        {item.veg === undefined ? '' : item.veg ? '🟢 Veg · ' : '🔴 Non-veg · '}Freshly prepared at {item.cafeName}
      </p>
      <div className="card-footer">
        <div className="rating">
          <div className="stars">
            {[1, 2, 3, 4, 5].map((v) => (
              <i key={v} className={`${v <= Math.round(rating) ? 'fa-solid' : 'fa-regular'} fa-star`} style={{ cursor: 'default' }} />
            ))}
          </div>
          <span className="avg-val">{rating ? rating.toFixed(1) : 'New'}</span>
        </div>
        <span className="price">₹{item.price}</span>
      </div>
      <button
        className="add-btn"
        disabled={!item.available}
        style={!item.available ? { background: '#ccc', cursor: 'not-allowed' } : added ? { background: '#51cf66' } : undefined}
        onClick={() => {
          add(item);
          setAdded(true);
          window.setTimeout(() => setAdded(false), 1000);
        }}
      >
        {!item.available ? 'Sold out today' : added ? 'Added! ✓' : 'Add to cart'}
      </button>
    </div>
  );
}

function OrderPanel({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { user } = useAuth();
  const cart = useCart();
  const navigate = useNavigate();
  const primary = user?.roomNo && user?.hostelName ? `${user.roomNo}, ${user.hostelName}` : user?.address || 'Main gate pickup';
  const options = [{ value: primary, label: `${primary} (Primary)` }, ...(user?.savedLocations ?? []).map((l) => ({ value: l.address, label: `${l.address} (${l.label})` }))];
  const location = cart.deliveryLocation && options.some((o) => o.value === cart.deliveryLocation) ? cart.deliveryLocation : primary;

  return (
    <aside className={`order-panel${open ? '' : ' collapsed-panel'}`} id="orderPanel">
      <div className="order-panel-inner">
        <div className="order-header">
          <h2>My Order</h2>
          <button className="close-btn" onClick={onClose} aria-label="Hide order panel">
            <i className="fa-solid fa-xmark" />
          </button>
        </div>
        <div className={`order-type-toggle${cart.orderType === 'delivery' ? ' delivery-active' : ''}`} id="order-type-toggle">
          <div className="toggle-slider" />
          <button className={cart.orderType === 'dine' ? 'active' : ''} onClick={() => cart.setOrderType('dine')}>
            Dine In
          </button>
          <button className={cart.orderType === 'delivery' ? 'active' : ''} onClick={() => cart.setOrderType('delivery')}>
            Delivery
          </button>
        </div>
        <div className="delivery-extra">
          <div id="delivery-extra-content">
            <label>Deliver to:</label>
            <select value={location} onChange={(e) => cart.setDeliveryLocation(e.target.value)}>
              {options.map((o) => (
                <option key={o.value + o.label} value={o.value}>
                  {o.label}
                </option>
              ))}
            </select>
          </div>
        </div>
        <div className="order-list">
          {cart.lines.length === 0 ? (
            <div className="empty-selection">
              <i className="fa-solid fa-utensils" />
              <p>Your selection is empty</p>
              <span>Add something delicious!</span>
            </div>
          ) : (
            cart.lines.map(({ item, qty }) => (
              <div className="order-item" key={item._id}>
                <img src={item.image || FALLBACK} alt={item.name} />
                <div className="item-details">
                  <h4>{item.name}</h4>
                  <span>{item.cafeName}</span>
                  <div className="price">₹{item.price}</div>
                </div>
                <div className="item-qty">
                  <button onClick={() => cart.setQty(item._id, qty - 1)}>-</button>
                  <span>{qty}</span>
                  <button onClick={() => cart.setQty(item._id, qty + 1)}>+</button>
                </div>
                <button className="remove-item" onClick={() => cart.setQty(item._id, 0)} aria-label={`Remove ${item.name}`}>
                  <i className="fa-solid fa-trash" />
                </button>
              </div>
            ))
          )}
        </div>
        <div className="order-summary" id="order-summary" style={{ display: cart.lines.length ? 'block' : 'none' }}>
          <div className="summary-line">
            <span>Subtotal</span>
            <span>₹{cart.total}</span>
          </div>
          <div className="summary-line">
            <span>Service Fee</span>
            <span>₹0</span>
          </div>
          <div className="summary-total">
            <span>Total</span>
            <span>₹{cart.total}</span>
          </div>
        </div>
        <div className="checkout-area">
          <button
            className="checkout-btn"
            onClick={() => {
              if (!cart.lines.length) return toast('Cart is empty!');
              if (cart.orderType === 'delivery') cart.setDeliveryLocation(location);
              navigate('/cafe/cart');
            }}
          >
            Review Order &amp; Proceed
          </button>
        </div>
      </div>
    </aside>
  );
}

/** v1 CafeM.html: every cafe's menu in one scroll, with the order panel on the right. */
export default function CafeMenu() {
  const { user, setUser } = useAuth();
  const [params] = useSearchParams();
  const [q, setQ] = useState(params.get('q') ?? '');
  const [expanded, setExpanded] = useState<Record<string, boolean>>({});
  const [panelOpen, setPanelOpen] = useState(() => window.innerWidth > 1100);

  const cafes = useQuery({ queryKey: ['cafes'], queryFn: () => api.get<{ cafes: Cafe[] }>('/cafe/cafes').then((r) => r.cafes) });
  const menus = useQueries({
    queries: (cafes.data ?? []).map((c) => ({
      queryKey: ['menu', c.name],
      queryFn: () => api.get<{ items: MenuItem[] }>(`/cafe/cafes/${encodeURIComponent(c.name)}/menu`).then((r) => r.items),
    })),
  });

  const favs = new Set(user?.favorites ?? []);
  const toggleFav = async (item: MenuItem) => {
    try {
      const { isFavorite } = await api.post<{ isFavorite: boolean }>(`/auth/me/favorites/${item._id}`);
      if (user) setUser({ ...user, favorites: isFavorite ? [...user.favorites, item._id] : user.favorites.filter((id) => id !== item._id) });
    } catch (e) {
      toast.error(e instanceof Error ? e.message : 'Could not update favourites');
    }
  };

  const term = q.trim().toLowerCase();

  return (
    <div className="v1-cafem">
      <div className="container">
        <CafeSidebar active="menu" />
        <main className="menu-content">
          <CafeHeader search={q} onSearch={setQ} />
          <div id="dynamic-menus">
            {cafes.isLoading && (
              <div style={{ textAlign: 'center', padding: 50 }}>
                <i className="fa-solid fa-spinner fa-spin" style={{ fontSize: '2rem', color: 'var(--primary-green)' }} />
                <p>Loading menus...</p>
              </div>
            )}
            {cafes.isError && <p style={{ textAlign: 'center', color: 'red' }}>Failed to load menus. Please refresh.</p>}
            {cafes.data?.length === 0 && (
              <div style={{ textAlign: 'center', padding: 50 }}>
                <p>No cafes found in the system yet.</p>
              </div>
            )}
            {(cafes.data ?? []).map((cafe, i) => {
              const items = (menus[i]?.data ?? []).filter((it) => !term || it.name.toLowerCase().includes(term) || it.category?.toLowerCase().includes(term));
              if (term && !items.length) return null;
              const open = expanded[cafe.name] || !!term;
              return (
                <section key={cafe.name} className="restaurant-section">
                  <div className="section-header">
                    <h2>{cafe.name}</h2>
                    <button className="view-all-btn" onClick={() => setExpanded((e) => ({ ...e, [cafe.name]: !e[cafe.name] }))}>
                      {open ? 'View Less' : 'View All'}
                    </button>
                  </div>
                  <div className={`food-grid${items.length && !open ? ' collapsed' : ''}`}>
                    {menus[i]?.isLoading && <p style={{ color: '#888' }}>Loading…</p>}
                    {items.map((item) => (
                      <FoodCard key={item._id} item={item} fav={favs.has(item._id)} onFav={() => toggleFav(item)} />
                    ))}
                    {!menus[i]?.isLoading && !items.length && (
                      <div style={{ gridColumn: '1/-1', textAlign: 'center', padding: 20, background: 'rgba(0,0,0,0.03)', borderRadius: 12, border: '1px dashed #ccc' }}>
                        <p style={{ color: '#666' }}>No items available in this cafe yet.</p>
                      </div>
                    )}
                  </div>
                </section>
              );
            })}
            {term && cafes.data && menus.every((m) => m.data) && !menus.some((m) => m.data?.some((it) => it.name.toLowerCase().includes(term))) && (
              <p style={{ textAlign: 'center', color: '#888', padding: 40 }}>Nothing matches “{q}”.</p>
            )}
          </div>
        </main>
        <OrderPanel open={panelOpen} onClose={() => setPanelOpen(false)} />
        <button className={`open-panel-btn${panelOpen ? '' : ' show'}`} onClick={() => setPanelOpen(true)} title="Open Order Panel">
          <i className="fa-solid fa-chevron-left" />
        </button>
      </div>
    </div>
  );
}
