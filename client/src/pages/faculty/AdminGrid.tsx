import { useMutation, useQuery } from '@tanstack/react-query';
import { useState } from 'react';
import { Link } from 'react-router';
import { toast } from 'sonner';
import { FacultyAvatar } from './Faculty';
import { api } from '@/lib/api';
import type { FacultyCard, Period, Slot } from '@/lib/types';
import '@/v1/admin-grid.css';

const DAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
type Cell = Pick<Slot, 'subject' | 'type' | 'location'>;

/** v1 Admin_Grid.html: the academic office edits any faculty member's week, with room-clash checks. */
export default function AdminGrid() {
  const faculty = useQuery({ queryKey: ['faculty'], queryFn: () => api.get<{ faculty: FacultyCard[] }>('/faculty').then((r) => r.faculty) });
  const [current, setCurrent] = useState<FacultyCard | null>(null);
  const [grid, setGrid] = useState<Record<string, Cell>>({});
  const [periods, setPeriods] = useState<Period[]>([]);
  const [loading, setLoading] = useState(false);
  const [editing, setEditing] = useState<{ day: string; period: string } | null>(null);
  const [draft, setDraft] = useState<Cell>({ subject: '', type: 'class', location: '' });
  const [dirty, setDirty] = useState(false);

  const select = async (f: FacultyCard) => {
    if (dirty && !window.confirm('Discard unsaved changes?')) return;
    setCurrent(f);
    setLoading(true);
    try {
      const data = await api.get<{ slots: Slot[]; periods: Period[] }>(`/admin/timetable/${f._id}`);
      setPeriods(data.periods);
      setGrid(Object.fromEntries(data.slots.map((s) => [`${s.day}_${s.period}`, { subject: s.subject, type: s.type, location: s.location }])));
      setDirty(false);
    } finally {
      setLoading(false);
    }
  };

  const save = useMutation({
    mutationFn: () =>
      api.put<{ message: string }>('/admin/timetable', {
        facultyId: current!._id,
        slots: Object.entries(grid).map(([k, v]) => {
          const [day, period] = k.split('_');
          return { day, period, ...v };
        }),
      }),
    onSuccess: (r) => {
      toast.success(r.message);
      setDirty(false);
    },
    onError: (e) => toast.error(e instanceof Error ? e.message : 'Save failed'),
  });

  const open = (day: string, period: string) => {
    setEditing({ day, period });
    setDraft(grid[`${day}_${period}`] ?? { subject: '', type: 'class', location: '' });
  };
  const commit = (clear = false) => {
    if (!editing) return;
    const key = `${editing.day}_${editing.period}`;
    setGrid((g) => {
      const next = { ...g };
      if (clear || !draft.subject.trim()) delete next[key];
      else next[key] = { subject: draft.subject.trim(), type: draft.type, location: draft.location.trim().toUpperCase() };
      return next;
    });
    setDirty(true);
    setEditing(null);
  };

  return (
    <div className="v1-admingrid">
      <div className="header">
        <div style={{ display: 'flex', alignItems: 'center', gap: '2rem' }}>
          <h1>OneCampus</h1>
          <Link to="/" className="hdr-link">
            <i className="fas fa-home" /> Home
          </Link>
          <Link to="/faculty" className="hdr-link teal">
            <i className="fas fa-arrow-left" /> Faculty Portal
          </Link>
          <Link to="/admin" className="hdr-link">
            <i className="fas fa-user-graduate" /> Semester Tools
          </Link>
        </div>
        <span className="badge">
          <i className="fas fa-shield-alt" /> &nbsp;Academic Admin
        </span>
      </div>
      <div className="layout">
        <aside className="sidebar">
          <h3>
            <i className="fas fa-users" /> &nbsp;Faculty
          </h3>
          <ul className="faculty-list">
            {faculty.isLoading && <li style={{ color: '#94a3b8', fontSize: '.85rem', textAlign: 'center', padding: '2rem' }}>Loading…</li>}
            {(faculty.data ?? []).map((f) => (
              <li key={f._id} className={current?._id === f._id ? 'active' : undefined} onClick={() => select(f)}>
                <FacultyAvatar className="f-avatar" name={f.fullName} url={f.avatarUrl} size={36} />
                <div className="f-info">
                  <div className="f-name">{f.fullName}</div>
                  <div className="f-dept">{f.department}</div>
                </div>
              </li>
            ))}
          </ul>
        </aside>
        <main className="panel">
          {!current ? (
            <div className="placeholder">
              <i className="fas fa-table" />
              <p style={{ fontWeight: 600, fontSize: '1.1rem' }}>Select a faculty to edit their timetable</p>
            </div>
          ) : loading ? (
            <div className="placeholder">
              <i className="fas fa-spinner fa-spin" />
              <p>Loading timetable…</p>
            </div>
          ) : (
            <>
              <div className="panel-header">
                <h2>
                  <i className="fas fa-calendar-alt" /> &nbsp;{current.fullName}'s Timetable {dirty && <small style={{ color: '#f59e0b', fontSize: '.75rem' }}>· unsaved changes</small>}
                </h2>
                <button className={`btn-save${save.isPending ? ' saving' : ''}`} onClick={() => save.mutate()} disabled={save.isPending}>
                  <i className="fas fa-save" /> Save Changes
                </button>
              </div>
              <div className="tt-wrapper">
                <table className="tt">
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
                        <td>
                          {p.period}
                          <div style={{ fontSize: '.6rem', fontWeight: 500, color: '#94a3b8' }}>
                            {p.start_time}–{p.end_time}
                          </div>
                        </td>
                        {DAYS.map((d) => {
                          const slot = grid[`${d}_${p.period}`];
                          return (
                            <td key={d} className={`tt-cell${slot ? ` has-slot type-${slot.type}` : ''}`} onClick={() => open(d, p.period)}>
                              <div className="slot-inner">
                                {slot ? (
                                  <>
                                    <span className="slot-type-badge">{slot.type}</span>
                                    <span className="slot-label">{slot.subject || '—'}</span>
                                    {slot.location && <span className="slot-room">{slot.location}</span>}
                                  </>
                                ) : (
                                  <span className="cell-add">
                                    <i className="fas fa-plus-circle" />
                                  </span>
                                )}
                              </div>
                            </td>
                          );
                        })}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </>
          )}
        </main>
      </div>

      <div className={`slot-modal-overlay${editing ? ' open' : ''}`} onClick={(e) => e.target === e.currentTarget && setEditing(null)}>
        <div className="slot-modal">
          <h3>{editing ? `${editing.day} · ${editing.period}` : 'Edit Slot'}</h3>
          <div className="form-group">
            <label>Subject</label>
            <input type="text" placeholder="e.g. Artificial Intelligence" value={draft.subject} onChange={(e) => setDraft({ ...draft, subject: e.target.value })} autoFocus />
          </div>
          <div className="form-group">
            <label>Type</label>
            <select value={draft.type} onChange={(e) => setDraft({ ...draft, type: e.target.value as Cell['type'] })}>
              <option value="class">Class</option>
              <option value="lab">Lab</option>
              <option value="meeting">Meeting</option>
            </select>
          </div>
          <div className="form-group">
            <label>Location</label>
            <input type="text" placeholder="e.g. AD-101" autoComplete="off" value={draft.location} onChange={(e) => setDraft({ ...draft, location: e.target.value })} />
          </div>
          <div className="modal-actions">
            <button className="btn-modal-clear" onClick={() => commit(true)}>
              <i className="fas fa-trash" /> Clear
            </button>
            <button className="btn-modal-cancel" onClick={() => setEditing(null)}>
              Cancel
            </button>
            <button className="btn-modal-save" onClick={() => commit()}>
              <i className="fas fa-check" /> Save
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
