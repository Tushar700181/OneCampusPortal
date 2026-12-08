import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Pencil, Plus, Star, Trash2, UtensilsCrossed } from 'lucide-react';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { toast } from 'sonner';
import { Button, Card, EmptyState, Field, Input, Modal, PageHeader, Select, Skeleton } from '@/components/ui';
import { api } from '@/lib/api';
import { useUser } from '@/lib/auth';
import type { MenuItem } from '@/lib/types';
import { cn, rupees } from '@/lib/utils';

type Form = { name: string; price: number; category: string; image: string; veg: string };

function ItemModal({ item, open, onClose }: { item: MenuItem | null; open: boolean; onClose: () => void }) {
  const qc = useQueryClient();
  const { register, handleSubmit, formState } = useForm<Form>({
    values: item ? { name: item.name, price: item.price, category: item.category ?? '', image: item.image, veg: String(item.veg ?? true) } : { name: '', price: 0, category: '', image: '', veg: 'true' },
  });
  const save = useMutation({
    mutationFn: (v: Form) => {
      const body = { ...v, price: Number(v.price), veg: v.veg === 'true', image: v.image || undefined };
      return item ? api.patch(`/cafe/items/${item._id}`, body) : api.post('/cafe/items', body);
    },
    onSuccess: () => {
      toast.success(item ? 'Item updated' : 'Item added');
      qc.invalidateQueries({ queryKey: ['menu'] });
      onClose();
    },
    onError: (e) => toast.error(e.message),
  });
  return (
    <Modal open={open} onClose={onClose} title={item ? 'Edit item' : 'Add a menu item'}>
      <form onSubmit={handleSubmit((v) => save.mutate(v))} className="grid grid-cols-2 gap-4">
        <Field label="Name" className="col-span-2">
          <Input required {...register('name')} />
        </Field>
        <Field label="Price (₹)">
          <Input type="number" min={1} required {...register('price')} />
        </Field>
        <Field label="Type">
          <Select {...register('veg')}>
            <option value="true">Veg</option>
            <option value="false">Non-veg</option>
          </Select>
        </Field>
        <Field label="Category" className="col-span-2">
          <Input list="cats" placeholder="Snacks, Rice, Beverages…" {...register('category')} />
          <datalist id="cats">
            {['Snacks', 'Rice', 'Curries', 'Tiffins', 'Beverages', 'Desserts'].map((c) => (
              <option key={c} value={c} />
            ))}
          </datalist>
        </Field>
        <Field label="Image URL" className="col-span-2" hint="Optional. Leave empty for a placeholder.">
          <Input placeholder="https://…" {...register('image')} />
        </Field>
        <Button type="submit" className="col-span-2" loading={save.isPending || formState.isSubmitting}>
          {item ? 'Save changes' : 'Add item'}
        </Button>
      </form>
    </Modal>
  );
}

export default function MenuManager() {
  const user = useUser();
  const qc = useQueryClient();
  const [editing, setEditing] = useState<MenuItem | null>(null);
  const [open, setOpen] = useState(false);
  const q = useQuery({ queryKey: ['menu', user.cafeName], queryFn: () => api.get<{ items: MenuItem[] }>(`/cafe/cafes/${encodeURIComponent(user.cafeName ?? '')}/menu`).then((r) => r.items) });

  const toggle = useMutation({
    mutationFn: (i: MenuItem) => api.patch(`/cafe/items/${i._id}`, { available: !i.available }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['menu'] }),
    onError: (e) => toast.error(e.message),
  });
  const remove = useMutation({
    mutationFn: (i: MenuItem) => api.delete(`/cafe/items/${i._id}`),
    onSuccess: () => {
      toast.success('Item removed');
      qc.invalidateQueries({ queryKey: ['menu'] });
    },
  });

  return (
    <>
      <PageHeader
        title="Menu"
        description="Toggle items off when they sell out. Students see it immediately."
        actions={
          <Button
            onClick={() => {
              setEditing(null);
              setOpen(true);
            }}
          >
            <Plus className="size-4" /> Add item
          </Button>
        }
      />
      {q.isLoading && <Skeleton className="h-64" />}
      {q.data?.length === 0 && <EmptyState icon={<UtensilsCrossed />} title="Your menu is empty" description="Add your first dish to start taking orders." />}
      <Card className="divide-y divide-slate-100 overflow-hidden dark:divide-slate-800">
        {q.data?.map((i) => (
          <div key={i._id} className="flex flex-wrap items-center gap-4 p-4">
            <img src={i.image} alt="" className={cn('size-14 rounded-xl object-cover', !i.available && 'grayscale')} />
            <div className="min-w-0 flex-1">
              <p className="font-medium">{i.name}</p>
              <p className="flex items-center gap-2 text-xs text-slate-500">
                {i.category ?? 'Other'} · {i.veg ? 'Veg' : 'Non-veg'}
                {i.totalRatings > 0 && (
                  <span className="flex items-center gap-0.5">
                    · <Star className="size-3 fill-amber-400 text-amber-400" /> {i.averageRating.toFixed(1)} ({i.totalRatings})
                  </span>
                )}
              </p>
            </div>
            <p className="w-16 text-right font-semibold">{rupees(i.price)}</p>
            <button
              onClick={() => toggle.mutate(i)}
              role="switch"
              aria-checked={i.available}
              aria-label={`${i.name} available`}
              className={cn('relative h-6 w-11 rounded-full transition', i.available ? 'bg-emerald-500' : 'bg-slate-300 dark:bg-slate-700')}
            >
              <span className={cn('absolute top-0.5 left-0.5 size-5 rounded-full bg-white shadow transition', i.available && 'translate-x-5')} />
            </button>
            <div className="flex gap-1">
              <Button
                size="sm"
                variant="ghost"
                aria-label="Edit"
                onClick={() => {
                  setEditing(i);
                  setOpen(true);
                }}
              >
                <Pencil className="size-4" />
              </Button>
              <Button size="sm" variant="ghost" aria-label="Delete" className="text-rose-600" onClick={() => confirm(`Remove ${i.name}?`) && remove.mutate(i)}>
                <Trash2 className="size-4" />
              </Button>
            </div>
          </div>
        ))}
      </Card>
      <ItemModal item={editing} open={open} onClose={() => setOpen(false)} />
    </>
  );
}
