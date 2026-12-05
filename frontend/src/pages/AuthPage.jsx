import { useState } from 'react';
import { Link, Navigate, useLocation, useNavigate } from 'react-router-dom';

import { useAuth } from '../context/useAuth';
import BrandMark from '../components/BrandMark';
import '../styles/auth.css';

function AuthPage({ mode }) {
  const isRegister = mode === 'register';

  const { user, loading, login, register } = useAuth();

  const navigate = useNavigate();
  const location = useLocation();

  const [displayName, setDisplayName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  if (loading) {
    return (
      <div className="auth-loading">
        Loading LifePilot AI...
      </div>
    );
  }

  if (user) {
    return <Navigate to="/" replace />;
  }

  async function handleSubmit(event) {
    event.preventDefault();
    setError('');

    if (isRegister && password !== confirmPassword) {
      setError('Passwords do not match.');
      return;
    }

    setSubmitting(true);

    try {
      if (isRegister) {
        await register(displayName.trim(), email.trim(), password);
      } else {
        await login(email.trim(), password);
      }

      const destination = location.state?.from?.pathname || '/';
      navigate(destination, { replace: true });
    } catch (err) {
      setError(err.message || 'Authentication failed. Please try again.');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <main className="auth-page">
      <section className="auth-card">
        <div className="auth-brand">
          <BrandMark className="auth-logo" />
          <span>
            LifePilot<span className="auth-brand-ai"> AI</span>
            <small className="auth-brand-tagline">Your personal chief of staff</small>
          </span>
        </div>
        <div className="auth-creator">
          <span className="auth-creator-badge" aria-hidden="true">MF</span>
          <span>
            <small>PROJECT CREATOR</small>
            <strong>MD Farooq Hussain</strong>
          </span>
        </div>

        <div className="auth-heading">
          <h1>
            {isRegister ? 'Create your account' : 'Welcome back'}
          </h1>

          <p>
            {isRegister
              ? 'Give your personal chief of staff one private place to help.'
              : 'Your tasks, plans, and everyday details are ready when you are.'}
          </p>
        </div>

        <form onSubmit={handleSubmit} className="auth-form">
          {isRegister && (
            <>
              <label htmlFor="auth-name">Your name</label>
              <input
                id="auth-name"
                type="text"
                value={displayName}
                onChange={event => setDisplayName(event.target.value)}
                placeholder="e.g. Farooq Hussain"
                autoComplete="name"
                minLength={2}
                maxLength={80}
                required
              />
            </>
          )}

          <label htmlFor="auth-email">Email address</label>

          <input
            id="auth-email"
            type="email"
            value={email}
            onChange={event => setEmail(event.target.value)}
            placeholder="you@example.com"
            autoComplete="email"
            required
          />

          <label htmlFor="auth-password">Password</label>

          <input
            id="auth-password"
            type="password"
            value={password}
            onChange={event => setPassword(event.target.value)}
            placeholder="Enter your password"
            autoComplete={isRegister ? 'new-password' : 'current-password'}
            minLength={isRegister ? 8 : 1}
            maxLength={128}
            required
          />

          {isRegister && (
            <>
              <label htmlFor="auth-confirm-password">
                Confirm password
              </label>

              <input
                id="auth-confirm-password"
                type="password"
                value={confirmPassword}
                onChange={event => setConfirmPassword(event.target.value)}
                placeholder="Confirm your password"
                autoComplete="new-password"
                minLength={8}
                maxLength={128}
                required
              />
            </>
          )}

          {error && (
            <div className="auth-error" role="alert">
              {error}
            </div>
          )}

          <button
            type="submit"
            className="auth-submit"
            disabled={submitting}
          >
            {submitting
              ? 'Please wait...'
              : isRegister
                ? 'Create account'
                : 'Sign in'}
          </button>
        </form>

        <div className="auth-switch">
          {isRegister ? (
            <>
              Already have an account?{' '}
              <Link to="/login">Sign in</Link>
            </>
          ) : (
            <>
              New to LifePilot AI?{' '}
              <Link to="/register">Create an account</Link>
            </>
          )}
        </div>

        <p className="auth-footer">
          Your private workspace for everyday life admin.
        </p>
      </section>
    </main>
  );
}

export default AuthPage;
