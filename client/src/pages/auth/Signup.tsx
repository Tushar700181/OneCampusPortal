import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { Link, useNavigate } from 'react-router';
import { toast } from 'sonner';
import { AuthLayout } from './AuthLayout';
import { Button, Field, Input, Select } from '@/components/ui';
import { api } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import type { Role, User } from '@/lib/types';
import { cn, roleLabel } from '@/lib/utils';

type Form = Record<string, string>;

export default function Signup() {
  const [role, setRole] = useState<Role>('student');
  const { setUser } = useAuth();
  const navigate = useNavigate();
  const { register, handleSubmit, formState, setError } = useForm<Form>();

  const onSubmit = async (v: Form) => {
    if (v.password !== v.confirm) return setError('confirm', { message: 'Passwords do not match' });
    const body: Record<string, unknown> = Object.fromEntries(Object.entries(v).filter(([k, val]) => val && k !== 'confirm'));
    body.role = role;
    try {
      const { user } = await api.post<{ user: User }>('/auth/signup', body);
      setUser(user);
      toast.success('Account created');
      navigate('/app');
    } catch (e) {
      toast.error(e instanceof Error ? e.message : 'Sign-up failed');
    }
  };

  const needsKey = role !== 'student';

  return (
    <AuthLayout title="Create your account" subtitle="Students can sign up directly. Staff and vendors need the verification key from the admin office.">
      <div className="mb-6 flex flex-wrap gap-1.5">
        {(['student', 'faculty', 'admin', 'tpo', 'cafe'] as Role[]).map((r) => (
          <button
            key={r}
            type="button"
            onClick={() => setRole(r)}
            className={cn('rounded-full border px-3 py-1.5 text-xs font-medium transition', role === r ? 'border-brand-600 bg-brand-600 text-white' : 'border-slate-300 text-slate-600 hover:border-brand-400 dark:border-slate-700 dark:text-slate-300')}
          >
            {roleLabel[r]}
          </button>
        ))}
      </div>
      <form onSubmit={handleSubmit(onSubmit)} className="grid grid-cols-2 gap-4">
        <Field label="Full name" className="col-span-2">
          <Input required minLength={2} {...register('fullName')} />
        </Field>
        <Field label="Email" className="col-span-2">
          <Input type="email" required autoComplete="email" {...register('email')} />
        </Field>
        {role === 'student' && (
          <>
            <Field label="Roll number">
              <Input required {...register('idNumber')} placeholder="123CS0042" />
            </Field>
            <Field label="Branch">
              <Select {...register('department')}>
                {['CSE', 'ECE', 'ME', 'AI&DS'].map((b) => (
                  <option key={b}>{b}</option>
                ))}
              </Select>
            </Field>
            <Field label="Semester">
              <Select {...register('semester')}>
                {[1, 2, 3, 4, 5, 6, 7, 8].map((s) => (
                  <option key={s}>{s}</option>
                ))}
              </Select>
            </Field>
            <Field label="Hostel room">
              <Input {...register('roomNo')} placeholder="K-214" />
            </Field>
          </>
        )}
        {role === 'admin' && (
          <Field label="Office" className="col-span-2">
            <Select {...register('department')}>
              <option>Hostel</option>
              <option>Academic</option>
              <option>Mess</option>
            </Select>
          </Field>
        )}
        {role === 'faculty' && (
          <Field label="Department" className="col-span-2">
            <Input {...register('department')} placeholder="CSE" />
          </Field>
        )}
        {role === 'cafe' && (
          <Field label="Cafe name" className="col-span-2">
            <Input required {...register('cafeName')} placeholder="Main Canteen" />
          </Field>
        )}
        <Field label="Password" hint="At least 8 characters">
          <Input type="password" required minLength={8} autoComplete="new-password" {...register('password')} />
        </Field>
        <Field label="Confirm" error={formState.errors.confirm?.message}>
          <Input type="password" required autoComplete="new-password" {...register('confirm')} />
        </Field>
        {needsKey && (
          <Field label="Verification key" className="col-span-2" hint="Issued by the admin office. Ask them if you don’t have it.">
            <Input required {...register('signUpKey')} />
          </Field>
        )}
        <Button type="submit" className="col-span-2" loading={formState.isSubmitting}>
          Create account
        </Button>
      </form>
      <p className="mt-6 text-center text-sm text-slate-500">
        Already have an account?{' '}
        <Link to="/login" className="font-medium text-brand-600 hover:underline">
          Sign in
        </Link>
      </p>
    </AuthLayout>
  );
}
