import { useState, type FormEvent } from 'react';
import { Link, useLocation, useNavigate, useSearchParams } from 'react-router';
import { toast } from 'sonner';
import { AuthLayout } from './AuthLayout';
import { useAuth } from '@/lib/auth';
import type { User } from '@/lib/types';

const DEMO_PASSWORD = 'onecampus123';
const DEMOS = [
  { label: 'Student', email: 'student@onecampus.demo', icon: 'fa-user-graduate' },
  { label: 'Faculty', email: 'faculty@onecampus.demo', icon: 'fa-chalkboard-user' },
  { label: 'Hostel admin', email: 'hostel@onecampus.demo', icon: 'fa-building' },
  { label: 'Academic admin', email: 'academic@onecampus.demo', icon: 'fa-user-shield' },
  { label: 'TPO', email: 'tpo@onecampus.demo', icon: 'fa-briefcase' },
];
const VENDOR_DEMOS = [
  { label: 'Main Canteen', email: 'canteen@onecampus.demo', icon: 'fa-store' },
  { label: 'Night Cafe', email: 'nightcafe@onecampus.demo', icon: 'fa-moon' },
];

const homeFor = (u: User) => (u.role === 'cafe' ? '/vendor' : '/');

export default function Login() {
  const { login } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [params] = useSearchParams();
  const vendor = params.get('as') === 'vendor';
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const from = (location.state as { from?: string } | null)?.from;

  const signIn = async (e: string, p: string) => {
    setError('');
    if (!e || !p) return setError('Please fill in all fields');
    setBusy(true);
    try {
      const user = await login(e, p);
      if (vendor && user.role !== 'cafe') toast('Signed in, but this is not a vendor account');
      navigate(from && user.role !== 'cafe' ? from : homeFor(user), { replace: true });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to connect to server. Please try again.');
    } finally {
      setBusy(false);
    }
  };

  const onSubmit = (e: FormEvent) => {
    e.preventDefault();
    void signIn(email.trim(), password);
  };

  return (
    <AuthLayout icon={vendor ? 'fa-store' : 'fa-circle-user'}>
      {vendor && (
        <>
          <h2 className="card-title">Vendor Login</h2>
          <p className="card-sub">Manage your cafe orders and menu</p>
        </>
      )}
      <form onSubmit={onSubmit}>
        <div className="input-group">
          <i className="fa-solid fa-envelope" />
          <input type="email" placeholder="Email Address" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} required />
        </div>
        <div className="input-group">
          <i className="fa-solid fa-lock" />
          <input type="password" placeholder="Password" autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} required />
        </div>
        {error && <div className="form-error">{error}</div>}
        <button type="submit" className="signin-btn" disabled={busy}>
          {busy ? 'Signing In...' : vendor ? 'Login as Vendor' : 'Sign In'}
        </button>
      </form>

      <div className="divider" />
      <Link to={vendor ? '/signup?as=vendor' : '/signup'} className="create-account-btn" style={{ textDecoration: 'none', display: 'block' }}>
        {vendor ? 'Register as new Vendor' : 'Create an Account'}
      </Link>
      <div style={{ textAlign: 'center', marginTop: 15 }}>
        <Link to={vendor ? '/login' : '/login?as=vendor'} className="subtle-link">
          {vendor ? (
            <>
              <i className="fa-solid fa-arrow-left" style={{ fontSize: '0.7rem', marginRight: 5 }} /> Back to Main Login
            </>
          ) : (
            'Cafe Owner? Login here'
          )}
        </Link>
      </div>

      <div className="demo-box">
        <p>Demo accounts · one click</p>
        <div className="demo-pills">
          {(vendor ? VENDOR_DEMOS : DEMOS).map((d) => (
            <button key={d.email} type="button" disabled={busy} onClick={() => signIn(d.email, DEMO_PASSWORD)}>
              <i className={`fa-solid ${d.icon}`} /> {d.label}
            </button>
          ))}
        </div>
      </div>
    </AuthLayout>
  );
}
