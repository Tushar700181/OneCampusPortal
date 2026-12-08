import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useState, type FormEvent } from 'react';
import { Link } from 'react-router';
import { toast } from 'sonner';
import { api, fileUrl } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import type { Complaint } from '@/lib/types';
import { initials, roleLabel } from '@/lib/utils';
import { useLogout } from '@/v1/common';
import '@/v1/portal.css';

const CATEGORIES: Record<string, string[]> = {
  Hostel: ['Maintenance', 'Electrical', 'Plumbing', 'Internet', 'Cleanliness', 'Security', 'Other'],
  Mess: ['Food Quality', 'Hygiene', 'Menu', 'Billing', 'Other'],
  Academic: ['Classroom', 'Lab Equipment', 'Timetable', 'Exams', 'Library', 'Other'],
};

function look(status: string) {
  if (status === 'Resolved') return { cls: 'resolved', icon: 'fa-check', width: '100%', color: 'var(--success-color)' };
  if (status === 'In Progress') return { cls: 'pending', icon: 'fa-spinner', width: '50%', color: 'var(--accent-color)' };
  if (status === 'Rejected') return { cls: 'rejected', icon: 'fa-xmark', width: '100%', color: '#ef4444' };
  return { cls: 'pending', icon: 'fa-clock', width: '10%', color: 'var(--warning-color)' };
}

