import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { useNavigate } from 'react-router';
import { toast } from 'sonner';
import { CafeHeader, CafeSidebar } from './CafeSidebar';
import { api } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { useCart } from '@/lib/cart';
import type { MenuItem, Order, User } from '@/lib/types';
import '@/v1/cafe-profile.css';
import '@/v1/cafe-shared.css';

/** v1 cafe/profile.html: details, saved delivery locations and favourites. */
export default function CafeProfile() {
  const { user, setUser } = useAuth();
  const { add } = useCart();
  const navigate = useNavigate();
  const qc = useQueryClient();
  const [modal, setModal] = useState(false);
  const [label, setLabel] = useState('');
  const [address, setAddress] = useState('');
  const orders = useQuery({ queryKey: ['my-orders'], queryFn: () => api.get<{ orders: Order[] }>('/cafe/orders/mine').then((r) => r.orders) });
  const favs = useQuery({ queryKey: ['favorites', user?.favorites.length], queryFn: () => api.get<{ items: MenuItem[] }>('/auth/me/favorites').then((r) => r.items) });
  const refreshMe = () => qc.invalidateQueries({ queryKey: ['me'] });

  const save = useMutation({
    mutationFn: () => api.post<{ location: User['savedLocations'][number] }>('/auth/me/locations', { label, address }),
    onSuccess: ({ location }) => {
      if (user) setUser({ ...user, savedLocations: [...user.savedLocations, location] });
      setModal(false);
      setLabel('');
      setAddress('');
      toast.success('Location saved');
    },
    onError: (e) => toast.error(e instanceof Error ? e.message : 'Could not save'),
  });
  const remove = async (id: string) => {
    await api.delete(`/auth/me/locations/${id}`);
    if (user) setUser({ ...user, savedLocations: user.savedLocations.filter((l) => l.id !== id), activeLocationId: user.activeLocationId === id ? 'primary' : user.activeLocationId });
    refreshMe();
  };
  const activate = async (id: string) => {
    await api.put('/auth/me/locations/active', { locationId: id });
    if (user) setUser({ ...user, activeLocationId: id });
  };
  if (!user) return null;
  const active = user.activeLocationId || 'primary';
  const primary = user.roomNo && user.hostelName ? `Room ${user.roomNo}, ${user.hostelName}` : user.address || 'Not set';

  return (
    <div className="v1-cafeprofile">
      <div className="container">
        <CafeSidebar active="profile" />
        <main className="profile-content">
          <CafeHeader />
          <h2 className="section-title">Profile</h2>
          <div className="profile-grid">
            <div className="profile-card">
              <div className="user-avatar-small">
                <i className="fa-solid fa-user-circle" />
              </div>
              <div className="details-grid">
                {[
                  ['Full Name', user.fullName],
                  [user.role === 'student' ? 'Roll Number' : 'ID Number', user.idNumber || 'N/A'],
                  ['Email ID', user.email],
                  ['Role', user.role],
                  ['Phone Number', user.phone || 'N/A'],
                  ['Department', user.department || 'N/A'],
                ].map(([k, v]) => (
                  <div className="detail-item" key={k}>
                    <label>{k}</label>
                    <span style={k === 'Role' ? { textTransform: 'capitalize' } : undefined}>{v}</span>
                  </div>
                ))}
              </div>
              <div style={{ marginTop: 25, paddingTop: 15, borderTop: '1px solid #f9f9f9' }}>
                <span style={{ fontSize: 11, color: '#95a5a6', fontWeight: 700, textTransform: 'uppercase' }}>Engagement</span>
                <div style={{ marginTop: 5, fontSize: 18, fontWeight: 700, color: 'var(--primary-green)' }}>
                  <span>{orders.data?.length ?? 0}</span> <span style={{ fontSize: 13, fontWeight: 500, color: '#666' }}>Total Orders Placed</span>
                </div>
              </div>
            </div>

            <div className="locations-section">
              <div className="section-header-row">
                <h3>Saved Locations</h3>
                <button className="add-loc-btn" onClick={() => setModal(true)} disabled={user.savedLocations.length >= 3} title={user.savedLocations.length >= 3 ? 'You can save up to 3 locations' : undefined}>
                  <i className="fa-solid fa-plus" /> Add New
                </button>
              </div>
              <div className="location-cards">
                <div className={`location-box${active === 'primary' ? ' is-active' : ''}`} onClick={() => activate('primary')}>
                  <div className="active-indicator">
                    <i className="fa-solid fa-circle-check" />
                  </div>
                  <span className="primary-tag">Primary</span>
                  <i className="fa-solid fa-house" />
                  <div className="loc-info">
                    <h4>Default Address</h4>
                    <p>{primary}</p>
                  </div>
                </div>
                {user.savedLocations.map((loc) => (
                  <div key={loc.id} className={`location-box${active === loc.id ? ' is-active' : ''}`} onClick={() => activate(loc.id)}>
                    <div className="active-indicator">
                      <i className="fa-solid fa-circle-check" />
                    </div>
                    <i className="fa-solid fa-location-dot" />
                    <div className="loc-info">
                      <h4>{loc.label}</h4>
                      <p>{loc.address}</p>
                    </div>
                    <button
                      className="delete-loc-btn"
                      title="Remove Location"
                      onClick={(e) => {
                        e.stopPropagation();
                        void remove(loc.id);
                      }}
                    >
                      <i className="fa-solid fa-trash-can" />
                    </button>
                  </div>
                ))}
              </div>
            </div>
          </div>

          <section className="favourites-section">
            <h3>
              Favourites <i className="fa-solid fa-heart" />
            </h3>
            <div className="fav-grid">
              {favs.data?.length ? (
                favs.data.map((item) => (
                  <div className="food-card-mini" key={item._id}>
                    <img src={item.image || '/assets/cafe/placeholder.svg'} alt={item.name} />
                    <div className="mini-info">
                      <h4>{item.name}</h4>
                      <span>{item.cafeName}</span>
                      <div className="mini-footer">
                        <span className="price">₹{item.price}</span>
                        <button
                          onClick={() => {
                            add(item);
                            toast.success(`${item.name} added to cart`);
                            navigate('/cafe/menu');
                          }}
                        >
                          Order
                        </button>
                      </div>
                    </div>
                  </div>
                ))
              ) : (
                <div style={{ gridColumn: '1/-1', padding: 20, textAlign: 'center', color: '#888' }}>{favs.isLoading ? 'Loading…' : 'No favourites added yet. Tap the heart on any dish.'}</div>
              )}
            </div>
          </section>
        </main>
      </div>

      <div className="modal-overlay" style={{ display: modal ? 'flex' : 'none' }} onClick={(e) => e.target === e.currentTarget && setModal(false)}>
        <div className="modal">
          <h2>Add New Location</h2>
          <div className="form-group">
            <label>Location Label (e.g. Lab, Library)</label>
            <input type="text" placeholder="Enter Label" value={label} onChange={(e) => setLabel(e.target.value)} />
          </div>
          <div className="form-group">
            <label>Full Address / Room Details</label>
            <input type="text" placeholder="Enter full address" value={address} onChange={(e) => setAddress(e.target.value)} />
          </div>
          <div className="modal-actions">
            <button className="cancel-btn" onClick={() => setModal(false)}>
              Cancel
            </button>
            <button className="save-btn" disabled={save.isPending} onClick={() => save.mutate()}>
              Save Location
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
