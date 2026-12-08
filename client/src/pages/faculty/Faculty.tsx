import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router';
import { toast } from 'sonner';
import { api, fileUrl } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import type { Availability, FacultyCard, Period, Slot } from '@/lib/types';
import { initials } from '@/lib/utils';
import '@/v1/faculty.css';

const DEPT_NAMES: Record<string, string> = {
  CSE: 'Computer Science Engineering',
  ECE: 'Electronics and Communication',
  MECH: 'Mechanical Engineering',
  DOS: 'Department of Sciences',
  'AI&DS': 'Artificial Intelligence & Data Science',
};
const DAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const MANUAL = [
  { value: 'Auto', label: 'Auto (Timetable)' },
  { value: 'Available', label: 'Available' },
  { value: 'Busy', label: 'Busy' },
  { value: 'In Meeting', label: 'In Meeting' },
  { value: 'On Leave', label: 'Not Available' },
];

export function statusInfo(av?: Availability) {
  if (!av || av.status === 'Hidden') return { cls: 'status-busy', label: 'Timetable Hidden' };
  if (av.status === 'Available') return { cls: 'status-available', label: 'Available' };
  if (av.status === 'In Meeting') return { cls: 'status-meeting', label: 'In Meeting' };
  return { cls: 'status-busy', label: av.status };
}

export function FacultyAvatar({ name, url, className, size }: { name: string; url: string | null; className: string; size: number }) {
  if (url) return <img className={className} src={fileUrl(url)} alt={name} />;
  const hue = [...name].reduce((h, c) => h + c.charCodeAt(0), 0) % 360;
  return (
    <div className={className} aria-label={name} style={{ display: 'grid', placeItems: 'center', background: `hsl(${hue} 55% 88%)`, color: `hsl(${hue} 45% 28%)`, fontWeight: 700, fontSize: size * 0.36 }}>
      {initials(name)}
    </div>
  );
}

