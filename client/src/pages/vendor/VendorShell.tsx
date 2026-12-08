import type { ReactNode } from 'react';
import { Link } from 'react-router';
import { longDate, useLogout } from '@/v1/common';
import '@/v1/vendor.css';
import '@/v1/cafe-shared.css';

/** v1 hotel_view / manage_menu frame: icon rail plus the Campuseats header. */
export function VendorShell({ active, headerRight, children }: { active: 'orders' | 'menu'; headerRight?: ReactNode; children: ReactNode }) {
  const logout = useLogout();
  return (
    <div className="v1-vendor">
      <div className="container">
        <nav className="sidebar">
          <div className="logo">
            <i className="fa-solid fa-bowl-food" style={{ color: 'var(--primary-green)', fontSize: 24 }} />
          </div>
          <ul className="nav-links">
            <li className={`border-nav${active === 'orders' ? ' active' : ''}`}>
              <Link to="/vendor" title="Orders">
                <i className="fa-solid fa-clipboard-list" />
              </Link>
            </li>
            <li className={`border-nav${active === 'menu' ? ' active' : ''}`}>
              <Link to="/vendor/menu" title="Manage Menu">
                <i className="fa-solid fa-utensils" />
              </Link>
            </li>
          </ul>
          <div className="logout">
            <a href="#" onClick={(e) => (e.preventDefault(), logout())} title="Logout">
              <i className="fa-solid fa-arrow-right-from-bracket" />
            </a>
          </div>
        </nav>
        <main className="hotel-content">
          <header className="top-header">
            <div className="header-text">
              <span className="date">{longDate()}</span>
              <h1>
                Campus<span>eats</span>
              </h1>
            </div>
            {headerRight}
          </header>
          {children}
        </main>
      </div>
    </div>
  );
}
