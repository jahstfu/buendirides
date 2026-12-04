import React, { useState } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';

const ASSETS = {
  busLogo: '/assets/bus-logo.png',
  copyrightLogo: '/assets/copyright-icon.png',
  bgTopLeft: '/home_background/jac.webp',
  bgTopRight: '/home_background/alps.webp',
  bgBottomLeft: '/home_background/dltb.jpg',
  bgBottomRight: '/home_background/ceres.jpg',
};

export default function Layout({ children, wrapperClass = '' }) {
  const navigate = useNavigate();
  const location = useLocation();

  const [user, setUser] = useState(() => {
    try {
      const saved = localStorage.getItem('buendi_user');
      return saved ? JSON.parse(saved) : null;
    } catch {
      return null;
    }
  });

  function handleLogout() {
    localStorage.removeItem('buendi_user');
    setUser(null);
    navigate('/login');
  }

  const isActive = (path) => (location.pathname === path ? 'nav-btn active-nav' : 'nav-btn');

  return (
    <div className={`page-wrapper ${wrapperClass}`}>
      <div className="bg-collage" aria-hidden="true">
        <div className="bg-cell">
          <img src={ASSETS.bgTopLeft} alt="JAC Liner Terminal" />
        </div>
        <div className="bg-cell">
          <img src={ASSETS.bgTopRight} alt="ALPS Bus Terminal" />
        </div>
        <div className="bg-cell">
          <img src={ASSETS.bgBottomLeft} alt="DLTB Co. Terminal" />
        </div>
        <div className="bg-cell">
          <img src={ASSETS.bgBottomRight} alt="Ceres Transport Terminal" />
        </div>
        <div className="bg-overlay" />
      </div>

      <header className="top-navbar">
        <div
          className="brand-box"
          role="button"
          tabIndex={0}
          onClick={() => navigate('/')}
          onKeyDown={(e) => e.key === 'Enter' && navigate('/')}
        >
          <img src={ASSETS.busLogo} alt="Buendi-Rides Bus Logo" className="bus-logo" />
          <span className="brand-title">BUENDI-RIDES</span>
        </div>

        <nav className="nav-links" aria-label="Main Navigation">
          <button type="button" className={isActive('/')} onClick={() => navigate('/')}>
            HOME
          </button>
          <button type="button" className={isActive('/schedule')} onClick={() => navigate('/schedule')}>
            SCHEDULE
          </button>
          <button type="button" className={isActive('/book')} onClick={() => navigate('/book')}>
            BOOK
          </button>
          {user && (
            <button type="button" className={isActive('/profile')} onClick={() => navigate('/profile')}>
              MY BOOKINGS
            </button>
          )}
          <button type="button" className={isActive('/about')} onClick={() => navigate('/about')}>
            ABOUT
          </button>
          {user ? (
            <button type="button" className="nav-btn" onClick={handleLogout}>
              LOGOUT
            </button>
          ) : (
            <button type="button" className={isActive('/login')} onClick={() => navigate('/login')}>
              LOGIN
            </button>
          )}
        </nav>
      </header>

      <div className="layout-content">{children}</div>

      <footer className="bottom-footer">
        <div className="footer-left">
          <img src={ASSETS.copyrightLogo} alt="Copyright Icon" className="copyright-logo" />
          <span className="footer-text">JUSTIN RAYALA INC.</span>
        </div>

        <div className="footer-text">BUENDI-RIDES 2026</div>

        <button
          type="button"
          className="footer-btn"
          onClick={() => navigate('/profile')}
        >
          LOOK AT YOUR NEXT BOOK
        </button>
      </footer>
    </div>
  );
}