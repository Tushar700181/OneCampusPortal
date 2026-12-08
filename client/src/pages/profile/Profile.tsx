import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useRef, useState, type FormEvent, type ReactNode } from 'react';
import { Link, NavLink, useParams } from 'react-router';
import { toast } from 'sonner';
import { api } from '@/lib/api';
import { useAuth, useUser } from '@/lib/auth';
import type { Appointment, Availability, Period, Slot, User } from '@/lib/types';
import { timeAgo } from '@/lib/utils';
import { FacultyAvatar, statusInfo } from '@/pages/faculty/Faculty';
import { useLogout } from '@/v1/common';
import '@/v1/profile.css';

const DAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const STATUSES = ['Auto', 'Available', 'Busy', 'In Meeting', 'On Leave'];
const SEM = ['', '1st', '2nd', '3rd', '4th', '5th', '6th', '7th', '8th'];

/** v1's profile_glass.html / faculty_profile_glass.html: dark sidebar, glass panel, info boxes. */
export default function Profile() {
  const user = useUser();
  const { tab = 'profile' } = useParams();
  const logout = useLogout();
  const isFaculty = user.role === 'faculty';
  const title = user.role === 'tpo' ? 'TPO Profile' : `${user.role[0].toUpperCase()}${user.role.slice(1)} Profile`;

  const links: { to: string; icon: string; label: string; show: boolean; external?: boolean }[] = [
    { to: '/profile', icon: 'fa-regular fa-user', label: 'Profile', show: true },
    { to: '/profile/edit', icon: 'fa-solid fa-pen-to-square', label: 'Edit Details', show: true },
    { to: '/profile/schedule', icon: 'fa-solid fa-calendar', label: 'My Schedule', show: isFaculty },
    { to: '/profile/security', icon: 'fa-solid fa-shield-halved', label: 'Security', show: true },
    { to: '/complaints', icon: 'fa-solid fa-ticket-simple', label: 'Complaints', show: user.role === 'student' || isFaculty, external: true },
    { to: '/complaints/admin', icon: 'fa-solid fa-ticket-simple', label: 'Complaints', show: user.role === 'admin', external: true },
    { to: '/leave', icon: 'fa-solid fa-file-signature', label: 'Leave Form', show: user.role === 'student', external: true },
    { to: '/leave/admin', icon: 'fa-solid fa-file-signature', label: 'Leave Requests', show: user.role === 'admin' && user.department !== 'Academic', external: true },
    { to: '/admin', icon: 'fa-solid fa-user-graduate', label: 'Batch Promotion', show: user.role === 'admin' && user.department === 'Academic', external: true },
    { to: '/faculty', icon: 'fa-solid fa-chalkboard-user', label: 'Faculty', show: user.role === 'student' || isFaculty, external: true },
  ];

  return (
    <div className="v1-profile tw">
      <div className="glass-wrapper">
        <nav className="sidebar">
          <div className="brand">
            <i className="fa-solid fa-circle-notch" />
            ONE CAMPUS
          </div>
          <ul className="nav-menu">
            {links
              .filter((l) => l.show)
              .map((l) => (
                <li key={l.to} className="nav-item">
                  <NavLink to={l.to} end className={({ isActive }) => `nav-link${isActive && !l.external ? ' active' : ''}`}>
                    <i className={l.icon} />
                    {l.label}
                  </NavLink>
                </li>
              ))}
          </ul>
          <div className="nav-item">
            <Link to="/" className="nav-link" title="Back to Home">
              <i className="fa-solid fa-house" />
              <span>Home</span>
            </Link>
          </div>
          <div className="nav-item" style={{ marginBottom: 0 }}>
            <button type="button" className="nav-link logout-link" onClick={logout}>
              <i className="fa-solid fa-right-from-bracket" />
              <span>Logout</span>
            </button>
          </div>
        </nav>

        <main className="main-content">
          {tab === 'edit' ? (
            <EditDetails user={user} />
          ) : tab === 'security' ? (
            <Security />
          ) : tab === 'schedule' && isFaculty ? (
            <Schedule user={user} />
          ) : (
            <Overview user={user} title={title} />
          )}
        </main>
      </div>
    </div>
  );
}

