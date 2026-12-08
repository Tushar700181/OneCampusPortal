import { useCallback, useEffect, useRef, useState, type MouseEvent } from 'react';
import { Link, useNavigate } from 'react-router';
import { toast } from 'sonner';
import { useAuth } from '@/lib/auth';
import { linksFor, useLogout } from '@/v1/common';
import '@/v1/landing.css';

const SLIDES = [
  {
    tag: 'Academic',
    title: ['Know When Your', 'Faculty Is Free'],
    text: 'No more wandering hallways. Check real-time faculty availability and book your sessions instantly.',
    cta: 'Check Status',
    key: 'faculty' as const,
    image: 'https://images.unsplash.com/photo-1523240795612-9a054b0db644?auto=format&fit=crop&w=1920&q=80',
  },
  {
    tag: 'Campus Life',
    title: ['Skip the Queue,', 'Order Online'],
    text: "Browse today's menu and place your cafe order before you even step out the door.",
    cta: 'Order Now',
    key: 'cafe' as const,
    image: 'https://images.unsplash.com/photo-1554118811-1e0d58224f24?auto=format&fit=crop&w=1920&q=80',
  },
  {
    tag: 'Career',
    title: ['Your Next Step', 'Starts Here'],
    text: 'Explore top placement opportunities, connect with recruiters, and kickstart your career journey.',
    cta: 'View Placements',
    key: 'placement' as const,
    image: 'https://images.unsplash.com/photo-1521737711867-e3b97375f902?auto=format&fit=crop&w=1920&q=80',
  },
];

const FEATURES = [
  { key: 'cafe', icon: 'fa-utensils', chip: 'Cafe Orders', title: 'Cafe Orders', text: 'Browse menus and pre-order meals to skip the rush.' },
  { key: 'faculty', icon: 'fa-chalkboard-user', chip: 'Faculty Availability', title: 'Faculty Availability', text: "Live status updates so you always know who's reachable." },
  { key: 'placement', icon: 'fa-briefcase', chip: 'Placements', title: 'Placements', text: 'Opportunities, drives, and company listings in one hub.' },
  { key: 'leave', icon: 'fa-file-signature', chip: 'Leave Form', title: 'Leave Forms', text: 'Submit and track leave requests digitally — zero paperwork.' },
  { key: 'complaints', icon: 'fa-comment-dots', chip: 'Complaints', title: 'Complaints', text: 'Raise and resolve grievances with full transparency.' },
  { key: 'maps', icon: 'fa-map', chip: 'Campus Map', title: 'Campus Maps', text: 'Navigate every building, lab, and room with ease.' },
] as const;

const DURATION = 6000;

function Belt({ go }: { go: (key: (typeof SLIDES)[number]['key']) => (e: MouseEvent) => void }) {
  const [index, setIndex] = useState(0);
  const [progressKey, setProgressKey] = useState(0);
  const timer = useRef<number | undefined>(undefined);

  const goto = useCallback((i: number) => {
    setIndex((i + SLIDES.length) % SLIDES.length);
    setProgressKey((k) => k + 1);
  }, []);

  useEffect(() => {
    window.clearInterval(timer.current);
    timer.current = window.setInterval(() => goto(index + 1), DURATION);
    return () => window.clearInterval(timer.current);
  }, [index, goto]);

  return (
    <div className="slideshow-belt">
      <div className="belt-track" style={{ transform: `translateX(-${index * 100}%)` }}>
        {SLIDES.map((s, i) => (
          <div key={s.tag} className={`belt-slide${i === index ? ' active' : ''}`}>
            <div className="belt-slide-bg" style={{ backgroundImage: `url('${s.image}')` }} />
            <div className="belt-content">
              <span className="belt-tag">{s.tag}</span>
              <h2>
                {s.title[0]}
                <br />
                {s.title[1]}
              </h2>
              <p>{s.text}</p>
              <a href="#" className="belt-cta" onClick={go(s.key)}>
                {s.cta} <i className="fa-solid fa-arrow-right" />
              </a>
            </div>
          </div>
        ))}
      </div>
      <div className="belt-controls">
        <button className="belt-arrow" aria-label="Previous slide" onClick={() => goto(index - 1)}>
          &#10094;
        </button>
        <div className="belt-dots">
          {SLIDES.map((s, i) => (
            <div key={s.tag} className={`belt-dot${i === index ? ' active' : ''}`} onClick={() => goto(i)} />
          ))}
        </div>
        <button className="belt-arrow" aria-label="Next slide" onClick={() => goto(index + 1)}>
          &#10095;
        </button>
      </div>
      <div key={progressKey} className="belt-progress belt-progress-run" style={{ animationDuration: `${DURATION}ms` }} />
    </div>
  );
}

