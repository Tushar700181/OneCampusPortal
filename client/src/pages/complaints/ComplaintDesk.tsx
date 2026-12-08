import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useState, type FormEvent } from 'react';
import { Link } from 'react-router';
import { toast } from 'sonner';
import { api } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import type { Complaint } from '@/lib/types';
import { initials } from '@/lib/utils';
import { useLogout } from '@/v1/common';
import '@/v1/desk.css';

const statusClass = (s: string) => ({ Pending: 'status-pending', 'In Progress': 'status-open', Resolved: 'status-resolved', Rejected: 'status-rejected' })[s] ?? '';

/** v1 complaint_dashboard.html: each office's ticket desk. The Academic office can see every desk. */
export default function ComplaintDesk() {
  const { user } = useAuth();
  const logout = useLogout();
  const qc = useQueryClient();
  const [view, setView] = useState<'inbox' | 'resolved'>('inbox');
  const [dept, setDept] = useState('');
  const [q, setQ] = useState('');
  const [editing, setEditing] = useState<Complaint | null>(null);
  const [status, setStatus] = useState('In Progress');
  const [response, setResponse] = useState('');
  const academic = user?.department === 'Academic';

  const data = useQuery({
    queryKey: ['complaint-queue', dept],
    queryFn: () => api.get<{ complaints: Complaint[]; counts: Record<string, number> }>(`/complaints/queue${dept ? `?dept=${dept}` : ''}`),
  });
  const update = useMutation({
    mutationFn: () => api.patch(`/complaints/${editing!.code}`, { status, adminResponse: response }),
    onSuccess: () => {
      toast.success(`${editing?.code} updated`);
      setEditing(null);
      qc.invalidateQueries({ queryKey: ['complaint-queue'] });
    },
    onError: (e) => toast.error(e instanceof Error ? e.message : 'Update failed'),
  });

  const all = data.data?.complaints ?? [];
  const counts = data.data?.counts ?? {};
  const term = q.toLowerCase();
  const rows = all
    .filter((c) => (view === 'inbox' ? c.status !== 'Resolved' && c.status !== 'Rejected' : c.status === 'Resolved' || c.status === 'Rejected'))
    .filter((c) => !term || c.title.toLowerCase().includes(term) || c.code.toLowerCase().includes(term) || c.studentName.toLowerCase().includes(term));
  const resolvedList = all.filter((c) => c.status === 'Resolved');
  const avgHours = resolvedList.length ? resolvedList.reduce((s, c) => s + (+new Date(c.updatedAt) - +new Date(c.createdAt)), 0) / resolvedList.length / 3600000 : 0;

  const open = (c: Complaint) => {
    setEditing(c);
    setStatus(c.status === 'Pending' ? 'In Progress' : c.status);
    setResponse(c.adminResponse ?? '');
  };
  const onSubmit = (e: FormEvent) => {
    e.preventDefault();
    update.mutate();
  };

  return (
    <div className="v1-desk">
      <nav className="sidebar">
        <div className="sidebar-header">
          <i className="fa-solid fa-ticket brand-icon" />
          <span>Dept: {user?.department}</span>
        </div>
        <div className="nav-links">
          <Link to="/" className="nav-item">
            <i className="fa-solid fa-house" /> Home
          </Link>
          <a href="#" className={`nav-item${view === 'inbox' ? ' open' : ''}`} onClick={(e) => (e.preventDefault(), setView('inbox'))}>
            <i className="fa-regular fa-envelope" /> Inbox
          </a>
          <a href="#" className={`nav-item${view === 'resolved' ? ' open' : ''}`} onClick={(e) => (e.preventDefault(), setView('resolved'))}>
            <i className="fa-regular fa-circle-check" /> Resolved
          </a>
          <Link to="/leave/admin" className="nav-item">
            <i className="fa-regular fa-clipboard" /> Leave Records
          </Link>
          {academic && (
            <Link to="/faculty/admin" className="nav-item">
              <i className="fa-solid fa-table" /> Timetables
            </Link>
          )}
          <div style={{ borderTop: '1px solid #e2e8f0', margin: '15px 0' }} />
          <a href="#" className="nav-item" onClick={(e) => (e.preventDefault(), logout())} style={{ color: '#ef4444' }}>
            <i className="fa-solid fa-right-from-bracket" /> Logout
          </a>
        </div>
      </nav>

      <main className="main-content">
        <header className="top-bar">
          <div className="search-container">
            <i className="fa-solid fa-magnifying-glass" />
            <input type="text" placeholder="Search tickets, IDs, or keywords..." value={q} onChange={(e) => setQ(e.target.value)} />
          </div>
          <div className="user-profile">
            {academic && (
              <select value={dept} onChange={(e) => setDept(e.target.value)} className="dept-pick" aria-label="Office">
                <option value="">All offices</option>
                <option>Academic</option>
                <option>Hostel</option>
                <option>Mess</option>
              </select>
            )}
            <div className="notifications">
              <i className="fa-regular fa-bell" style={{ fontSize: 20, color: 'var(--text-secondary)' }} />
            </div>
            <div className="avatar" title={user?.fullName}>
              {initials(user?.fullName ?? 'A')}
            </div>
          </div>
        </header>

        <div className="dashboard-container">
          <div className="page-header">
            <h1 className="page-title">Dashboard Overview</h1>
          </div>
          <section className="stats-grid">
            <div className="stat-card">
              <span className="stat-label">Total Tickets</span>
              <span className="stat-value">{Object.values(counts).reduce((a, b) => a + b, 0)}</span>
              <span className="stat-trend trend-up">
                <i className="fa-solid fa-arrow-trend-up" /> Active monitoring
              </span>
            </div>
            <div className="stat-card">
              <span className="stat-label">Pending</span>
              <span className="stat-value" style={{ color: 'var(--warning)' }}>
                {(counts.Pending ?? 0) + (counts['In Progress'] ?? 0)}
              </span>
              <span className="stat-trend">Needs attention</span>
            </div>
            <div className="stat-card">
              <span className="stat-label">Resolved</span>
              <span className="stat-value" style={{ color: 'var(--success)' }}>
                {counts.Resolved ?? 0}
              </span>
              <span className="stat-trend trend-up">
                <i className="fa-regular fa-circle-check" /> High efficiency
              </span>
            </div>
            <div className="stat-card">
              <span className="stat-label">Avg. Response Time</span>
              <span className="stat-value">{avgHours ? (avgHours < 48 ? `${avgHours.toFixed(1)}h` : `${(avgHours / 24).toFixed(1)}d`) : '–'}</span>
              <span className="stat-trend trend-down">
                <i className="fa-solid fa-arrow-trend-down" /> Live calculation
              </span>
            </div>
          </section>

          <section className="table-container">
            <div className="table-header">
              <h2 className="table-title">{view === 'inbox' ? 'Recent Tickets' : 'Resolved Tickets'}</h2>
            </div>
            <div className="table-wrapper">
              <table>
                <thead>
                  <tr>
                    <th>Ticket ID</th>
                    <th>Subject</th>
                    <th>Requester</th>
                    <th>Date</th>
                    <th>Priority</th>
                    <th>Status</th>
                    <th>Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {rows.map((t) => {
                    const high = (t as Complaint & { requesterRole?: string }).requesterRole === 'faculty';
                    return (
                      <tr key={t._id}>
                        <td>#{t.code}</td>
                        <td style={{ fontWeight: 500 }}>
                          {t.title}
                          <div style={{ fontSize: 11, color: '#94a3b8' }}>
                            {t.category}
                            {!user?.department || academic ? ` · ${t.assignedTo}` : ''}
                          </div>
                        </td>
                        <td>
                          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                            <div style={{ width: 24, height: 24, background: '#e2e8f0', borderRadius: '50%', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 10, fontWeight: 'bold', color: '#64748b' }}>
                              {t.studentName.charAt(0)}
                            </div>
                            {t.studentName}
                          </div>
                        </td>
                        <td>{new Date(t.createdAt).toLocaleDateString()}</td>
                        <td className={high ? 'priority-high' : 'priority-normal'}>{high ? 'High' : 'Normal'}</td>
                        <td>
                          <span className={`status-badge ${statusClass(t.status)}`}>{t.status}</span>
                        </td>
                        <td>
                          <button onClick={() => open(t)} style={{ background: 'none', border: 'none', cursor: 'pointer', color: '#6366f1', fontWeight: 600 }}>
                            Update
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                  {!data.isLoading && !rows.length && (
                    <tr>
                      <td colSpan={7} style={{ textAlign: 'center', padding: 40, color: '#64748b' }}>
                        No {view} tickets found.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </section>
        </div>
      </main>

      <div className={`modal-overlay${editing ? ' open' : ''}`} onClick={(e) => e.target === e.currentTarget && setEditing(null)}>
        <div className="modal-content" style={{ width: 450 }}>
          <div className="modal-header">
            <h3 className="modal-title">Update Ticket {editing?.code}</h3>
            <button className="close-btn" onClick={() => setEditing(null)}>
              &times;
            </button>
          </div>
          <div className="modal-body">
            {editing && <p style={{ fontSize: 13, color: '#64748b', marginBottom: 12, lineHeight: 1.5 }}>{editing.description}</p>}
            <form onSubmit={onSubmit}>
              <div className="input-group">
                <label className="input-label">New Status</label>
                <select className="form-select" required value={status} onChange={(e) => setStatus(e.target.value)}>
                  <option value="Pending">Pending</option>
                  <option value="In Progress">In Progress</option>
                  <option value="Resolved">Resolved</option>
                  <option value="Rejected">Rejected</option>
                </select>
              </div>
              <div className="input-group" style={{ marginTop: 15 }}>
                <label className="input-label">Official Response</label>
                <textarea className="form-textarea" placeholder="Enter response for the student..." required value={response} onChange={(e) => setResponse(e.target.value)} />
              </div>
              <button
                type="submit"
                disabled={update.isPending}
                style={{ width: '100%', borderRadius: 8, marginTop: 10, padding: 12, fontWeight: 600, background: 'var(--primary)', color: 'white', border: 'none', cursor: 'pointer' }}
              >
                Update Ticket
              </button>
            </form>
          </div>
        </div>
      </div>
    </div>
  );
}
