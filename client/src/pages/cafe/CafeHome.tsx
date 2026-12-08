import { useState } from 'react';
import { Link, useNavigate } from 'react-router';
import '@/v1/cafe-home.css';

const PICKS = [
  { name: 'Fried Rice', price: 80, img: '/assets/v1/friedrice.webp', tone: 'green' },
  { name: 'Egg Burji', price: 60, img: '/assets/v1/burji.webp', tone: 'pink' },
  { name: 'Butter Chicken', price: 130, img: '/assets/v1/butterchicken-bowl.webp', tone: 'orange' },
];

/** Campuseats landing (v1 CafeH.html). */
export default function CafeHome() {
  const navigate = useNavigate();
  const [q, setQ] = useState('');
  const search = (term = q) => navigate(`/cafe/menu${term ? `?q=${encodeURIComponent(term)}` : ''}`);
  return (
    <div className="v1-cafeh">
      <header className="navbar">
        <div className="logo">
          Campus<span>eats</span>
        </div>
        <nav>
          <div className="search-box">
            <input type="text" placeholder="Search..." value={q} onChange={(e) => setQ(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && search()} />
            <i className="fa-solid fa-magnifying-glass" style={{ cursor: 'pointer' }} onClick={() => search()} />
          </div>
          <Link to="/">Home</Link>
          <Link to="/cafe/menu">Menu</Link>
          <Link to="/cafe/cart">Cart</Link>
          <Link to="/cafe/orders">My Orders</Link>
        </nav>
        <div className="nav-icons" />
      </header>

      <section className="hero">
        <div className="hero-text">
          <h1>
            Order your
            <br />
            <span>favourite Foods</span>
          </h1>
          <p>Fresh and tasty food delivered to your doorstep with fast service.</p>
          <div className="order-action">
            <Link to="/cafe/menu" className="order-now-btn">
              <span className="icon-circle">
                <i className="fa-solid fa-bag-shopping" />
              </span>
              Order Now
            </Link>
          </div>
          <div className="food-list">
            {PICKS.map((p) => (
              <div key={p.name} className={`food-card ${p.tone}`} onClick={() => search(p.name)} style={{ cursor: 'pointer' }}>
                <img src={p.img} alt={p.name} />
                <h4>{p.name}</h4>
                <p>₹{p.price}</p>
              </div>
            ))}
          </div>
        </div>
        <div className="hero-image">
          <img src="/assets/v1/hero-biryani.webp" alt="Chicken biryani" />
        </div>
      </section>
    </div>
  );
}
