import { zodResolver } from '@hookform/resolvers/zod';
import { BookOpen, Briefcase, Building, ChefHat, GraduationCap, Shield } from 'lucide-react';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { Link, useLocation, useNavigate } from 'react-router';
import { toast } from 'sonner';
import { z } from 'zod';
import { AuthLayout } from './AuthLayout';
import { Button, Field, Input } from '@/components/ui';
import { useAuth } from '@/lib/auth';

const schema = z.object({ email: z.string().email('Enter a valid email'), password: z.string().min(1, 'Enter your password') });
type Form = z.infer<typeof schema>;

const DEMO_PASSWORD = 'onecampus123';
const DEMOS = [
  { label: 'Student', email: 'student@onecampus.demo', icon: GraduationCap },
  { label: 'Faculty', email: 'faculty@onecampus.demo', icon: BookOpen },
  { label: 'Cafe vendor', email: 'canteen@onecampus.demo', icon: ChefHat },
  { label: 'Hostel warden', email: 'hostel@onecampus.demo', icon: Building },
  { label: 'Academic admin', email: 'academic@onecampus.demo', icon: Shield },
  { label: 'Placement officer', email: 'tpo@onecampus.demo', icon: Briefcase },
];

export default function Login() {
  const { login } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [demoLoading, setDemoLoading] = useState<string | null>(null);
  const { register, handleSubmit, formState } = useForm<Form>({ resolver: zodResolver(schema) });
  const next = (location.state as { from?: string } | null)?.from ?? '/app';

  const signIn = async (email: string, password: string) => {
    try {
      const user = await login(email, password);
      toast.success(`Welcome, ${user.fullName.replace(/^Dr\.\s*/, '').split(' ')[0]}`);
      navigate(next, { replace: true });
    } catch (e) {
      toast.error(e instanceof Error ? e.message : 'Sign-in failed');
    }
  };

  return (
    <AuthLayout title="Sign in" subtitle="Use your campus account, or explore with a demo role.">
      <p className="mb-3 text-xs font-medium tracking-wide text-slate-500 uppercase">One-click demo</p>
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
        {DEMOS.map(({ label, email, icon: Icon }) => (
          <button
            key={email}
            type="button"
            disabled={!!demoLoading}
            onClick={async () => {
              setDemoLoading(email);
              await signIn(email, DEMO_PASSWORD);
              setDemoLoading(null);
            }}
            className="flex flex-col items-center gap-1.5 rounded-xl border border-slate-200 p-3 text-xs font-medium text-slate-600 transition hover:border-brand-300 hover:bg-brand-50 hover:text-brand-700 disabled:opacity-60 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-brand-500/10"
          >
            <Icon className={demoLoading === email ? 'size-5 animate-pulse' : 'size-5'} />
            {label}
          </button>
        ))}
      </div>
      <div className="my-6 flex items-center gap-3 text-xs text-slate-400">
        <div className="h-px flex-1 bg-slate-200 dark:bg-slate-800" /> or with email <div className="h-px flex-1 bg-slate-200 dark:bg-slate-800" />
      </div>
      <form onSubmit={handleSubmit((v) => signIn(v.email, v.password))} className="space-y-4" noValidate>
        <Field label="Email" error={formState.errors.email?.message}>
          <Input type="email" autoComplete="email" placeholder="you@college.edu" {...register('email')} />
        </Field>
        <Field label="Password" error={formState.errors.password?.message}>
          <Input type="password" autoComplete="current-password" {...register('password')} />
        </Field>
        <Button type="submit" className="w-full" loading={formState.isSubmitting}>
          Sign in
        </Button>
      </form>
      <p className="mt-6 text-center text-sm text-slate-500">
        New here?{' '}
        <Link to="/signup" className="font-medium text-brand-600 hover:underline">
          Create an account
        </Link>
      </p>
    </AuthLayout>
  );
}