function Header({ title, sub }: { title: string; sub: string }) {
  return (
    <header className="header">
      <div className="page-title">
        <h1>{title}</h1>
        <p>{sub}</p>
      </div>
    </header>
  );
}

function Info({ label, value, full }: { label: string; value?: ReactNode; full?: boolean }) {
  return (
    <div className={`info-box${full ? ' full-width' : ''}`}>
      <label>{label}</label>
      <div className="value">{value || 'N/A'}</div>
    </div>
  );
}

function Overview({ user, title }: { user: User; title: string }) {
  const { setUser } = useAuth();
  const fileRef = useRef<HTMLInputElement>(null);
  const upload = useMutation({
    mutationFn: (file: File) => {
      const fd = new FormData();
      fd.append('avatar', file);
      return api.post<{ avatarUrl: string }>('/auth/me/avatar', fd);
    },
    onSuccess: (r) => {
      setUser({ ...user, avatarUrl: r.avatarUrl });
      toast.success('Photo updated');
    },
    onError: (e) => toast.error(`Upload failed: ${e.message}`),
  });

  const student = user.role === 'student';
  const faculty = user.role === 'faculty';
  const dept = user.role === 'tpo' ? 'Placement Office' : user.department || 'General';
  const pick = () => fileRef.current?.click();

  return (
    <div className="section-view active">
      <Header title={faculty ? 'Faculty Profile' : title} sub={faculty ? 'Department of ' + (user.department ?? 'Engineering') : 'Academic Year 2026-27'} />
      <div className="profile-grid">
        <div className="profile-card">
          <div className="photo-frame">
            <FacultyAvatar name={user.fullName} url={user.avatarUrl} className="photo-img" size={200} />
            <div className="upload-overlay" onClick={pick}>
              <div className="camera-btn-circle">
                <i className={`fa-solid ${upload.isPending ? 'fa-spinner fa-spin' : 'fa-camera'}`} style={{ color: '#fff', fontSize: '1.5rem' }} />
              </div>
            </div>
            <input ref={fileRef} type="file" hidden accept="image/*" onChange={(e) => e.target.files?.[0] && upload.mutate(e.target.files[0])} />
          </div>
          <button className="change-photo-btn" onClick={pick}>
            Change Photo
          </button>
          <div className="core-info">
            <h2>{user.fullName}</h2>
            <span className="role">{faculty ? user.designation || 'Faculty' : dept}</span>
          </div>
          {(student || faculty) && (
            <div className="stats-row">
              <div className="stat">
                <h3>{student ? (user.graduationYear ?? 'N/A') : user.cabin || '---'}</h3>
                <span>{student ? 'Class of' : 'Cabin'}</span>
              </div>
              <div className="stat">
                <h3>{user.department ? user.department.substring(0, 3).toUpperCase() : 'N/A'}</h3>
                <span>Dept</span>
              </div>
            </div>
          )}
        </div>

        <div className="details-section">
          <Info full label="Full Name" value={user.fullName} />
          <Info label={faculty ? 'Faculty ID' : 'ID Number'} value={user.idNumber} />
          <Info label="Email Address" value={user.email} />
          <Info label="Phone Number" value={user.phone} />
          <Info label="Gender" value={user.gender} />
          {student && (
            <>
              <Info label="Hostel" value={user.hostelName} />
              <Info label="Room Number" value={user.roomNo} />
              <Info label="Graduation Year" value={user.graduationYear} />
              <Info label="Branch" value={user.branch} />
              <Info label="Current Semester" value={user.semester ? `${SEM[user.semester] ?? user.semester} Sem` : undefined} />
            </>
          )}
          {faculty && <Info label="Cabin" value={user.cabin} />}
          {user.role === 'admin' && <Info label="Office" value={user.department} />}
          {user.role === 'tpo' && <Info label="Position" value={user.position} />}
          <Info full label={student ? 'Permanent Address' : 'Address'} value={user.address} />
          {faculty && (
            <>
              <Info full label="Department" value={user.department} />
              <Info full label="Focus Areas" value={user.focusAreas} />
            </>
          )}
        </div>
      </div>
    </div>
  );
}

