import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { ArrowLeft, Heart, Minus, Plus, Search, ShoppingBag, Star } from 'lucide-react';
import { useMemo, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router';
import { toast } from 'sonner';
import { Badge, Button, EmptyState, ErrorState, Field, Input, Modal, PageHeader, Select, Skeleton, Textarea } from '@/components/ui';
import { api } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { useCart } from '@/lib/cart';
import type { MenuItem, Order } from '@/lib/types';
import { cn, rupees } from '@/lib/utils';

function VegMark({ veg }: { veg?: boolean }) {
  if (veg === undefined) return null;
  return (
    <span className={cn('inline-flex size-4 items-center justify-center rounded-sm border-2', veg ? 'border-emerald-600' : 'border-rose-600')} title={veg ? 'Vegetarian' : 'Non-vegetarian'}>
      <span className={cn('size-1.5 rounded-full', veg ? 'bg-emerald-600' : 'bg-rose-600')} />
    </span>
  );
}

function RateModal({ item, onClose }: { item: MenuItem | null; onClose: () => void }) {
  const [rating, setRating] = useState(5);
  const [comment, setComment] = useState('');
  const qc = useQueryClient();
  const m = useMutation({
    mutationFn: () => api.post(`/cafe/items/${item!._id}/rate`, { rating, comment }),
    onSuccess: () => {
      toast.success('Thanks for rating!');
      qc.invalidateQueries({ queryKey: ['menu'] });
      onClose();
    },
    onError: (e) => toast.error(e.message),
  });
  return (
    <Modal open={!!item} onClose={onClose} title={`Rate ${item?.name ?? ''}`}>
      <div className="flex justify-center gap-2">
        {[1, 2, 3, 4, 5].map((n) => (
          <button key={n} onClick={() => setRating(n)} aria-label={`${n} stars`}>
            <Star className={cn('size-9 transition', n <= rating ? 'fill-amber-400 text-amber-400' : 'text-slate-300')} />
          </button>
        ))}
      </div>
      <Textarea className="mt-5" placeholder="Anything to add? (optional)" value={comment} onChange={(e) => setComment(e.target.value)} />
      <Button className="mt-4 w-full" loading={m.isPending} onClick={() => m.mutate()}>
        Submit rating
      </Button>
    </Modal>
  );
}

function Checkout({ open, onClose }: { open: boolean; onClose: () => void }) {
  const cart = useCart();
  const { user } = useAuth();
  const navigate = useNavigate();
  const [payment, setPayment] = useState<'cash' | 'upi'>('upi');
  const defaultLoc = user?.savedLocations.find((l) => l.id === user.activeLocationId)?.address ?? (user?.hostelName ? `${user.hostelName}, ${user.roomNo ?? ''}` : '');
  const [location, setLocation] = useState(defaultLoc);
  const [phone, setPhone] = useState(user?.phone ?? '');

  const m = useMutation({
    mutationFn: () =>
      api.post<{ order: Order }>('/cafe/orders', {
        cafeName: cart.cafeName,
        items: cart.lines.map((l) => ({ itemId: l.item._id, qty: l.qty })),
        paymentMethod: payment,
        location,
        phone,
      }),
    onSuccess: () => {
      cart.clear();
      toast.success('Order placed! The kitchen has it.');
      navigate('/app/orders');
    },
    onError: (e) => toast.error(e.message),
  });

  return (
    <Modal open={open} onClose={onClose} title="Your order">
      {cart.lines.length === 0 ? (
        <EmptyState icon={<ShoppingBag />} title="Your cart is empty" />
      ) : (
        <>
          <p className="mb-3 text-sm text-slate-500">From {cart.cafeName}</p>
          <ul className="divide-y divide-slate-100 dark:divide-slate-800">
            {cart.lines.map(({ item, qty }) => (
              <li key={item._id} className="flex items-center gap-3 py-3">
                <img src={item.image} alt="" className="size-12 rounded-lg object-cover" />
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-medium">{item.name}</p>
                  <p className="text-xs text-slate-500">{rupees(item.price)}</p>
                </div>
                <div className="flex items-center gap-2 rounded-lg border border-slate-200 p-1 dark:border-slate-700">
                  <button onClick={() => cart.setQty(item._id, qty - 1)} className="rounded p-1 hover:bg-slate-100 dark:hover:bg-slate-800" aria-label="Less">
                    <Minus className="size-3.5" />
                  </button>
                  <span className="w-5 text-center text-sm">{qty}</span>
                  <button onClick={() => cart.setQty(item._id, qty + 1)} className="rounded p-1 hover:bg-slate-100 dark:hover:bg-slate-800" aria-label="More">
                    <Plus className="size-3.5" />
                  </button>
                </div>
                <p className="w-16 text-right text-sm font-medium">{rupees(item.price * qty)}</p>
              </li>
            ))}
          </ul>
          <div className="mt-4 grid gap-4 sm:grid-cols-2">
            <Field label="Deliver to" className="sm:col-span-2">
              <Input value={location} onChange={(e) => setLocation(e.target.value)} placeholder="Hostel & room, or 'Pick up'" />
            </Field>
            <Field label="Phone">
              <Input value={phone} onChange={(e) => setPhone(e.target.value)} />
            </Field>
            <Field label="Payment">
              <Select value={payment} onChange={(e) => setPayment(e.target.value as 'cash' | 'upi')}>
                <option value="upi">UPI on delivery</option>
                <option value="cash">Cash</option>
              </Select>
            </Field>
          </div>
          <div className="mt-6 flex items-center justify-between border-t border-slate-100 pt-4 dark:border-slate-800">
            <span className="text-sm text-slate-500">Total</span>
            <span className="text-xl font-semibold">{rupees(cart.total)}</span>
          </div>
          <Button className="mt-4 w-full" size="lg" loading={m.isPending} onClick={() => m.mutate()}>
            Place order
          </Button>
        </>
      )}
    </Modal>
  );
}

export default function Menu() {
  const { cafeName = '' } = useParams();
  const cart = useCart();
  const { user, setUser } = useAuth();
  const [query, setQuery] = useState('');
  const [category, setCategory] = useState('All');
  const [vegOnly, setVegOnly] = useState(false);
  const [rating, setRating] = useState<MenuItem | null>(null);
  const [checkout, setCheckout] = useState(false);

  const q = useQuery({ queryKey: ['menu', cafeName], queryFn: () => api.get<{ items: MenuItem[] }>(`/cafe/cafes/${encodeURIComponent(cafeName)}/menu`).then((r) => r.items) });

  const fav = useMutation({
    mutationFn: (id: string) => api.post<{ isFavorite: boolean }>(`/auth/me/favorites/${id}`),
    onSuccess: (r, id) => {
      if (user) setUser({ ...user, favorites: r.isFavorite ? [...user.favorites, id] : user.favorites.filter((f) => f !== id) });
    },
  });

  const categories = useMemo(() => ['All', ...new Set((q.data ?? []).map((i) => i.category ?? 'Other'))], [q.data]);
  const items = (q.data ?? []).filter((i) => (category === 'All' || (i.category ?? 'Other') === category) && (!vegOnly || i.veg) && i.name.toLowerCase().includes(query.toLowerCase()));
  const otherCafe = cart.cafeName && cart.cafeName !== cafeName;

  return (
    <>
      <Link to="/app/cafe" className="mb-4 inline-flex items-center gap-1 text-sm text-slate-500 hover:text-slate-800 dark:hover:text-slate-200">
        <ArrowLeft className="size-4" /> All cafes
      </Link>
      <PageHeader title={cafeName} description="Fresh from the kitchen. Prices include taxes." />

      <div className="mb-5 flex flex-col gap-3 sm:flex-row sm:items-center">
        <div className="relative flex-1">
          <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-slate-400" />
          <Input className="pl-9" placeholder="Search the menu" value={query} onChange={(e) => setQuery(e.target.value)} />
        </div>
        <label className="flex items-center gap-2 text-sm text-slate-600 dark:text-slate-300">
          <input type="checkbox" checked={vegOnly} onChange={(e) => setVegOnly(e.target.checked)} className="size-4 accent-emerald-600" /> Veg only
        </label>
      </div>
      <div className="no-scrollbar -mx-1 mb-6 flex gap-2 overflow-x-auto px-1">
        {categories.map((c) => (
          <button key={c} onClick={() => setCategory(c)} className={cn('shrink-0 rounded-full px-4 py-1.5 text-sm font-medium transition', category === c ? 'bg-slate-900 text-white dark:bg-white dark:text-slate-900' : 'bg-white text-slate-600 ring-1 ring-slate-200 hover:ring-slate-300 dark:bg-slate-900 dark:text-slate-300 dark:ring-slate-700')}>
            {c}
          </button>
        ))}
      </div>

      {q.isError && <ErrorState error={q.error} onRetry={() => q.refetch()} />}
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
        {q.isLoading && [0, 1, 2, 3, 4, 5].map((i) => <Skeleton key={i} className="h-72" />)}
        {items.map((item) => {
          const inCart = cart.lines.find((l) => l.item._id === item._id)?.qty ?? 0;
          const isFav = user?.favorites.includes(item._id);
          return (
            <div key={item._id} className={cn('card flex flex-col overflow-hidden', !item.available && 'opacity-60')}>
              <div className="relative h-40 bg-slate-100 dark:bg-slate-800">
                <img src={item.image} alt={item.name} loading="lazy" className="size-full object-cover" />
                <button onClick={() => fav.mutate(item._id)} className="absolute top-3 right-3 rounded-full bg-white/90 p-2 shadow-sm backdrop-blur hover:scale-105 dark:bg-slate-900/80" aria-label={isFav ? 'Remove from favourites' : 'Add to favourites'}>
                  <Heart className={cn('size-4', isFav ? 'fill-rose-500 text-rose-500' : 'text-slate-500')} />
                </button>
                {!item.available && <Badge tone="red" className="absolute top-3 left-3">Sold out</Badge>}
              </div>
              <div className="flex flex-1 flex-col p-4">
                <div className="flex items-start gap-2">
                  <VegMark veg={item.veg} />
                  <p className="flex-1 leading-tight font-medium">{item.name}</p>
                  <p className="font-semibold">{rupees(item.price)}</p>
                </div>
                <button onClick={() => setRating(item)} className="mt-2 flex w-fit items-center gap-1 text-xs text-slate-500 hover:text-amber-600">
                  <Star className="size-3.5 fill-amber-400 text-amber-400" />
                  {item.totalRatings ? `${item.averageRating.toFixed(1)} (${item.totalRatings})` : 'Be the first to rate'}
                </button>
                <div className="mt-auto pt-4">
                  {inCart ? (
                    <div className="flex items-center justify-between rounded-xl bg-brand-50 p-1 dark:bg-brand-500/10">
                      <button onClick={() => cart.setQty(item._id, inCart - 1)} className="rounded-lg p-2 text-brand-700 hover:bg-white dark:text-brand-300 dark:hover:bg-slate-900" aria-label="Remove one">
                        <Minus className="size-4" />
                      </button>
                      <span className="text-sm font-semibold text-brand-700 dark:text-brand-300">{inCart} in cart</span>
                      <button onClick={() => cart.add(item)} className="rounded-lg p-2 text-brand-700 hover:bg-white dark:text-brand-300 dark:hover:bg-slate-900" aria-label="Add one">
                        <Plus className="size-4" />
                      </button>
                    </div>
                  ) : (
                    <Button
                      variant="secondary"
                      className="w-full"
                      disabled={!item.available}
                      onClick={() => {
                        if (otherCafe) toast.info(`Started a new cart. Items from ${cart.cafeName} were removed.`);
                        cart.add(item);
                      }}
                    >
                      <Plus className="size-4" /> Add
                    </Button>
                  )}
                </div>
              </div>
            </div>
          );
        })}
      </div>
      {q.data && items.length === 0 && <EmptyState title="Nothing matches" description="Try another category or search." />}

      {cart.count > 0 && cart.cafeName === cafeName && (
        <div className="fixed inset-x-4 bottom-4 z-30 mx-auto max-w-md animate-slide-up lg:left-64">
          <button onClick={() => setCheckout(true)} className="flex w-full items-center justify-between rounded-2xl bg-slate-900 px-5 py-4 text-white shadow-2xl transition hover:bg-slate-800 dark:bg-brand-600 dark:hover:bg-brand-700">
            <span className="flex items-center gap-2 text-sm">
              <ShoppingBag className="size-5" /> {cart.count} item{cart.count > 1 ? 's' : ''}
            </span>
            <span className="font-semibold">View cart · {rupees(cart.total)}</span>
          </button>
        </div>
      )}
      <Checkout open={checkout} onClose={() => setCheckout(false)} />
      <RateModal item={rating} onClose={() => setRating(null)} />
    </>
  );
}
