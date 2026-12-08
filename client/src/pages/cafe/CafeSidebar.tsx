import { Link } from 'react-router';
import { useCart } from '@/lib/cart';
import { longDate, useLogout } from '@/v1/common';

const LINKS = [
  { to: '/cafe', title: 'Home', icon: 'fa-house', key: 'home' },
  { to: '/cafe/menu', title: 'Menu', icon: 'fa-utensils', key: 'menu' },
  { to: '/cafe/cart', title: 'Cart', icon: 'fa-cart-shopping', key: 'cart' },
  { to: '/cafe/orders', title: 'My Orders', icon: 'fa-clock-rotate-left', key: 'orders' },
  { to: '/cafe/profile', title: 'Profile', icon: 'fa-user', key: 'profile' },
] as const;

export type CafeTab = (typeof LINKS)[number]['key'];

/** The Campuseats icon rail from v1 (CafeM / cart / myorders / profile). */
export function CafeSidebar({ active }: { active: CafeTab }) {
  const logout = useLogout();
  const { count } = useCart();
  return (
    <nav className="sidebar">
      <Link to="/" className="logo" title="OneCampus home">
        <i className="fa-solid fa-bowl-food" />
      </Link>
      <ul className="nav-links">
        {LINKS.map((l) => (
          <li key={l.key} className={active === l.key ? 'active' : undefined}>
            <Link to={l.to} title={l.title} style={{ position: 'relative' }}>
              <i className={`fa-solid ${l.icon}`} />
              {l.key === 'cart' && count > 0 && <span className="cart-dot">{count}</span>}
            </Link>
          </li>
        ))}
      </ul>
      <div className="logout">
        <a href="#" onClick={(e) => (e.preventDefault(), logout())} title="Logout">
          <i className="fa-solid fa-arrow-right-from-bracket" />
        </a>
      </div>
    </nav>
  );
}

export function CafeHeader({ search, onSearch, placeholder = 'Search Here', right }: { search?: string; onSearch?: (v: string) => void; placeholder?: string; right?: React.ReactNode }) {
  return (
    <header className="top-header">
      <div className="header-text">
        <span className="date">{longDate()}</span>
        <h1>
          Campus<span>eats</span>
        </h1>
      </div>
      {right ??
        (onSearch && (
          <div className="header-search">
            <i className="fa-solid fa-magnifying-glass" />
            <input type="text" placeholder={placeholder} value={search} onChange={(e) => onSearch(e.target.value)} />
            <i className="fa-solid fa-filter" />
          </div>
        ))}
    </header>
  );
}
