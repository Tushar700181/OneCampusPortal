import { Link } from 'react-router';

/** v1's interactive building/floor maps, kept as-is and shown full screen like v1 did. */
export default function CampusMap() {
  return (
    <div style={{ position: 'fixed', inset: 0, background: '#fff' }}>
      <iframe src="/maps/index.html" title="Campus map" style={{ width: '100%', height: '100%', border: 0 }} />
      <Link
        to="/"
        title="Back to Home"
        style={{ position: 'fixed', left: 16, bottom: 16, zIndex: 10, display: 'inline-flex', alignItems: 'center', gap: 8, padding: '10px 16px', borderRadius: 999, background: '#111827', color: '#fff', fontFamily: 'DM Sans, sans-serif', fontWeight: 600, fontSize: 14, textDecoration: 'none', boxShadow: '0 8px 20px rgba(0,0,0,.25)' }}
      >
        <i className="fa-solid fa-house" /> Home
      </Link>
    </div>
  );
}