/** v1 student_portal.html: the student's complaint desk (also used by faculty and the TPO). */
export default function StudentPortal() {
  const { user } = useAuth();
  const logout = useLogout();
  const qc = useQueryClient();
  const [view, setView] = useState<'active' | 'past'>('active');
  const [q, setQ] = useState('');
  const [composing, setComposing] = useState(false);
  const [details, setDetails] = useState<Complaint | null>(null);
  const [dept, setDept] = useState<'Hostel' | 'Mess' | 'Academic'>('Hostel');
  const [category, setCategory] = useState(CATEGORIES.Hostel[0]);
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');

  const list = useQuery({ queryKey: ['my-complaints'], queryFn: () => api.get<{ complaints: Complaint[] }>('/complaints/mine').then((r) => r.complaints) });
  const create = useMutation({
    mutationFn: () => api.post<{ complaint: Complaint }>('/complaints', { title, category, description, assignedTo: dept }),
    onSuccess: ({ complaint }) => {
      toast.success(`Complaint ${complaint.code} registered`, { description: `Sent to the ${dept} office` });
      setComposing(false);
      setTitle('');
      setDescription('');
      qc.invalidateQueries({ queryKey: ['my-complaints'] });
    },
    onError: (e) => toast.error(e instanceof Error ? e.message : 'Could not submit'),
  });

  const all = list.data ?? [];
  const closed = (c: Complaint) => c.status === 'Resolved' || c.status === 'Rejected';
  const term = q.toLowerCase();
  const shown = all.filter((c) => (view === 'active' ? !closed(c) : closed(c))).filter((c) => !term || c.title.toLowerCase().includes(term) || c.code.toLowerCase().includes(term) || c.category.toLowerCase().includes(term));
  const total = all.length || 1;
  const inProgress = all.filter((c) => c.status === 'In Progress' || c.status === 'Pending').length;
  const resolved = all.filter((c) => c.status === 'Resolved').length;

  const onSubmit = (e: FormEvent) => {
    e.preventDefault();
    create.mutate();
  };

  return (
    <div className="v1-portal">
      <aside className="sidebar">
        <div className="logo-area">
          <div className="logo-icon">
            <i className="fa-solid fa-cube" />
          </div>
          <span className="logo-text">Portal</span>
        </div>
        <div className="user-profile-summary">
          <div className="avatar">
            {user?.avatarUrl ? (
              <img src={fileUrl(user.avatarUrl)} alt="Profile" />
            ) : (
              <div style={{ width: 48, height: 48, borderRadius: '50%', display: 'grid', placeItems: 'center', background: '#6366f1', color: '#fff', fontWeight: 700 }}>{initials(user?.fullName ?? '')}</div>
            )}
          </div>
          <div className="user-info">
            <div className="user-name">{user?.fullName}</div>
            <div className="user-role">{roleLabel[user?.role ?? 'student']}</div>
          </div>
        </div>
        <nav className="nav-menu">
          <Link to="/" className="nav-link">
            <i className="fa-solid fa-house" />
            <span>Home</span>
          </Link>
          <a href="#" className={`nav-link${view === 'active' ? ' active' : ''}`} onClick={(e) => (e.preventDefault(), setView('active'))}>
            <i className="fa-solid fa-list-ul" />
            <span>Complaint Status</span>
          </a>
          <a href="#" className={`nav-link${view === 'past' ? ' active' : ''}`} onClick={(e) => (e.preventDefault(), setView('past'))}>
            <i className="fa-solid fa-clock-rotate-left" />
            <span>Past Complaints</span>
          </a>
          <Link to="/profile" className="nav-link">
            <i className="fa-regular fa-user" />
            <span>My Profile</span>
          </Link>
          <button className="compose-btn" onClick={() => setComposing(true)}>
            <i className="fa-solid fa-pencil" />
            <span>Register Complaint</span>
          </button>
        </nav>
      </aside>

      <main className="main-content">
        <header className="top-header">
          <div className="search-bar">
            <i className="fa-solid fa-magnifying-glass" />
            <input type="text" placeholder="Search my complaints..." value={q} onChange={(e) => setQ(e.target.value)} />
          </div>
          <div className="header-actions">
            <button onClick={logout} className="logout-btn" style={{ background: 'none', border: 'none', color: 'inherit', cursor: 'pointer', font: 'inherit', marginLeft: 10 }}>
              Logout
            </button>
          </div>
        </header>
        <div className="content-wrapper">
          <section className="stats-bar">
            <div className="stats-header">Stats Bar</div>
            <div className="stats-cards">
              {[
                ['Total Filed', all.length, 'purple', 100],
                ['In Progress', inProgress, 'yellow', (inProgress / total) * 100],
                ['Resolved', resolved, 'green', (resolved / total) * 100],
              ].map(([label, n, color, pct]) => (
                <div className="stat-card" key={label as string}>
                  <div className="stat-top">
                    <span className="stat-title">
                      {label}: <span className="stat-num">{n}</span>
                    </span>
                  </div>
                  <div className="progress-bar-container">
                    <div className={`progress-bar ${color}`} style={{ width: `${all.length ? Math.max(4, pct as number) : 0}%` }} />
                  </div>
                </div>
              ))}
            </div>
          </section>

          <section className="active-complaints">
            <h2 className="section-title">{view === 'active' ? 'ACTIVE COMPLAINTS' : 'PAST COMPLAINTS'}</h2>
            <div className="complaints-grid">
              {list.isLoading && <div className="no-data">Loading…</div>}
              {!list.isLoading && !shown.length && <div className="no-data">No {view} complaints found.</div>}
              {shown.map((c) => {
                const l = look(c.status);
                return (
                  <div key={c._id} className="complaint-card">
                    <div className={`card-icon ${l.cls}`}>
                      <i className={`fa-solid ${l.icon}`} />
                    </div>
                    <div className="card-content">
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 5 }}>
                        <div style={{ fontSize: '0.75rem', color: '#888', textTransform: 'uppercase', letterSpacing: 0.5 }}>{c.category}</div>
                        <div style={{ fontSize: '0.75rem', color: '#aaa' }}>#{c.code.split('-')[1]}</div>
                      </div>
                      <div className="card-title">{c.title}</div>
                      {c.status !== 'Resolved' ? (
                        <div className="card-progress">
                          <div className="fill" style={{ width: l.width, backgroundColor: l.color }} />
                        </div>
                      ) : (
                        <div className="card-progress" style={{ background: 'none' }} />
                      )}
                      <div className="card-meta">Assigned to: {c.assignedTo}</div>
                      <div className="card-footer">
                        <span className={`status-text ${l.cls}`}>
                          {c.status} &bull; {new Date(c.createdAt).toLocaleDateString('en-US', { month: 'short', day: 'numeric' })}
                        </span>
                        <a href="#" onClick={(e) => (e.preventDefault(), setDetails(c))}>
                          View Details
                        </a>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </section>
        </div>
      </main>

      <div className={`modal-overlay${composing ? ' open' : ''}`} onClick={(e) => e.target === e.currentTarget && setComposing(false)}>
        <div className="modal-content">
          <div className="modal-header">
            <h3 className="modal-title">New Complaint</h3>
            <button className="close-btn" onClick={() => setComposing(false)}>
              &times;
            </button>
          </div>
          <form onSubmit={onSubmit}>
            <div className="form-group">
              <label>Department</label>
              <select
                className="form-control"
                value={dept}
                onChange={(e) => {
                  const d = e.target.value as typeof dept;
                  setDept(d);
                  setCategory(CATEGORIES[d][0]);
                }}
              >
                <option>Academic</option>
                <option>Hostel</option>
                <option>Mess</option>
              </select>
            </div>
            <div className="form-group">
              <label>Category</label>
              <select className="form-control" value={category} onChange={(e) => setCategory(e.target.value)}>
                {CATEGORIES[dept].map((c) => (
                  <option key={c}>{c}</option>
                ))}
              </select>
            </div>
            <div className="form-group">
              <label>Subject</label>
              <input type="text" className="form-control" placeholder="e.g., Internet not working in Room 302" required minLength={4} value={title} onChange={(e) => setTitle(e.target.value)} />
            </div>
            <div className="form-group">
              <label>Description</label>
              <textarea className="form-control" rows={4} placeholder="Describe the issue in detail..." required minLength={10} value={description} onChange={(e) => setDescription(e.target.value)} />
            </div>
            <button type="submit" className="submit-btn" style={{ marginTop: 15 }} disabled={create.isPending}>
              {create.isPending ? 'Submitting…' : 'Submit Report'}
            </button>
          </form>
        </div>
      </div>

      <div className={`modal-overlay${details ? ' open' : ''}`} onClick={(e) => e.target === e.currentTarget && setDetails(null)}>
        {details && (
          <div className="modal-content" style={{ width: 600 }}>
            <div className="modal-header">
              <h3 className="modal-title">Complaint Details</h3>
              <button className="close-btn" onClick={() => setDetails(null)}>
                &times;
              </button>
            </div>
            <div style={{ fontSize: '0.85rem', color: '#6b7280', textTransform: 'uppercase', fontWeight: 600, marginBottom: 5 }}>
              {details.category} &bull; {details.code}
            </div>
            <h2 style={{ fontSize: '1.5rem', fontWeight: 700, color: '#111827', marginBottom: 10 }}>{details.title}</h2>
            <div style={{ display: 'flex', gap: 10, marginBottom: 20 }}>
              <span className="status-text" style={{ background: '#f3f4f6', padding: '4px 10px', borderRadius: 20, fontSize: '0.8rem', fontWeight: 600 }}>
                Status: {details.status}
              </span>
              <span style={{ fontSize: '0.8rem', color: '#6b7280', paddingTop: 4 }}>Date: {new Date(details.createdAt).toLocaleString()}</span>
            </div>
            <div style={{ background: '#f9fafb', padding: 16, borderRadius: 8, marginBottom: 20 }}>
              <label style={{ display: 'block', fontSize: '0.8rem', fontWeight: 600, color: '#4b5563', marginBottom: 6 }}>Description</label>
              <p style={{ color: '#1f2937', lineHeight: 1.6 }}>{details.description}</p>
            </div>
            <div style={{ borderTop: '1px solid #e5e7eb', paddingTop: 16 }}>
              <div style={{ fontSize: '0.9rem', fontWeight: 600, marginBottom: 10 }}>Department Updates</div>
              <div style={{ display: 'flex', gap: 10, alignItems: 'start' }}>
                <div style={{ width: 30, height: 30, background: '#dbeafe', color: '#2563eb', borderRadius: '50%', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
                  <i className="fa-solid fa-user" />
                </div>
                <div>
                  <div style={{ fontSize: '0.85rem', fontWeight: 600 }}>{details.assignedTo} office</div>
                  <div style={{ fontSize: '0.8rem', color: '#6b7280' }}>{details.adminResponse || (details.status === 'Pending' ? 'has received this ticket.' : `marked this ticket ${details.status}.`)}</div>
                </div>
              </div>
            </div>
            <div style={{ marginTop: 20, textAlign: 'right' }}>
              <button className="submit-btn" onClick={() => setDetails(null)} style={{ width: 'auto', padding: '10px 20px' }}>
                Close
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