function EditDetails({ user }: { user: User }) {
  const { setUser } = useAuth();
  const [v, setV] = useState({
    fullName: user.fullName,
    phone: user.phone ?? '',
    address: user.address ?? '',
    hostelName: user.hostelName ?? '',
    roomNo: user.roomNo ?? '',
    cabin: user.cabin ?? '',
    focusAreas: user.focusAreas ?? '',
  });
  const fields =
    user.role === 'student'
      ? (['fullName', 'phone', 'hostelName', 'roomNo', 'address'] as const)
      : user.role === 'faculty'
        ? (['fullName', 'phone', 'cabin', 'focusAreas', 'address'] as const)
        : (['fullName', 'phone', 'address'] as const);
  const labels: Record<string, string> = { fullName: 'Full Name', phone: 'Phone Number', hostelName: 'Hostel', roomNo: 'Room Number', cabin: 'Cabin', focusAreas: 'Focus Areas', address: 'Address' };

  const save = useMutation({
    mutationFn: () => api.patch<{ user: User }>('/auth/me', Object.fromEntries(fields.map((k) => [k, v[k]]))),
    onSuccess: (r) => {
      setUser(r.user);
      toast.success('Profile saved');
    },
    onError: (e) => toast.error(e.message),
  });
  const submit = (e: FormEvent) => {
    e.preventDefault();
    save.mutate();
  };

  return (
    <div className="section-view active">
      <Header title="Edit Details" sub="Keep your contact details up to date" />
      <form className="glass-form" onSubmit={submit}>
        <div className="details-section">
          {fields.map((k) => (
            <div key={k} className={`info-box${k === 'address' || k === 'focusAreas' ? ' full-width' : ''}`}>
              <label htmlFor={`f-${k}`}>{labels[k]}</label>
              {k === 'address' || k === 'focusAreas' ? (
                <textarea id={`f-${k}`} className="glass-input" rows={2} value={v[k]} onChange={(e) => setV({ ...v, [k]: e.target.value })} />
              ) : (
                <input id={`f-${k}`} className="glass-input" value={v[k]} onChange={(e) => setV({ ...v, [k]: e.target.value })} />
              )}
            </div>
          ))}
          <p className="glass-note full-width">
            <i className="fa-solid fa-circle-info" /> ID number, email, department and semester are managed by the college office.
          </p>
        </div>
        <button className="btn-premium-gradient glass-btn" disabled={save.isPending}>
          <i className={`fa-solid ${save.isPending ? 'fa-spinner fa-spin' : 'fa-floppy-disk'}`} /> Save Changes
        </button>
      </form>
    </div>
  );
}

function Security() {
  const [v, setV] = useState({ currentPassword: '', newPassword: '', confirm: '' });
  const change = useMutation({
    mutationFn: () => api.post('/auth/me/password', { currentPassword: v.currentPassword, newPassword: v.newPassword }),
    onSuccess: () => {
      toast.success('Password changed');
      setV({ currentPassword: '', newPassword: '', confirm: '' });
    },
    onError: (e) => toast.error(e.message),
  });
  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (v.newPassword.length < 8) return toast.error('New password must be at least 8 characters');
    if (v.newPassword !== v.confirm) return toast.error('Passwords do not match');
    change.mutate();
  };
  return (
    <div className="section-view active">
      <Header title="Security" sub="Change the password you sign in with" />
      <form className="glass-form" onSubmit={submit} style={{ maxWidth: 520 }}>
        <div className="details-section" style={{ gridTemplateColumns: '1fr' }}>
          {(
            [
              ['currentPassword', 'Current Password'],
              ['newPassword', 'New Password'],
              ['confirm', 'Confirm New Password'],
            ] as const
          ).map(([k, label]) => (
            <div key={k} className="info-box">
              <label htmlFor={`p-${k}`}>{label}</label>
              <input id={`p-${k}`} type="password" className="glass-input" required autoComplete={k === 'currentPassword' ? 'current-password' : 'new-password'} value={v[k]} onChange={(e) => setV({ ...v, [k]: e.target.value })} />
            </div>
          ))}
        </div>
        <button className="btn-premium-gradient glass-btn" disabled={change.isPending}>
          <i className={`fa-solid ${change.isPending ? 'fa-spinner fa-spin' : 'fa-key'}`} /> Update Password
        </button>
      </form>
    </div>
  );
}

