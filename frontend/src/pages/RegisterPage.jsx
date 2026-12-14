import { useState } from 'react';
import { Link, Navigate, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { useTheme } from '../context/ThemeContext';
import { useToast } from '../context/ToastContext';

export function RegisterPage() {
  const { isAuthenticated, register } = useAuth();
  const { theme, toggleTheme } = useTheme();
  const toast = useToast();
  const navigate = useNavigate();

  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [touched, setTouched] = useState({});
  const [serverError, setServerError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  if (isAuthenticated) {
    return <Navigate to="/" replace />;
  }

  const nameError =
    touched.name && name.trim().length < 2 ? 'Name must be at least 2 characters.' : '';
  const emailError =
    touched.email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())
      ? 'Enter a valid email address.'
      : '';
  const passwordError =
    touched.password && password.length < 6 ? 'Password must be at least 6 characters.' : '';

  const handleSubmit = async (event) => {
    event.preventDefault();
    setTouched({ name: true, email: true, password: true });

    if (
      name.trim().length < 2 ||
      !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim()) ||
      password.length < 6
    ) {
      return;
    }

    setSubmitting(true);
    setServerError('');
    try {
      await register({ name: name.trim(), email: email.trim(), password });
      toast.success('Account created successfully');
      navigate('/', { replace: true });
    } catch (err) {
      setServerError(err.message || 'Registration failed.');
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
            <p className="pd-eyebrow">Create Workspace Account</p>
            <h1 className="font-serif-display mt-3 text-4xl sm:text-[2.65rem]">
              Start monitoring <span className="text-[var(--pd-brand)]">in seconds.</span>
            </h1>
            <p className="mt-2.5 text-sm text-[var(--pd-text-muted)] [text-wrap:pretty]">
              Automated checks, 3-failure incident gating, and structured postmortems.
            </p>
          </div>

          <div className="pd-card p-7 sm:p-8">
            <form onSubmit={handleSubmit} noValidate className="space-y-4">
              {serverError ? (
                <div
                  role="alert"
                  className="rounded-[2px] border border-rose-500/40 bg-rose-500/10 px-3.5 py-2.5 text-sm text-rose-700 dark:text-rose-300"
                >
                  {serverError}
                </div>
              ) : null}

              <div>
                <label htmlFor="reg-name" className="pd-mono-label block text-[var(--pd-text)]">
                  Full Name
                </label>
                <input
                  id="reg-name"
                  name="name"
                  type="text"
                  autoComplete="name"
                  enterKeyHint="next"
                  required
                  minLength={2}
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  onBlur={() => setTouched((prev) => ({ ...prev, name: true }))}
                  aria-invalid={Boolean(nameError)}
                  aria-describedby={nameError ? 'reg-name-err' : undefined}
                  placeholder="Sayan Mandal"
                  className="pd-input mt-2"
                />
                {nameError ? (
                  <p id="reg-name-err" className="mt-1.5 text-xs text-rose-600 dark:text-rose-400">
                    {nameError}
                  </p>
                ) : null}
              </div>

              <div>
                <label htmlFor="reg-email" className="pd-mono-label block text-[var(--pd-text)]">
                  Email Address
                </label>
                <p id="reg-email-hint" className="mt-1 text-xs text-[var(--pd-text-muted)]">
                  Format: you@company.com
                </p>
                <input
                  id="reg-email"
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
                  aria-describedby={emailError ? 'reg-email-hint reg-email-err' : 'reg-email-hint'}
                  placeholder="engineer@company.com"
                  className="pd-input mt-1.5"
                />
                {emailError ? (
                  <p id="reg-email-err" className="mt-1.5 text-xs text-rose-600 dark:text-rose-400">
                    {emailError}
                  </p>
                ) : null}
              </div>

              <div>
                <div className="flex items-center justify-between">
                  <label
                    htmlFor="reg-password"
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
                <p id="reg-pass-hint" className="mt-1 text-xs text-[var(--pd-text-muted)]">
                  Minimum 6 characters
                </p>
                <input
                  id="reg-password"
                  name="password"
                  type={showPassword ? 'text' : 'password'}
                  autoComplete="new-password"
                  enterKeyHint="done"
                  required
                  minLength={6}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  onBlur={() => setTouched((prev) => ({ ...prev, password: true }))}
                  aria-invalid={Boolean(passwordError)}
                  aria-describedby={passwordError ? 'reg-pass-hint reg-pass-err' : 'reg-pass-hint'}
                  className="pd-input mt-1.5"
                />
                {passwordError ? (
                  <p id="reg-pass-err" className="mt-1.5 text-xs text-rose-600 dark:text-rose-400">
                    {passwordError}
                  </p>
                ) : null}
              </div>

              <button
                type="submit"
                disabled={submitting}
                className="pd-btn-primary mt-2 w-full py-3"
              >
                <span>{submitting ? 'Creating account...' : 'Create account'}</span>
                <span aria-hidden="true">→</span>
              </button>
            </form>

            <p className="mt-6 border-t border-[var(--pd-border)] pt-5 text-center text-sm text-[var(--pd-text-muted)]">
              Already have an account?{' '}
              <Link to="/login" className="font-medium text-[var(--pd-brand)] hover:underline">
                Sign in →
              </Link>
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
