import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useRef, useState, type FormEvent } from 'react';
import { Link } from 'react-router';
import { toast } from 'sonner';
import { VendorShell } from './VendorShell';
import { api, fileUrl } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import type { MenuItem } from '@/lib/types';

/** v1 manage_menu.html: add dishes with a photo, remove them, mark them sold out. */
export default function ManageMenu() {
  const { user } = useAuth();
  const qc = useQueryClient();
  const fileInput = useRef<HTMLInputElement>(null);
  const [name, setName] = useState('');
  const [price, setPrice] = useState('');
  const [veg, setVeg] = useState(true);
  const [file, setFile] = useState<File | null>(null);
  const [preview, setPreview] = useState<string | null>(null);
  const cafe = user?.cafeName ?? '';
  const key = ['menu', cafe];
  const menu = useQuery({ queryKey: key, queryFn: () => api.get<{ items: MenuItem[] }>(`/cafe/cafes/${encodeURIComponent(cafe)}/menu`).then((r) => r.items), enabled: !!cafe });
  const refresh = () => qc.invalidateQueries({ queryKey: key });

  const add = useMutation({
    mutationFn: async () => {
      let image: string | undefined;
      if (file) {
        const fd = new FormData();
        fd.append('photo', file);
        image = (await api.post<{ url: string }>('/cafe/items/photo', fd)).url;
      }
      return api.post('/cafe/items', { name: name.trim(), price: Number(price), veg, image });
    },
    onSuccess: () => {
      toast.success('Item added to menu');
      setName('');
      setPrice('');
      setFile(null);
      setPreview(null);
      refresh();
    },
    onError: (e) => toast.error(e instanceof Error ? e.message : 'Could not add item'),
  });
  const remove = useMutation({ mutationFn: (id: string) => api.delete(`/cafe/items/${id}`), onSuccess: refresh });
  const toggle = useMutation({ mutationFn: (i: MenuItem) => api.patch(`/cafe/items/${i._id}`, { available: !i.available }), onSuccess: refresh });

  const onSubmit = (e: FormEvent) => {
    e.preventDefault();
    add.mutate();
  };

  return (
    <VendorShell
      active="menu"
      headerRight={
        <div style={{ display: 'flex', gap: 15 }}>
          <Link to="/vendor" className="nav-btn" style={{ background: '#666' }}>
            <i className="fa-solid fa-arrow-left" /> Back to Orders
          </Link>
        </div>
      }
    >
      <div className="hotel-layout">
        <div className="left-panel">
          <h2>Add New Item</h2>
          <div className="add-item-card">
            <form onSubmit={onSubmit}>
              <div className="form-group">
                <label>Item Name</label>
                <input type="text" placeholder="e.g. Schezwan Fried Rice" value={name} onChange={(e) => setName(e.target.value)} required minLength={2} />
              </div>
              <div className="form-group">
                <label>Price (₹)</label>
                <input type="number" placeholder="e.g. 120" min={1} value={price} onChange={(e) => setPrice(e.target.value)} required />
              </div>
              <div className="form-group">
                <label>Type</label>
                <div className="veg-toggle">
                  <button type="button" className={veg ? 'on' : ''} onClick={() => setVeg(true)}>
                    🟢 Veg
                  </button>
                  <button type="button" className={!veg ? 'on' : ''} onClick={() => setVeg(false)}>
                    🔴 Non-veg
                  </button>
                </div>
              </div>
              <div className="form-group">
                <label>Item Photo</label>
                <div className="image-upload-area" onClick={() => fileInput.current?.click()}>
                  {!preview && (
                    <>
                      <i className="fa-solid fa-cloud-arrow-up" />
                      <p>Click to upload image</p>
                    </>
                  )}
                  {preview && <img id="imagePreview" src={preview} alt="Preview" style={{ display: 'block' }} />}
                  <input
                    ref={fileInput}
                    type="file"
                    hidden
                    accept="image/png,image/jpeg,image/webp"
                    onChange={(e) => {
                      const f = e.target.files?.[0];
                      if (!f) return;
                      if (f.size > 2 * 1024 * 1024) return toast.error('Image must be under 2 MB');
                      setFile(f);
                      setPreview(URL.createObjectURL(f));
                    }}
                  />
                </div>
              </div>
              <button type="submit" className="nav-btn" disabled={add.isPending} style={{ width: '100%', justifyContent: 'center', border: 'none', cursor: 'pointer', padding: 14 }}>
                <i className={`fa-solid ${add.isPending ? 'fa-spinner fa-spin' : 'fa-plus'}`} /> Add to Menu
              </button>
            </form>
          </div>
        </div>

        <div className="right-panel">
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 20 }}>
            <h2>Available Items - {cafe}</h2>
            <button onClick={() => menu.refetch()} style={{ background: 'none', border: '1px solid #ccc', padding: '8px 15px', borderRadius: 8, cursor: 'pointer' }}>
              <i className={`fa-solid fa-sync${menu.isFetching ? ' fa-spin' : ''}`} /> Sync Menu
            </button>
          </div>
          <div className="menu-grid">
            {(menu.data ?? []).map((i) => (
              <div className="menu-card" key={i._id} style={!i.available ? { opacity: 0.6 } : undefined}>
                <img src={fileUrl(i.image) ?? '/assets/cafe/placeholder.svg'} alt={i.name} />
                <div className="menu-card-body">
                  <h4>{i.name}</h4>
                  <div className="price">₹{i.price}</div>
                  <label className="avail">
                    <input type="checkbox" checked={i.available} onChange={() => toggle.mutate(i)} /> {i.available ? 'Available today' : 'Sold out'}
                  </label>
                  <button className="remove-btn" onClick={() => window.confirm(`Remove ${i.name} from the menu?`) && remove.mutate(i._id)}>
                    <i className="fa-solid fa-trash" /> Remove
                  </button>
                </div>
              </div>
            ))}
            {menu.data?.length === 0 && <p style={{ color: '#888' }}>No items yet. Add your first dish on the left.</p>}
          </div>
        </div>
      </div>
    </VendorShell>
  );
}
