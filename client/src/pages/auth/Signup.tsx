import { useState, type FormEvent, type ReactNode } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router';
import { toast } from 'sonner';
import { AuthLayout } from './AuthLayout';
import { api } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import type { User } from '@/lib/types';

type Role = 'student' | 'faculty' | 'admin' | 'tpo' | 'cafe';

function Group({ icon, children, style }: { icon: string; children: ReactNode; style?: React.CSSProperties }) {
  return (
    <div className="input-group" style={style}>
      <i className={`fa-solid ${icon}`} />
      {children}
    </div>
  );
}

function Radios<T extends string>({ name, value, options, onChange }: { name: string; value: T; options: { value: T; label: string }[]; onChange: (v: T) => void }) {
  return (
    <div className="radio-group">
      {options.map((o) => (
        <label key={o.value} className="radio-container">
          <input type="radio" name={name} value={o.value} checked={value === o.value} onChange={() => onChange(o.value)} />
          <span className="radio-checkmark" />
          {o.label}
        </label>
      ))}
    </div>
  );
}

export default function Signup() {
  const [params] = useSearchParams();
  const vendor = params.get('as') === 'vendor';
  const { setUser } = useAuth();
  const navigate = useNavigate();
  const [role, setRole] = useState<Role>(vendor ? 'cafe' : 'student');
  const [f, setF] = useState<Record<string, string>>({ studentDept: 'CSE', adminDept: 'Academic' });
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const set = (k: string) => (e: { target: { value: string } }) => setF((prev) => ({ ...prev, [k]: e.target.value }));
  const val = (k: string) => f[k] ?? '';

  const onSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError('');
    if (val('password') !== val('confirmPassword')) return setError('Passwords do not match');
    if (val('password').length < 8) return setError('Password must be at least 8 characters');
    const body: Record<string, unknown> = {
      role,
      fullName: val('fullName').trim(),
      email: val('email').trim(),
      password: val('password'),
      signUpKey: val('signUpKey') || undefined,
    };
    if (role === 'cafe') body.cafeName = val('cafeName').trim();
    else {
      Object.assign(body, { idNumber: val('idNumber'), dob: val('dob') || undefined, phone: val('phone'), gender: val('gender'), address: val('address') });
    }
    if (role === 'student')
      Object.assign(body, {
        roomNo: val('roomNo'),
        hostelName: val('hostelName'),
        department: val('studentDept'),
        branch: val('studentDept'),
        semester: val('semester') || undefined,
        graduationYear: val('graduationYear') || undefined,
      });
    if (role === 'faculty') Object.assign(body, { cadre: val('cadre'), designation: val('cadre'), department: val('facultyDepartment'), focusAreas: val('focusAreas') });
    if (role === 'admin') body.department = val('adminDept');
    if (role === 'tpo') body.position = val('tpoPosition');

    setBusy(true);
    try {
      const { user } = await api.post<{ user: User }>('/auth/signup', body);
      setUser(user);
      toast.success('Account created');
      navigate(user.role === 'cafe' ? '/vendor' : '/', { replace: true });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Signup failed');
    } finally {
      setBusy(false);
    }
  };

  return (
    <AuthLayout icon={vendor ? 'fa-store' : 'fa-user-plus'} wide>
      <h2>{vendor ? 'Vendor Registration' : 'Create Account'}</h2>
      <form onSubmit={onSubmit}>
        {vendor ? (
          <>
            <Group icon="fa-user">
              <input placeholder="Full Name" value={val('fullName')} onChange={set('fullName')} required />
            </Group>
            <Group icon="fa-store">
              <input placeholder="Cafe Name (e.g., Sai Food Court)" value={val('cafeName')} onChange={set('cafeName')} required />
            </Group>
            <Group icon="fa-envelope">
              <input type="email" placeholder="Email Address" value={val('email')} onChange={set('email')} required />
            </Group>
          </>
        ) : (
          <>
            <div className="form-grid">
              <Group icon="fa-user">
                <input placeholder="Full Name" value={val('fullName')} onChange={set('fullName')} required />
              </Group>
              <Group icon="fa-id-card">
                <input placeholder="ID Number" value={val('idNumber')} onChange={set('idNumber')} required={role === 'student'} />
              </Group>
              <Group icon="fa-calendar">
                <input type="date" className="date-input" title={role === 'faculty' ? 'Date of Joining' : 'Date of Birth'} value={val('dob')} onChange={set('dob')} />
              </Group>
              <Group icon="fa-phone">
                <input type="tel" placeholder="Phone Number" value={val('phone')} onChange={set('phone')} />
              </Group>
            </div>
            <Group icon="fa-envelope">
              <input type="email" placeholder="Email Address" value={val('email')} onChange={set('email')} required />
            </Group>
            <Group icon="fa-venus-mars">
              <select value={val('gender')} onChange={set('gender')}>
                <option value="" disabled>
                  Select Gender
                </option>
                <option value="male">Male</option>
                <option value="female">Female</option>
                <option value="other">Other</option>
              </select>
            </Group>
            <Group icon="fa-location-dot">
              <textarea placeholder="Address for Communication" rows={2} value={val('address')} onChange={set('address')} />
            </Group>

            <div className="role-selection">
              <label>Register as:</label>
              <Radios
                name="role"
                value={role}
                onChange={setRole}
                options={[
                  { value: 'student', label: 'Student' },
                  { value: 'faculty', label: 'Faculty' },
                  { value: 'admin', label: 'Admin' },
                  { value: 'tpo', label: 'TPO' },
                ]}
              />
            </div>

            {role === 'student' && (
              <div className="role-fields" key="student">
                <div className="form-grid">
                  <Group icon="fa-door-open">
                    <input placeholder="Room No" value={val('roomNo')} onChange={set('roomNo')} />
                  </Group>
                  <Group icon="fa-building">
                    <input placeholder="Hostel Name" value={val('hostelName')} onChange={set('hostelName')} />
                  </Group>
                </div>
                <label className="field-label">Department (Branch):</label>
                <Radios
                  name="studentDept"
                  value={val('studentDept')}
                  onChange={(v) => setF((p) => ({ ...p, studentDept: v }))}
                  options={['CSE', 'AI&DS', 'ECE', 'MECH'].map((d) => ({ value: d, label: d }))}
                />
                <Group icon="fa-layer-group">
                  <select value={val('semester')} onChange={set('semester')}>
                    <option value="" disabled>
                      Select Current Semester
                    </option>
                    {[1, 2, 3, 4, 5, 6, 7, 8].map((s) => (
                      <option key={s} value={s}>
                        {s}
                        {s === 1 ? 'st' : s === 2 ? 'nd' : s === 3 ? 'rd' : 'th'} Semester
                      </option>
                    ))}
                  </select>
                </Group>
                <Group icon="fa-graduation-cap">
                  <input type="number" placeholder="Graduation Year" min={2000} max={2100} value={val('graduationYear')} onChange={set('graduationYear')} />
                </Group>
              </div>
            )}
            {role === 'faculty' && (
              <div className="role-fields" key="faculty">
                <Group icon="fa-briefcase">
                  <input placeholder="Cadre (e.g., Professor, Assoc. Prof)" value={val('cadre')} onChange={set('cadre')} />
                </Group>
                <Group icon="fa-book">
                  <input placeholder="Department" value={val('facultyDepartment')} onChange={set('facultyDepartment')} />
                </Group>
                <Group icon="fa-microscope">
                  <input placeholder="Focus Areas" value={val('focusAreas')} onChange={set('focusAreas')} />
                </Group>
              </div>
            )}
            {role === 'admin' && (
              <div className="role-fields" key="admin">
                <label className="field-label">Admin Department:</label>
                <Radios
                  name="adminDept"
                  value={val('adminDept')}
                  onChange={(v) => setF((p) => ({ ...p, adminDept: v }))}
                  options={['Academic', 'Hostel', 'Mess'].map((d) => ({ value: d, label: d }))}
                />
              </div>
            )}
            {role === 'tpo' && (
              <div className="role-fields" key="tpo">
                <Group icon="fa-user-tie">
                  <input placeholder="Position (e.g., Head - T&P)" value={val('tpoPosition')} onChange={set('tpoPosition')} />
                </Group>
              </div>
            )}
          </>
        )}

        {role !== 'student' && (
          <div className="input-group" style={{ border: '1px solid #ff9f1c', borderRadius: 30 }}>
            <i className="fa-solid fa-key" style={{ color: '#ff9f1c' }} />
            <input type="password" placeholder={vendor ? 'Vendor Signup Key' : 'Role Verification Key'} value={val('signUpKey')} onChange={set('signUpKey')} required />
          </div>
        )}
        <Group icon="fa-lock">
          <input type="password" placeholder="Password (min 8 characters)" autoComplete="new-password" value={val('password')} onChange={set('password')} required minLength={8} />
        </Group>
        <Group icon="fa-lock">
          <input type="password" placeholder="Confirm Password" autoComplete="new-password" value={val('confirmPassword')} onChange={set('confirmPassword')} required minLength={8} />
        </Group>
        {error && <div className="form-error">{error}</div>}
        <button type="submit" className="signin-btn" disabled={busy}>
          {busy ? 'Creating...' : vendor ? 'Register Cafe' : 'Create Account'}
        </button>
      </form>
      <div className="divider" />
      <Link to={vendor ? '/login?as=vendor' : '/login'} className="create-account-btn" style={{ textDecoration: 'none', display: 'block', lineHeight: '20px' }}>
        Already have an account? Login
      </Link>
    </AuthLayout>
  );
}