export default function Landing() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const logout = useLogout();
  const [scrolled, setScrolled] = useState(false);
  const links = linksFor(user);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 40);
    window.addEventListener('scroll', onScroll);
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  // Protected route shield from v1: signed-out visitors get a toast, then the login page.
  const go = (key: keyof typeof links) => (e: MouseEvent) => {
    e.preventDefault();
    if (!user && key !== 'maps' && key !== 'faculty') {
      toast('Please login to continue', { icon: <i className="fa-solid fa-lock" /> });
      window.setTimeout(() => navigate('/login', { state: { from: links[key] } }), 900);
      return;
    }
    navigate(links[key]);
  };

  return (
    <div className="v1-landing">
      <nav className={`navbar${scrolled ? ' scrolled' : ''}`} id="navbar">
        <div className="logo">
          One<span>Campus</span>
        </div>
        <ul className="nav-links">
          <li><a href={links.cafe} onClick={go('cafe')}>Cafe</a></li>
          <li><a href={links.faculty} onClick={go('faculty')}>Faculty</a></li>
          <li><a href={links.placement} onClick={go('placement')}>Placement</a></li>
          <li><a href={links.leave} onClick={go('leave')}>Leave</a></li>
          <li><a href={links.complaints} onClick={go('complaints')}>Complaints</a></li>
          <li><a href={links.maps} onClick={go('maps')}>Maps</a></li>
          <li id="auth-item" className="auth-item">
            {user ? (
              <>
                <a href="#" id="auth-btn" aria-label="Account menu" onClick={(e) => e.preventDefault()}>
                  <i className="fa-solid fa-circle-user" style={{ fontSize: '1.4rem', color: 'var(--gold)' }} />
                </a>
                <div className="profile-dropdown">
                  <div className="dropdown-header">
                    <p className="user-name">{user.fullName}</p>
                    <p className="user-role">{user.role === 'cafe' ? `cafe · ${user.cafeName}` : user.department ? `${user.role} · ${user.department}` : user.role}</p>
                  </div>
                  <Link to={links.profile} className="dropdown-link">
                    <i className="fa-regular fa-user" /> {user.role === 'cafe' ? 'Dashboard' : 'Profile'}
                  </Link>
                  {user.role === 'student' && (
                    <>
                      <Link to="/cafe/orders" className="dropdown-link">
                        <i className="fa-solid fa-receipt" /> My Orders
                      </Link>
                      <Link to="/complaints" className="dropdown-link">
                        <i className="fa-solid fa-ticket-simple" /> My Complaints
                      </Link>
                      <Link to="/leave" className="dropdown-link">
                        <i className="fa-solid fa-file-signature" /> Leave History
                      </Link>
                    </>
                  )}
                  {user.role === 'faculty' && (
                    <Link to="/profile/schedule" className="dropdown-link">
                      <i className="fa-solid fa-calendar-days" /> My Schedule
                    </Link>
                  )}
                  {user.role === 'admin' && user.department === 'Academic' && (
                    <>
                      <Link to="/faculty/admin" className="dropdown-link">
                        <i className="fa-solid fa-chalkboard-user" /> Faculty Admin
                      </Link>
                      <Link to="/admin" className="dropdown-link">
                        <i className="fa-solid fa-user-graduate" /> Semester Tools
                      </Link>
                    </>
                  )}
                  <div className="dropdown-divider" />
                  <button onClick={logout} className="dropdown-link logout-link">
                    <i className="fa-solid fa-right-from-bracket" /> Logout
                  </button>
                </div>
              </>
            ) : (
              <Link to="/login" id="auth-btn" className="login-state">
                Login
              </Link>
            )}
          </li>
        </ul>
      </nav>

      <section className="hero">
        <p className="hero-eyebrow">Your campus, simplified</p>
        <h1 className="hero-title">
          Everything you need,
          <br />
          <em>all in one place.</em>
        </h1>
        <p className="hero-subtitle">From cafe orders to faculty schedules — OneCampus unifies your academic life into a single, seamless experience.</p>
        <div className="hero-actions">
          {user ? (
            <a href={links.cafe} className="btn-primary" onClick={go('cafe')}>
              Hi {user.fullName.split(' ')[0]}, order food
            </a>
          ) : (
            <Link to="/login" className="btn-primary">
              Get Started
            </Link>
          )}
          <a href="#features" className="btn-outline">
            Explore Features
          </a>
        </div>
        <div className="quick-grid">
          {FEATURES.map((f) => (
            <a key={f.key} href={links[f.key]} className="quick-chip" onClick={go(f.key)}>
              <i className={`fa-solid ${f.icon}`} /> {f.chip}
            </a>
          ))}
        </div>
      </section>

      <div className="section-divider">
        <div className="divider-line" />
        <span>Highlights</span>
        <div className="divider-line right" />
      </div>

      <Belt go={go} />

      <section className="features-strip" id="features">
        <div className="features-grid">
          {FEATURES.map((f) => (
            <a key={f.key} href={links[f.key]} className="feature-card" onClick={go(f.key)}>
              <div className="feature-icon">
                <i className={`fa-solid ${f.icon}`} />
              </div>
              <h3>{f.title}</h3>
              <p>{f.text}</p>
            </a>
          ))}
        </div>
      </section>

      <footer className="footer">
        <div className="footer-logo">
          One<span>Campus</span>
        </div>
        <p>
          Unified Student Portal &mdash; &copy; {new Date().getFullYear()} ·{' '}
          <a href="https://github.com/Tushar700181/final_fsd" target="_blank" rel="noreferrer" style={{ color: 'inherit' }}>
            Source on GitHub
          </a>
        </p>
      </footer>
    </div>
  );
}