function DetailModal({ id, onClose }: { id: string; onClose: () => void }) {
  const { user } = useAuth();
  const [slot, setSlot] = useState<{ day: string; period: string } | null>(null);
  const [reason, setReason] = useState('');
  const { data, isLoading, isError } = useQuery({
    queryKey: ['faculty-tt', id],
    queryFn: () => api.get<{ faculty: FacultyCard; periods: Period[]; slots: Slot[]; hidden: boolean; availability: Availability }>(`/faculty/${id}/timetable`),
  });
  const book = useMutation({
    mutationFn: () => api.post('/faculty/appointments', { facultyId: id, day: slot!.day, period: slot!.period, reason }),
    onSuccess: () => {
      toast.success('Request sent successfully! Faculty will be notified.');
      setSlot(null);
      setReason('');
    },
    onError: (e) => toast.error(e instanceof Error ? e.message : 'Could not send request'),
  });

  const content = () => {
    if (isLoading) return <div style={{ textAlign: 'center', padding: '3rem' }}><i className="fas fa-spinner fa-spin" style={{ fontSize: '2rem', color: '#2dd4bf' }} /></div>;
    if (isError || !data) return <p style={{ textAlign: 'center', color: 'red', padding: '2rem' }}>Could not load timetable. Please try again.</p>;
    const { faculty: f, availability: cs, periods, slots } = data;
    let csClass = 'cs-available', csIcon = 'fa-check-circle', csText = 'Currently Available';
    if (cs.status === 'In Class' || cs.status === 'In Lab') [csClass, csIcon, csText] = ['cs-busy', 'fa-chalkboard-teacher', `${cs.status}: ${cs.subject ?? ''}`];
    if (cs.status === 'In Meeting') [csClass, csIcon, csText] = ['cs-meeting', 'fa-comments', 'Currently In Meeting'];
    if (cs.status === 'Off Hours' || cs.status === 'Unavailable' || cs.status === 'On Leave') [csClass, csIcon, csText] = ['cs-busy', 'fa-calendar-alt', cs.detail || `Not Available (${cs.status})`];
    if (cs.status === 'Busy') [csClass, csIcon, csText] = ['cs-busy', 'fa-ban', cs.detail || 'Currently Busy'];
    if (cs.status === 'Hidden') [csClass, csIcon, csText] = ['cs-hidden', 'fa-eye-slash', 'Timetable Private'];
    const canBook = user?.role === 'student';
    return (
      <>
        <div className="modal-faculty-header">
          <FacultyAvatar className="modal-avatar" name={f.fullName} url={f.avatarUrl} size={80} />
          <div>
            <div style={{ display: 'flex', alignItems: 'center', gap: '1rem', flexWrap: 'wrap' }}>
              <h2>{f.fullName}</h2>
              {cs.location && (
                <span className="location-pill">
                  <i className="fas fa-map-marker-alt" /> {cs.location}
                </span>
              )}
            </div>
            <p>
              {f.designation} &bull; {f.department} &bull; Cabin {f.cabin || 'N/A'}
            </p>
          </div>
        </div>
        <div className={`current-status-bar ${csClass}`}>
          <i className={`fas ${csIcon} cs-icon`} />
          <span>
            {csText}
            {cs.until ? ` · until ${cs.until}` : ''}
          </span>
        </div>
        {cs.status !== 'Hidden' ? (
          <>
            <p className="weekly-title">
              <i className="fas fa-calendar-week" /> &nbsp;Weekly Timetable
            </p>
            <div className="tt-grid">
              <table className="tt-table">
                <thead>
                  <tr>
                    <th>Period</th>
                    {DAYS.map((d) => (
                      <th key={d}>{d}</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {periods.map((p) => (
                    <tr key={p.period}>
                      <td style={{ fontWeight: 700, color: '#0f172a' }}>
                        {p.period}
                        <div style={{ fontSize: '.6rem', color: '#64748b', fontWeight: 500 }}>
                          {p.start_time}–{p.end_time}
                        </div>
                      </td>
                      {DAYS.map((d) => {
                        const s = slots.find((x) => x.day === d && x.period === p.period);
                        if (!s)
                          return (
                            <td key={d} className="tt-cell-free">
                              —
                              {canBook && (
                                <button className="btn-request-slot" style={{ marginInline: 'auto' }} onClick={() => setSlot({ day: d, period: p.period })}>
                                  Request
                                </button>
                              )}
                            </td>
                          );
                        return (
                          <td key={d}>
                            <span className={s.type === 'meeting' ? 'tt-cell-meeting' : 'tt-cell-busy'}>
                              <span style={{ fontWeight: 600, display: 'block' }}>{s.subject}</span>
                              {s.location && <div style={{ fontSize: '.65rem', color: '#b45309', fontWeight: 700, marginTop: '.1rem' }}>{s.location}</div>}
                            </span>
                          </td>
                        );
                      })}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </>
        ) : (
          <p style={{ color: '#64748b', textAlign: 'center', padding: '2rem' }}>This faculty has set their timetable to private.</p>
        )}
        {canBook && (
          <div className={`appt-form${slot ? ' open' : ''}`}>
            <h4>
              <i className="fas fa-calendar-plus" /> Request Appointment {slot && `· ${slot.day}, ${slot.period}`}
            </h4>
            <div className="form-row">
              <input type="text" value={user?.fullName ?? ''} readOnly />
              <input type="text" value={user?.idNumber ?? ''} readOnly placeholder="Roll Number" />
            </div>
            <input type="text" placeholder="Reason for meeting (e.g. Project doubt)" style={{ marginBottom: '1rem' }} value={reason} onChange={(e) => setReason(e.target.value)} />
            <button disabled={book.isPending || reason.trim().length < 5} onClick={() => book.mutate()}>
              {book.isPending ? (
                <>
                  <i className="fas fa-spinner fa-spin" /> Submitting...
                </>
              ) : (
                'Confirm Request'
              )}
            </button>
          </div>
        )}
        {!user && (
          <p style={{ textAlign: 'center', marginTop: '1rem', fontSize: '.85rem', color: '#64748b' }}>
            <Link to="/login">Log in</Link> as a student to request an appointment in a free period.
          </p>
        )}
      </>
    );
  };

  return (
    <div className="modal-overlay open" onClick={(e) => e.target === e.currentTarget && onClose()}>
      <div className="modal">
        <button className="modal-close" onClick={onClose} aria-label="Close">
          <i className="fas fa-times" />
        </button>
        {content()}
      </div>
    </div>
  );
}

function ManagePresence() {
  const { user, setUser } = useAuth();
  const qc = useQueryClient();
  const [manual, setManual] = useState(user?.manualStatus || 'Auto');
  const setStatus = useMutation({
    mutationFn: (status: string) => api.put('/faculty/me/status', { status }),
    onSuccess: (_r, status) => {
      setManual(status);
      if (user) setUser({ ...user, manualStatus: status });
      toast.success(`Status updated to ${status}`);
      qc.invalidateQueries({ queryKey: ['faculty'] });
    },
  });
  const upload = async (file?: File) => {
    if (!file || !user) return;
    const fd = new FormData();
    fd.append('avatar', file);
    try {
      const { avatarUrl } = await api.post<{ avatarUrl: string }>('/auth/me/avatar', fd);
      setUser({ ...user, avatarUrl });
      toast.success('Profile photo updated successfully!');
      qc.invalidateQueries({ queryKey: ['faculty'] });
    } catch (e) {
      toast.error(e instanceof Error ? e.message : 'Upload failed');
    }
  };
  if (!user) return null;
  return (
    <section className="container" style={{ marginBottom: '2rem' }}>
      <div style={{ background: 'white', border: '1px solid #e2e8f0', borderRadius: '1.5rem', padding: '2rem', boxShadow: '0 4px 20px rgba(0,0,0,0.05)' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '1.5rem' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '1.5rem' }}>
            <div style={{ position: 'relative' }}>
              <FacultyAvatar className="mgmt-avatar" name={user.fullName} url={user.avatarUrl} size={100} />
              <label style={{ position: 'absolute', bottom: 0, right: 0, background: '#2dd4bf', color: '#0f172a', width: 30, height: 30, borderRadius: '50%', display: 'flex', alignItems: 'center', justifyContent: 'center', cursor: 'pointer', border: '2px solid white' }}>
                <i className="fas fa-camera" />
                <input type="file" style={{ display: 'none' }} accept="image/png,image/jpeg,image/webp" onChange={(e) => upload(e.target.files?.[0])} />
              </label>
            </div>
            <div>
              <h2 style={{ fontSize: '1.5rem', color: '#0f172a' }}>Manage My Presence</h2>
              <p style={{ color: '#64748b' }}>
                Set your current availability status for students · <Link to="/profile/schedule">My schedule &amp; requests</Link>
              </p>
            </div>
          </div>
          <div style={{ display: 'flex', gap: '0.8rem', flexWrap: 'wrap' }}>
            {MANUAL.map((m) => (
              <button key={m.value} className={`status-btn${manual === m.value ? ' active-status' : ''}`} disabled={setStatus.isPending} onClick={() => setStatus.mutate(m.value)}>
                {m.label}
              </button>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}

/** v1 Faculty_Aval.html: who's free right now, grouped by department. */
export default function Faculty() {
  const { user } = useAuth();
  const { id } = useParams();
  const navigate = useNavigate();
  const [term, setTerm] = useState('');
  const [dept, setDept] = useState('all');
  const { data, isLoading, isError } = useQuery({
    queryKey: ['faculty'],
    queryFn: () => api.get<{ faculty: FacultyCard[] }>('/faculty').then((r) => r.faculty),
    refetchInterval: 60_000,
  });
  const academicAdmin = user?.role === 'admin' && user.department === 'Academic';
  const t = term.toLowerCase();
  const list = (data ?? []).filter(
    (f) => (dept === 'all' || f.department === dept) && (f.fullName.toLowerCase().includes(t) || f.focusAreas.toLowerCase().includes(t) || f.cabin.toLowerCase().includes(t)),
  );
  const groups = list.reduce<Record<string, FacultyCard[]>>((acc, f) => ((acc[f.department || 'Other'] ??= []).push(f), acc), {});
  const depts = [...new Set((data ?? []).map((f) => f.department))].filter(Boolean);

  return (
    <div className="v1-faculty">
      <header className="main-header">
        <div className="container header-flex">
          <div style={{ display: 'flex', alignItems: 'center', gap: '1.5rem' }}>
            <Link to="/" className="home-btn">
              <i className="fas fa-home" />
              Home
            </Link>
            <h1>OneCampus</h1>
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: '1rem' }}>
            {academicAdmin ? (
              <>
                <span className="role-tag" style={{ background: '#dcfce7', color: '#166534' }}>
                  Academic Admin
                </span>
                <Link to="/faculty/admin" className="admin-view-btn">
                  <i className="fas fa-shield-alt" /> SYSTEM ADMIN VIEW
                </Link>
              </>
            ) : user?.role === 'faculty' ? (
              <span className="role-tag role-faculty">Faculty View</span>
            ) : (
              <span className="role-tag role-student">{user ? 'Student View' : 'Guest View'}</span>
            )}
            <Link to={user ? '/profile' : '/login'} className="profile-logo" aria-label="Profile">
              <i className="fas fa-user-circle" />
            </Link>
          </div>
        </div>
      </header>

      <section className="container search-section">
        <div className="search-container">
          <i className="fas fa-search" style={{ color: 'var(--text-muted)' }} />
          <input type="text" placeholder="Search by name, expertise, or cabin..." value={term} onChange={(e) => setTerm(e.target.value)} />
          <select value={dept} onChange={(e) => setDept(e.target.value)}>
            <option value="all">All Departments</option>
            {depts.map((d) => (
              <option key={d} value={d}>
                {DEPT_NAMES[d] ?? d}
              </option>
            ))}
          </select>
        </div>
      </section>

      {user?.role === 'faculty' && <ManagePresence />}

      <nav className="sticky-nav">
        <div className="container">
          <ul>
            {Object.keys(groups).map((d) => (
              <li key={d}>
                <a href={`#${d.toLowerCase()}`}>{d}</a>
              </li>
            ))}
          </ul>
        </div>
      </nav>

      <main className="container">
        {isLoading && (
          <div style={{ textAlign: 'center', padding: 100 }}>
            <i className="fas fa-spinner fa-spin" style={{ fontSize: '3rem', color: 'var(--accent-teal)' }} />
            <p style={{ marginTop: '1rem', fontWeight: 500 }}>Connecting to Campus Database...</p>
          </div>
        )}
        {isError && <p style={{ textAlign: 'center', color: 'red', padding: '4rem' }}>Connection error. Please try again.</p>}
        {data && !list.length && (
          <div style={{ textAlign: 'center', padding: 100 }}>
            <i className="fas fa-search-minus" style={{ fontSize: '3rem', opacity: 0.2 }} />
            <p>No matches found.</p>
          </div>
        )}
        {Object.entries(groups).map(([d, people]) => (
          <section key={d} id={d.toLowerCase()} className="faculty-section">
            <h2 className="section-title">
              <i className="fas fa-university" style={{ color: 'var(--accent-teal)' }} /> {DEPT_NAMES[d] ?? d}
            </h2>
            <div className="faculty-grid">
              {people.map((f) => {
                const { cls, label } = statusInfo(f.availability);
                return (
                  <div key={f._id} className="faculty-card" onClick={() => navigate(`/faculty/${f._id}`)}>
                    <div className="card-top">
                      <FacultyAvatar className="card-image" name={f.fullName} url={f.avatarUrl} size={64} />
                      <div className="faculty-header-info">
                        <h3>{f.fullName}</h3>
                        <p>{f.designation}</p>
                      </div>
                    </div>
                    <ul className="info-list">
                      <li>
                        <i className="fas fa-envelope" /> {f.email}
                      </li>
                      <li>
                        <i className="fas fa-door-open" /> Cabin: {f.cabin || 'N/A'}
                      </li>
                      <li>
                        <i className="fas fa-microscope" /> {f.focusAreas || 'N/A'}
                      </li>
                      <li style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', marginTop: '1rem' }}>
                        <span style={{ fontWeight: 600, fontSize: '0.85rem' }}>Status</span>
                        <span className={`status-badge ${cls}`}>{label}</span>
                        {f.availability.until && <span style={{ fontSize: '.72rem', color: '#64748b' }}>until {f.availability.until}</span>}
                      </li>
                    </ul>
                  </div>
                );
              })}
            </div>
          </section>
        ))}
      </main>

      <footer>
        <div className="container">
          <p>&copy; {new Date().getFullYear()} OneCampus - Faculty Availability Portal</p>
        </div>
      </footer>

      {id && <DetailModal id={id} onClose={() => navigate('/faculty')} />}
    </div>
  );
}
