import { useState } from 'react';
import { NavLink, Outlet, useLocation } from 'react-router-dom';

import ReminderBanner from '../components/ReminderBanner';
import { useAuth } from '../context/useAuth';
import BrandMark from '../components/BrandMark';
import { useWorkspace } from '../context/useWorkspace';

import '../App.css';
import '../styles/features.css';

const WORKSPACE_LINKS = [
  { to: '/', label: 'Dashboard', end: true },
  { to: '/assistant', label: 'AI Assistant' },
  { to: '/tasks', label: 'My Tasks' },
  { to: '/calendar', label: 'Calendar' },
  { to: '/email', label: 'Email Assistant' },
];

const MANAGEMENT_LINKS = [
  { to: '/approvals', label: 'Approvals' },
  { to: '/activity', label: 'Activity' },
  { to: '/memory', label: 'Memory Management' },
];

function Layout() {
  const [menuOpen, setMenuOpen] = useState(false);
  const [logoutError, setLogoutError] = useState('');
  const location = useLocation();

  const { user, logout } = useAuth();
  const { loading: workspaceLoading, error: workspaceError, refreshWorkspace } = useWorkspace();

  const closeMenu = () => setMenuOpen(false);

  const renderLinks = links => (
    <nav className="sidebar-nav">
      {links.map(link => (
        <NavLink
          key={link.to}
          to={link.to}
          end={link.end}
          onClick={closeMenu}
          className={({ isActive }) =>
            isActive ? 'nav-item active' : 'nav-item'
          }
        >
          {link.label}
        </NavLink>
      ))}
    </nav>
  );

  const email = user?.email || '';
  const displayName = user?.display_name || email.split('@')[0] || 'Personal Workspace';
  const initials = displayName.split(/\s+/).map(part => part[0]).slice(0, 2).join('').toUpperCase();

  async function handleLogout() {
    setLogoutError('');

    try {
      await logout();
    } catch (error) {
      setLogoutError(error.message || 'Unable to log out. Please try again.');
    }
  }

  return (
    <div className="app">
      <aside className={`sidebar ${menuOpen ? 'open' : ''}`}>
        <p className="nav-label">WORKSPACE</p>
        {renderLinks(WORKSPACE_LINKS)}

        <p className="nav-label tools-label">MANAGEMENT</p>
        {renderLinks(MANAGEMENT_LINKS)}

        <div className="sidebar-bottom">
          <div className="profile-avatar">{initials}</div>

          <div className="profile-details">
            <strong title={displayName}>{displayName}</strong>
            <p title={email}>{email || 'Personal Workspace'}</p>
          </div>

          <button
            type="button"
            className="logout-button"
            onClick={handleLogout}
            title="Sign out"
            aria-label="Sign out"
          >
            Logout
          </button>
        </div>

        {logoutError && (
          <p className="auth-error" role="alert">
            {logoutError}
          </p>
        )}

      </aside>

      {menuOpen && (
        <div
          className="sidebar-scrim"
          onClick={closeMenu}
          aria-hidden="true"
        />
      )}

      <div className={`page-area ${location.pathname === '/assistant' ? 'assistant-page-area' : ''}`}>
        <header className="site-header">
          <button
            type="button"
            className="menu-button site-menu-button"
            onClick={() => setMenuOpen(open => !open)}
            aria-label="Toggle navigation menu"
            aria-expanded={menuOpen}
          >
            ☰
          </button>

          <div className="site-header-brand">
            <BrandMark className="site-header-mark" />
            <div className="site-header-wordmark">
              <strong>LifePilot<span> AI</span></strong>
              <small>A personal staff for everyone</small>
            </div>
          </div>

          <div className="site-header-credit">
            <span className="creator-avatar" aria-hidden="true">MF</span>
            <div>
              <span>PROJECT CREATOR</span>
              <strong>MD Farooq Hussain</strong>
            </div>
          </div>
        </header>

        {workspaceLoading && <p className="lp-muted" role="status">Loading your workspace?</p>}
        {workspaceError && (
          <p className="lp-error" role="alert">
            {workspaceError}{' '}
            <button type="button" className="lp-link" onClick={() => refreshWorkspace().catch(() => {})}>Retry</button>
          </p>
        )}
        <ReminderBanner key={user?.id || 'anonymous'} />
        <Outlet />
      </div>
    </div>
  );
}

export default Layout;
