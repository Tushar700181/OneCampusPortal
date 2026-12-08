import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { Link, useNavigate } from 'react-router';
import { toast } from 'sonner';
import { CafeHeader, CafeSidebar } from './CafeSidebar';
import { api } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { useCart } from '@/lib/cart';
import type { Order } from '@/lib/types';
import '@/v1/cafe-cart.css';
import '@/v1/cafe-shared.css';

const FALLBACK = '/assets/cafe/placeholder.svg';

/** v1 cart.html: one card per cafe, each paid separately. */
export default function Cart() {
  const { user } = useAuth();
  const cart = useCart();
  const navigate = useNavigate();
  const qc = useQueryClient();
  const [paying, setPaying] = useState<{ cafeName: string; total: number } | null>(null);
  const [method, setMethod] = useState<'upi' | 'cash'>('upi');
  const orderTypeText = cart.orderType === 'delivery' ? 'Delivery' : 'Dine In';

  const place = useMutation({
    mutationFn: (cafeName: string) => {
      const group = cart.groups.find((g) => g.cafeName === cafeName)!;
      return api.post<{ order: Order }>('/cafe/orders', {
        cafeName,
        items: group.lines.map((l) => ({ itemId: l.item._id, qty: l.qty })),
        paymentMethod: method,
        phone: user?.phone,
        location: cart.orderType === 'delivery' ? cart.deliveryLocation || `${user?.roomNo ?? ''} ${user?.hostelName ?? ''}`.trim() || 'Campus (Hostel)' : 'Dine-In',
      });
    },
    onSuccess: (_r, cafeName) => {
      toast.success('Order placed successfully!');
      cart.clearCafe(cafeName);
      setPaying(null);
      qc.invalidateQueries({ queryKey: ['my-orders'] });
      navigate('/cafe/orders');
    },
    onError: (e) => toast.error(`Failed to place order: ${e instanceof Error ? e.message : 'unknown error'}`),
  });

  return (
    <div className="v1-cart">
      <div className="container">
        <CafeSidebar active="cart" />
        <main className="menu-content">
          <CafeHeader right={<span />} />
          <div className="main-wrapper">
            <header className="cart-header">
              <h1>My Carts</h1>
            </header>

            {cart.groups.length > 0 ? (
              <div id="cart-container" className="cart-grid" style={{ display: 'flex' }}>
                {cart.groups.map((g) => (
                  <section key={g.cafeName} className="hotel-group">
                    <div className="hotel-header">
                      <div className="header-main">
                        <h2>{g.cafeName}</h2>
                        <span className="order-type-badge">{orderTypeText}</span>
                      </div>
                      <span className="hotel-total">{g.lines.length} Items</span>
                    </div>
                    <div className="item-list">
                      {g.lines.map(({ item, qty }) => (
                        <div className="cart-item" key={item._id}>
                          <img src={item.image || FALLBACK} alt={item.name} className="item-img" />
                          <div className="item-info">
                            <h3>{item.name}</h3>
                            <p>Freshly prepared</p>
                          </div>
                          <div className="quantity-pill">
                            <button onClick={() => cart.setQty(item._id, qty - 1)}>-</button>
                            <span>{qty < 10 ? `0${qty}` : qty}</span>
                            <button onClick={() => cart.setQty(item._id, qty + 1)}>+</button>
                          </div>
                          <span className="price">₹{item.price * qty}</span>
                        </div>
                      ))}
                    </div>
                    {cart.orderType === 'delivery' && (
                      <p style={{ fontSize: 13, color: '#888', margin: '10px 0 0' }}>
                        <i className="fa-solid fa-location-dot" style={{ color: 'var(--primary-green)' }} /> Deliver to {cart.deliveryLocation || 'your primary address'}
                      </p>
                    )}
                    <div className="cart-actions">
                      <div className="cart-total-info">
                        <span>Total:</span>
                        <span className="amount">₹{g.total}</span>
                      </div>
                      <button className="checkout-btn" onClick={() => setPaying({ cafeName: g.cafeName, total: g.total })}>
                        Pay Now
                      </button>
                    </div>
                  </section>
                ))}
              </div>
            ) : (
              <div id="empty-cart-msg" style={{ textAlign: 'center', padding: 50, color: '#888' }}>
                <i className="fa-solid fa-cart-shopping" style={{ fontSize: 50, marginBottom: 20 }} />
                <p>Your cart is empty.</p>
                <Link to="/cafe/menu" style={{ color: 'var(--primary-green)', fontWeight: 600 }}>
                  Go to Menu
                </Link>
              </div>
            )}

            <div className={`payment-modal-overlay${paying ? ' active' : ''}`} onClick={(e) => e.target === e.currentTarget && setPaying(null)}>
              <div className="payment-modal">
                <div className="modal-header">
                  <h2>Confirm Payment</h2>
                  <button className="close-modal" onClick={() => setPaying(null)}>
                    &times;
                  </button>
                </div>
                <div className="total-section">
                  <span>Amount to Pay</span>
                  <h1>₹{paying?.total ?? 0}</h1>
                </div>
                <div className="payment-options">
                  <p>Select Payment Method:</p>
                  <div className="option-buttons">
                    <button className={`pay-opt-btn${method === 'upi' ? ' active' : ''}`} onClick={() => setMethod('upi')}>
                      <i className="fa-solid fa-qrcode" /> UPI
                    </button>
                    <button className={`pay-opt-btn${method === 'cash' ? ' active' : ''}`} onClick={() => setMethod('cash')}>
                      <i className="fa-solid fa-money-bill-1" /> Cash
                    </button>
                  </div>
                  {method === 'upi' && (
                    <div className="qr-section" style={{ display: 'block' }}>
                      <div className="qr-container">
                        <i className="fa-solid fa-qrcode" style={{ fontSize: 110, color: '#2d3436' }} />
                        <p>Pay at the counter by UPI. This demo doesn’t take real payments.</p>
                      </div>
                    </div>
                  )}
                </div>
                <button className="confirm-pay-btn" disabled={place.isPending} onClick={() => paying && place.mutate(paying.cafeName)}>
                  {place.isPending ? 'Placing order…' : 'Confirm & Place Order'}
                </button>
              </div>
            </div>
          </div>
        </main>
      </div>
    </div>
  );
}
