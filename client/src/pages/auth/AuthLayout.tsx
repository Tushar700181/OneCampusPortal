import type { ReactNode } from 'react';
import '@/v1/auth.css';

/** v1's aurora login: looping night-sky video behind a frosted glass card. */
export function AuthLayout({ icon, wide, children }: { icon: string; wide?: boolean; children: ReactNode }) {
  return (
    <div className="v1-auth">
      <video autoPlay muted loop playsInline className="video-bg" poster="/assets/v1/aurora-poster.jpg">
        <source src="/assets/v1/aurora.mp4" type="video/mp4" />
      </video>
      <div className={`login-card${wide ? ' signup-card' : ''}`}>
        <div className="profile-logo">
          <i className={`fa-solid ${icon}`} />
        </div>
        {children}
      </div>
    </div>
  );
}
