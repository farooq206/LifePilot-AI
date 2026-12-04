import { useState } from 'react';
import { NavLink, Outlet } from 'react-router-dom';
import ReminderBanner from '../components/ReminderBanner';
import '../App.css';
import '../styles/features.css';

const WORKSPACE_LINKS = [
  { to: '/', label: '▦ Dashboard', end: true },
  { to: '/assistant', label: '✧ AI Assistant' },
  { to: '/tasks', label: '☑ My Tasks' },
  { to: '/calendar', label: '▦ Calendar' },
  { to: '/email', label: '✉ Email Assistant' },
];

const MANAGEMENT_LINKS = [
  { to: '/approvals', label: '◷ Approvals' },
  { to: '/activity', label: '↗ Activity' },
  { to: '/memory', label: '🧠 Memory Management' },
];

function Layout() {
  const [menuOpen, setMenuOpen] = useState(false);
  const closeMenu = () => setMenuOpen(false);

  const renderLinks = links => (
    <nav className="sidebar-nav">
      {links.map(link => (
        <NavLink
          key={link.to}
          to={link.to}
          end={link.end}
          onClick={closeMenu}
          className={({ isActive }) => (isActive ? 'nav-item active' : 'nav-item')}
        >
          {link.label}
        </NavLink>
      ))}
    </nav>
  );

  return (
    <div className="app">
      <aside className={`sidebar ${menuOpen ? 'open' : ''}`}>
        <div className="brand">
          <div className="brand-icon">L</div>
          <span>LifePilot<span className="brand-ai"> AI</span></span>
        </div>

        <p className="nav-label">WORKSPACE</p>
        {renderLinks(WORKSPACE_LINKS)}

        <p className="nav-label tools-label">MANAGEMENT</p>
        {renderLinks(MANAGEMENT_LINKS)}

        <div className="sidebar-bottom">
          <div className="profile-avatar">FH</div>
          <div>
            <strong>Farooq Hussain</strong>
            <p>Personal Workspace</p>
          </div>
        </div>
      </aside>

      {menuOpen && <div className="sidebar-scrim" onClick={closeMenu} aria-hidden="true" />}

      <div className="page-area">
        <div className="mobile-bar">
          <button
            type="button"
            className="menu-button"
            onClick={() => setMenuOpen(open => !open)}
            aria-label="Toggle navigation menu"
            aria-expanded={menuOpen}
          >
            ☰
          </button>
          <span className="mobile-brand">LifePilot<span className="brand-ai"> AI</span></span>
        </div>

        <ReminderBanner />
        <Outlet />
      </div>
    </div>
  );
}

export default Layout;