type Block = { _id: string; day: string; start: string; end: string; reason: string };

function Schedule({ user }: { user: User }) {
  const { setUser } = useAuth();
  const qc = useQueryClient();
  const tt = useQuery({ queryKey: ['faculty', user._id], queryFn: () => api.get<{ periods: Period[]; slots: Slot[]; availability: Availability }>(`/faculty/${user._id}/timetable`) });
  const appts = useQuery({ queryKey: ['appointments'], queryFn: () => api.get<{ appointments: Appointment[] }>('/faculty/appointments/mine').then((r) => r.appointments) });
  const blocks = useQuery({ queryKey: ['blocks'], queryFn: () => api.get<{ blocks: Block[] }>('/faculty/me/blocks').then((r) => r.blocks) });

  const setStatus = useMutation({
    mutationFn: (status: string) => api.put<{ availability: Availability }>('/faculty/me/status', { status }),
    onSuccess: (r, status) => {
      setUser({ ...user, manualStatus: status });
      qc.setQueryData(['faculty', user._id], (old: object | undefined) => old && { ...old, availability: r.availability });
      qc.invalidateQueries({ queryKey: ['faculty'] });
      toast.success(status === 'Auto' ? 'Status follows your timetable again' : `Status set to ${status}`);
    },
    onError: (e) => toast.error(e.message),
  });
  const visibility = useMutation({
    mutationFn: (showTimetable: boolean) => api.patch<{ user: User }>('/auth/me', { showTimetable }),
    onSuccess: (r) => {
      setUser(r.user);
      toast.success(r.user.showTimetable === false ? 'Timetable hidden from students' : 'Timetable visible to students');
    },
    onError: (e) => toast.error(e.message),
  });
  const respond = useMutation({
    mutationFn: ({ id, status }: { id: string; status: 'accepted' | 'declined' }) => api.patch(`/faculty/appointments/${id}`, { status }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['appointments'] }),
    onError: (e) => toast.error(e.message),
  });
  const [block, setBlock] = useState({ day: 'Mon', start: '15:00', end: '16:00', reason: '' });
  const addBlock = useMutation({
    mutationFn: () => api.post('/faculty/me/blocks', block),
    onSuccess: () => {
      toast.success('Blocked. Students will see you as unavailable then.');
      setBlock({ ...block, reason: '' });
      qc.invalidateQueries({ queryKey: ['blocks'] });
    },
    onError: (e) => toast.error(e.message),
  });
  const delBlock = useMutation({ mutationFn: (id: string) => api.delete(`/faculty/me/blocks/${id}`), onSuccess: () => qc.invalidateQueries({ queryKey: ['blocks'] }) });

  const current = user.manualStatus ?? 'Auto';
  const shown = user.showTimetable !== false;
  const st = statusInfo(tt.data?.availability);
  const today = new Date().toLocaleDateString('en-US', { weekday: 'short' });

  return (
    <div className="section-view active">
      <Header title="My Schedule" sub="What students see on the faculty page comes from here" />

      <div className="sched-grid">
        <div className="glass-card">
          <h3 className="glass-h">
            <i className="fa-solid fa-signal" /> Current Status
          </h3>
          <span className={`status-badge ${st.cls}`}>{st.label}</span>
          {tt.data?.availability.detail && <p className="glass-sub">{tt.data.availability.detail}</p>}
          <p className="glass-label">Override</p>
          <div className="chip-row">
            {STATUSES.map((s) => (
              <button key={s} className={`chip${current === s ? ' on' : ''}`} onClick={() => setStatus.mutate(s)}>
                {s === 'Auto' ? 'Auto (timetable)' : s}
              </button>
            ))}
          </div>
          <label className="toggle-row">
            <input type="checkbox" checked={shown} onChange={(e) => visibility.mutate(e.target.checked)} />
            <span>Show my timetable to students</span>
          </label>
        </div>

        <div className="glass-card">
          <h3 className="glass-h">
            <i className="fa-solid fa-calendar-check" /> Appointment Requests
            {appts.data && appts.data.filter((a) => a.status === 'pending').length > 0 && <span className="count-pill">{appts.data.filter((a) => a.status === 'pending').length} waiting</span>}
          </h3>
          {appts.isLoading && <p className="glass-sub">Loading…</p>}
          {appts.data?.length === 0 && <p className="glass-sub">No requests yet.</p>}
          <ul className="appt-list">
            {appts.data?.slice(0, 8).map((a) => (
              <li key={a._id}>
                <div style={{ minWidth: 0, flex: 1 }}>
                  <strong>{a.studentName}</strong> {a.studentRoll && <span className="muted">· {a.studentRoll}</span>}
                  <div className="muted">
                    {a.day} {a.period} · {a.reason}
                  </div>
                  <div className="tiny">{timeAgo(a.requestedAt)}</div>
                </div>
                {a.status === 'pending' ? (
                  <div className="chip-row">
                    <button className="mini ok" onClick={() => respond.mutate({ id: a._id, status: 'accepted' })}>
                      Accept
                    </button>
                    <button className="mini no" onClick={() => respond.mutate({ id: a._id, status: 'declined' })}>
                      Decline
                    </button>
                  </div>
                ) : (
                  <span className={`appt-status ${a.status}`}>{a.status}</span>
                )}
              </li>
            ))}
          </ul>
        </div>
      </div>

      <div className="glass-card" style={{ marginTop: 20 }}>
        <h3 className="glass-h">
          <i className="fa-solid fa-calendar-week" /> My Week
        </h3>
        {tt.data ? (
          <div className="tt-wrap">
            <table className="tt">
              <thead>
                <tr>
                  <th>Period</th>
                  {DAYS.map((d) => (
                    <th key={d} className={d === today ? 'today' : ''}>
                      {d}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {tt.data.periods.map((p) => (
                  <tr key={p.period}>
                    <td className="per">
                      {p.period}
                      <small>
                        {p.start_time}–{p.end_time}
                      </small>
                    </td>
                    {DAYS.map((d) => {
                      const s = tt.data.slots.find((x) => x.day === d && x.period === p.period);
                      return <td key={d}>{s ? <span className={`slot ${s.type}`}>{s.subject}{s.location && <small>{s.location}</small>}</span> : <span className="free">—</span>}</td>;
                    })}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <p className="glass-sub">Loading timetable…</p>
        )}
        <p className="tiny" style={{ marginTop: 8 }}>
          The Academic office manages the official timetable.
        </p>
      </div>

      <div className="glass-card" style={{ marginTop: 20 }}>
        <h3 className="glass-h">
          <i className="fa-solid fa-ban" /> Personal Blocks
        </h3>
        <p className="glass-sub">Recurring times you’re unavailable outside of classes (research, meetings, lunch).</p>
        <div className="block-form">
          <select className="glass-input" value={block.day} onChange={(e) => setBlock({ ...block, day: e.target.value })} aria-label="Day">
            {DAYS.map((d) => (
              <option key={d}>{d}</option>
            ))}
          </select>
          <input className="glass-input" type="time" value={block.start} onChange={(e) => setBlock({ ...block, start: e.target.value })} aria-label="From" />
          <input className="glass-input" type="time" value={block.end} onChange={(e) => setBlock({ ...block, end: e.target.value })} aria-label="To" />
          <input className="glass-input" value={block.reason} onChange={(e) => setBlock({ ...block, reason: e.target.value })} placeholder="Reason (e.g. Research)" aria-label="Reason" />
          <button className="btn-premium-gradient glass-btn" style={{ marginTop: 0 }} disabled={addBlock.isPending} onClick={() => addBlock.mutate()}>
            <i className="fa-solid fa-plus" /> Add
          </button>
        </div>
        <div className="chip-row" style={{ marginTop: 12 }}>
          {blocks.data?.map((b) => (
            <span key={b._id} className="chip on">
              {b.day} {b.start}–{b.end} {b.reason && `· ${b.reason}`}
              <button className="chip-x" onClick={() => delBlock.mutate(b._id)} aria-label="Remove block">
                <i className="fa-solid fa-xmark" />
              </button>
            </span>
          ))}
        </div>
      </div>
    </div>
  );
}
