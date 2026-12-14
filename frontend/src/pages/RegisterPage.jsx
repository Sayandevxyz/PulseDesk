import { useState } from 'react';
import { Link, Navigate, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';

export function RegisterPage() {
  const { isAuthenticated, register } = useAuth();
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
    <div className="flex min-h-screen items-center justify-center bg-slate-50 px-4 py-12 dark:bg-slate-950">
      <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-8 shadow-sm dark:border-slate-800 dark:bg-slate-900">
        <div className="mb-6 flex items-center gap-2.5">
          <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-blue-600 text-white">
            <svg
              className="h-5 w-5"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2.2"
              aria-hidden="true"
            >
              <path strokeLinecap="round" strokeLinejoin="round" d="M3 12h4l3-7 4 14 3-7h4" />
            </svg>
          </span>
          <div>
            <h1 className="text-xl font-bold tracking-tight">Create PulseDesk account</h1>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Start monitoring your endpoints in seconds
            </p>
          </div>
        </div>

        <form onSubmit={handleSubmit} noValidate className="space-y-4">
          {serverError ? (
            <div
              role="alert"
              className="rounded-lg border border-rose-500/40 bg-rose-500/10 px-3.5 py-2.5 text-sm text-rose-700 dark:text-rose-300"
            >
              {serverError}
            </div>
          ) : null}

          <div>
            <label htmlFor="reg-name" className="block text-sm font-medium">
              Full name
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
              className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm focus:border-blue-500 focus:outline-none dark:border-slate-700 dark:bg-slate-950"
            />
            {nameError ? (
              <p id="reg-name-err" className="mt-1 text-xs text-rose-600 dark:text-rose-400">
                {nameError}
              </p>
            ) : null}
          </div>

          <div>
            <label htmlFor="reg-email" className="block text-sm font-medium">
              Email address
            </label>
            <p id="reg-email-hint" className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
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
              className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm focus:border-blue-500 focus:outline-none dark:border-slate-700 dark:bg-slate-950"
            />
            {emailError ? (
              <p id="reg-email-err" className="mt-1 text-xs text-rose-600 dark:text-rose-400">
                {emailError}
              </p>
            ) : null}
          </div>

          <div>
            <div className="flex items-center justify-between">
              <label htmlFor="reg-password" className="block text-sm font-medium">
                Password
              </label>
              <button
                type="button"
                onClick={() => setShowPassword((prev) => !prev)}
                className="text-xs font-medium text-blue-600 hover:underline dark:text-blue-400"
              >
                {showPassword ? 'Hide password' : 'Show password'}
              </button>
            </div>
            <p id="reg-pass-hint" className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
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
              className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm focus:border-blue-500 focus:outline-none dark:border-slate-700 dark:bg-slate-950"
            />
            {passwordError ? (
              <p id="reg-pass-err" className="mt-1 text-xs text-rose-600 dark:text-rose-400">
                {passwordError}
              </p>
            ) : null}
          </div>

          <button
            type="submit"
            disabled={submitting}
            className="w-full rounded-lg bg-blue-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-blue-700 disabled:opacity-50"
          >
            {submitting ? 'Creating account...' : 'Create account'}
          </button>
        </form>

        <p className="mt-6 text-center text-sm text-slate-600 dark:text-slate-400">
          Already have an account?{' '}
          <Link
            to="/login"
            className="font-semibold text-blue-600 hover:underline dark:text-blue-400"
          >
            Sign in
          </Link>
        </p>
      </div>
    </div>
  );
}
