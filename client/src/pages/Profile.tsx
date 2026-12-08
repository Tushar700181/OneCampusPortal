import { useMutation } from '@tanstack/react-query';
import { Camera, MapPin, Trash2 } from 'lucide-react';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { toast } from 'sonner';
import { Avatar, Badge, Button, Card, Field, Input, PageHeader } from '@/components/ui';
import { api, fileUrl } from '@/lib/api';
import { useAuth, useUser } from '@/lib/auth';
import type { User } from '@/lib/types';
import { roleLabel } from '@/lib/utils';

export default function Profile() {
  const user = useUser();
  const { setUser } = useAuth();
  const { register, handleSubmit } = useForm({ values: { fullName: user.fullName, phone: user.phone ?? '', hostelName: user.hostelName ?? '', roomNo: user.roomNo ?? '', cabin: user.cabin ?? '', focusAreas: user.focusAreas ?? '' } });

  const save = useMutation({
    mutationFn: (v: Record<string, string>) => {
      const allowed = user.role === 'student' ? ['fullName', 'phone', 'hostelName', 'roomNo'] : user.role === 'faculty' ? ['fullName', 'phone', 'cabin', 'focusAreas'] : ['fullName', 'phone'];
      return api.patch<{ user: User }>('/auth/me', Object.fromEntries(allowed.map((k) => [k, v[k]])));
    },
    onSuccess: (r) => {
      setUser(r.user);
      toast.success('Profile saved');
    },
    onError: (e) => toast.error(e.message),
  });

  const avatar = useMutation({
    mutationFn: (file: File) => {
      const fd = new FormData();
      fd.append('avatar', file);
      return api.post<{ avatarUrl: string }>('/auth/me/avatar', fd);
    },
    onSuccess: (r) => {
      setUser({ ...user, avatarUrl: r.avatarUrl });
      toast.success('Photo updated');
    },
    onError: (e) => toast.error(e.message),
  });

  const pw = useForm<{ currentPassword: string; newPassword: string }>();
  const changePw = useMutation({
    mutationFn: (v: { currentPassword: string; newPassword: string }) => api.post('/auth/me/password', v),
    onSuccess: () => {
      toast.success('Password changed');
      pw.reset();
    },
    onError: (e) => toast.error(e.message),
  });

  const [loc, setLoc] = useState({ label: '', address: '' });
  const addLoc = useMutation({
    mutationFn: () => api.post<{ location: User['savedLocations'][number] }>('/auth/me/locations', loc),
    onSuccess: (r) => {
      setUser({ ...user, savedLocations: [...user.savedLocations, r.location] });
      setLoc({ label: '', address: '' });
    },
    onError: (e) => toast.error(e.message),
  });
  const delLoc = useMutation({
    mutationFn: (id: string) => api.delete(`/auth/me/locations/${id}`),
    onSuccess: (_r, id) => setUser({ ...user, savedLocations: user.savedLocations.filter((l) => l.id !== id) }),
  });
  const setActive = useMutation({
    mutationFn: (id: string) => api.put('/auth/me/locations/active', { locationId: id }),
    onSuccess: (_r, id) => setUser({ ...user, activeLocationId: id }),
  });

  return (
    <>
      <PageHeader title="Profile" />
      <div className="grid gap-6 lg:grid-cols-3">
        <Card className="flex flex-col items-center p-6 text-center">
          <div className="relative">
            <Avatar name={user.fullName} src={fileUrl(user.avatarUrl)} size="xl" />
            <label className="absolute right-0 bottom-0 cursor-pointer rounded-full bg-brand-600 p-2 text-white shadow-lg hover:bg-brand-700" aria-label="Change photo">
              <Camera className="size-4" />
              <input type="file" accept="image/png,image/jpeg,image/webp" className="sr-only" onChange={(e) => e.target.files?.[0] && avatar.mutate(e.target.files[0])} />
            </label>
          </div>
          <p className="mt-4 text-lg font-semibold">{user.fullName}</p>
          <p className="text-sm text-slate-500">{user.email}</p>
          <Badge tone="brand" className="mt-3">
            {roleLabel[user.role]}
            {user.department && ` · ${user.department}`}
          </Badge>
          {user.role === 'student' && (
            <dl className="mt-6 grid w-full grid-cols-2 gap-3 text-left text-sm">
              <div className="rounded-xl bg-slate-50 p-3 dark:bg-slate-800/50">
                <dt className="text-xs text-slate-500">Roll no.</dt>
                <dd className="font-medium">{user.idNumber}</dd>
              </div>
              <div className="rounded-xl bg-slate-50 p-3 dark:bg-slate-800/50">
                <dt className="text-xs text-slate-500">Semester</dt>
                <dd className="font-medium">{user.semester}</dd>
              </div>
            </dl>
          )}
        </Card>

        <div className="space-y-6 lg:col-span-2">
          <Card className="p-6">
            <h2 className="mb-4 font-semibold">Details</h2>
            <form onSubmit={handleSubmit((v) => save.mutate(v))} className="grid gap-4 sm:grid-cols-2">
              <Field label="Full name">
                <Input {...register('fullName')} />
              </Field>
              <Field label="Phone">
                <Input inputMode="tel" {...register('phone')} />
              </Field>
              {user.role === 'student' && (
                <>
                  <Field label="Hostel">
                    <Input {...register('hostelName')} />
                  </Field>
                  <Field label="Room">
                    <Input {...register('roomNo')} />
                  </Field>
                </>
              )}
              {user.role === 'faculty' && (
                <>
                  <Field label="Cabin">
                    <Input {...register('cabin')} />
                  </Field>
                  <Field label="Research areas">
                    <Input {...register('focusAreas')} />
                  </Field>
                </>
              )}
              <Button type="submit" className="sm:col-span-2 sm:w-fit" loading={save.isPending}>
                Save
              </Button>
            </form>
          </Card>

          {user.role !== 'cafe' && (
            <Card className="p-6">
              <h2 className="font-semibold">Delivery locations</h2>
              <p className="mb-4 text-sm text-slate-500">Up to 3. The selected one is used at checkout.</p>
              <ul className="mb-4 space-y-2">
                {user.savedLocations.map((l) => (
                  <li key={l.id} className="flex items-center gap-3 rounded-xl border border-slate-200 p-3 dark:border-slate-700">
                    <input type="radio" name="active-loc" checked={user.activeLocationId === l.id} onChange={() => setActive.mutate(l.id)} className="size-4 accent-brand-600" aria-label={`Use ${l.label}`} />
                    <MapPin className="size-4 text-slate-400" />
                    <div className="min-w-0 flex-1">
                      <p className="text-sm font-medium">{l.label}</p>
                      <p className="truncate text-xs text-slate-500">{l.address}</p>
                    </div>
                    <button onClick={() => delLoc.mutate(l.id)} className="rounded-lg p-1.5 text-slate-400 hover:text-rose-600" aria-label="Remove">
                      <Trash2 className="size-4" />
                    </button>
                  </li>
                ))}
              </ul>
              {user.savedLocations.length < 3 && (
                <div className="grid gap-2 sm:grid-cols-[8rem_1fr_auto]">
                  <Input placeholder="Label" value={loc.label} onChange={(e) => setLoc({ ...loc, label: e.target.value })} />
                  <Input placeholder="Address, e.g. Library, 2nd floor" value={loc.address} onChange={(e) => setLoc({ ...loc, address: e.target.value })} />
                  <Button variant="secondary" disabled={!loc.label || loc.address.length < 3} loading={addLoc.isPending} onClick={() => addLoc.mutate()}>
                    Add
                  </Button>
                </div>
              )}
            </Card>
          )}

          <Card className="p-6">
            <h2 className="mb-4 font-semibold">Change password</h2>
            <form onSubmit={pw.handleSubmit((v) => changePw.mutate(v))} className="grid gap-4 sm:grid-cols-3">
              <Input type="password" placeholder="Current password" autoComplete="current-password" {...pw.register('currentPassword', { required: true })} />
              <Input type="password" placeholder="New password (8+ chars)" autoComplete="new-password" minLength={8} {...pw.register('newPassword', { required: true, minLength: 8 })} />
              <Button type="submit" variant="secondary" loading={changePw.isPending}>
                Update password
              </Button>
            </form>
          </Card>
        </div>
      </div>
    </>
  );
}
