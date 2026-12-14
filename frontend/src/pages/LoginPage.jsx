import { useState } from 'react';
import { Link, Navigate, useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { useTheme } from '../context/ThemeContext';
import { useToast } from '../context/ToastContext';

export function LoginPage() {
  const { isAuthenticated, login } = useAuth();
  const { theme, toggleTheme } = useTheme();
  const toast = useToast();
  const navigate = useNavigate();
  const location = useLocation();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [touched, setTouched] = useState({});
  const [serverError, setServerError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  if (isAuthenticated) {
    return <Navigate to={location.state?.from?.pathname || '/'} replace />;
  }

  const emailError =
    touched.email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())
      ? 'Enter a valid email address.'
      : '';
  const passwordError = touched.password && !password ? 'Password is required.' : '';

  const handleSubmit = async (event) => {
    event.preventDefault();
    setTouched({ email: true, password: true });
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim()) || !password) {
      return;
    }

    setSubmitting(true);
    setServerError('');
    try {
      await login({ email: email.trim(), password });
      toast.success('Welcome back to PulseDesk');
      navigate(location.state?.from?.pathname || '/', { replace: true });
    } catch (err) {
      setServerError(err.message || 'Sign in failed.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="pd-hero-glow flex min-h-screen flex-col bg-[var(--pd-bg)] text-[var(--pd-text)]">
      <header className="border-b border-[var(--pd-border)] bg-[var(--pd-surface)]/85 backdrop-blur-md">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-4 sm:px-6">
          <div className="flex items-center gap-3">
            <span className="pd-tile-blue-cyan flex h-8 w-8 items-center justify-center rounded-[2px] text-white">
              <svg
                className="h-4 w-4"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2.2"
                aria-hidden="true"
              >
                <path strokeLinecap="round" strokeLinejoin="round" d="M3 12h4l3-7 4 14 3-7h4" />
              </svg>
            </span>
            <span className="font-serif-display text-xl font-medium">PulseDesk</span>
          </div>
          <button
            type="button"
            onClick={toggleTheme}
            aria-label={theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
            className="rounded-[2px] border border-[var(--pd-border-strong)] bg-[var(--pd-surface)] p-2 text-[var(--pd-text-muted)] hover:border-[var(--pd-brand)] hover:text-[var(--pd-text)]"
          >
            {theme === 'dark' ? '☀' : '☾'}
          </button>
        </div>
      </header>

      <div className="flex flex-1 items-center justify-center px-4 py-14">
        <div className="w-full max-w-md space-y-6">
          <div className="text-center">
            <p className="pd-eyebrow">Uptime &amp; Incident Operations</p>
            <h1 className="font-serif-display mt-3 text-4xl sm:text-[2.65rem]">
              Monitor reliability <span className="text-[var(--pd-brand)]">without noise.</span>
            </h1>
            <p className="mt-2.5 text-sm text-[var(--pd-text-muted)] [text-wrap:pretty]">
              Sign in to view live service health, timelines, and postmortems.
            </p>
          </div>

          <div className="pd-card p-7 sm:p-8">
            <form onSubmit={handleSubmit} noValidate className="space-y-5">
              {serverError ? (
                <div
                  role="alert"
                  className="rounded-[2px] border border-rose-500/40 bg-rose-500/10 px-3.5 py-2.5 text-sm text-rose-700 dark:text-rose-300"
                >
                  {serverError}
                </div>
              ) : null}

              <div>
                <label htmlFor="login-email" className="pd-mono-label block text-[var(--pd-text)]">
                  Email Address
                </label>
                <input
                  id="login-email"
                  name="email"
                  type="email"
                  autoComplete="username"
                  spellCheck={false}
                  enterKeyHint="next"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  onBlur={() => setTouched((prev) => ({ ...prev, email: true }))}
                  aria-invalid={Boolean(emailError)}
                  aria-describedby={emailError ? 'login-email-err' : undefined}
                  placeholder="engineer@company.com"
                  className="pd-input mt-2"
                />
                {emailError ? (
                  <p
                    id="login-email-err"
                    className="mt-1.5 text-xs text-rose-600 dark:text-rose-400"
                  >
                    {emailError}
                  </p>
                ) : null}
              </div>

              <div>
                <div className="flex items-center justify-between">
                  <label
                    htmlFor="login-password"
                    className="pd-mono-label block text-[var(--pd-text)]"
                  >
                    Password
                  </label>
                  <button
                    type="button"
                    onClick={() => setShowPassword((prev) => !prev)}
                    className="pd-mono-label text-[11px] text-[var(--pd-brand)] hover:underline"
                  >
                    {showPassword ? 'Hide' : 'Show'}
                  </button>
                </div>
                <input
                  id="login-password"
                  name="password"
                  type={showPassword ? 'text' : 'password'}
                  autoComplete="current-password"
                  enterKeyHint="done"
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  onBlur={() => setTouched((prev) => ({ ...prev, password: true }))}
                  aria-invalid={Boolean(passwordError)}
                  aria-describedby={passwordError ? 'login-password-err' : undefined}
                  className="pd-input mt-2"
                />
                {passwordError ? (
                  <p
                    id="login-password-err"
                    className="mt-1.5 text-xs text-rose-600 dark:text-rose-400"
                  >
                    {passwordError}
                  </p>
                ) : null}
              </div>

              <button type="submit" disabled={submitting} className="pd-btn-primary w-full py-3">
                <span>{submitting ? 'Signing in...' : 'Sign in'}</span>
                <span aria-hidden="true">→</span>
              </button>
            </form>

            <p className="mt-6 border-t border-[var(--pd-border)] pt-5 text-center text-sm text-[var(--pd-text-muted)]">
              Need an account?{' '}
              <Link to="/register" className="font-medium text-[var(--pd-brand)] hover:underline">
                Create account →
              </Link>
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
