import { useState } from 'react';
import { Link, NavLink, Outlet, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { useTheme } from '../context/ThemeContext';

const NAV_ITEMS = [
  { to: '/', label: 'Dashboard', end: true, live: true },
  { to: '/services', label: 'Services', live: true },
  { to: '/incidents', label: 'Incidents', live: false },
];

export function Layout() {
  const { user, logout } = useAuth();
  const { theme, toggleTheme } = useTheme();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const navigate = useNavigate();

  const handleLogout = () => {
    logout();
    navigate('/login');
  };

  return (
    <div className="min-h-screen bg-[var(--pd-bg)] text-[var(--pd-text)]">
      <header className="sticky top-0 z-30 border-b border-[var(--pd-border)] bg-[var(--pd-surface)]/90 backdrop-blur-md">
        <div className="mx-auto flex min-h-16 max-w-7xl items-center justify-between gap-4 px-4 sm:px-6 lg:px-8">
          {/* Left: Original PulseDesk brand mark */}
          <NavLink to="/" className="flex items-center gap-3 text-[var(--pd-text)] no-underline">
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
            <span className="flex items-baseline gap-2">
              <span className="font-serif-display text-xl font-medium tracking-tight">
                PulseDesk
              </span>
              <span className="pd-mono-label hidden text-[10px] text-[var(--pd-text-muted)] sm:inline">
                OPS
              </span>
            </span>
          </NavLink>

          {/* Center: Uppercase mono navigation with green live dots */}
          <nav aria-label="Main navigation" className="hidden items-center gap-7 md:flex">
            {NAV_ITEMS.map((item) => (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.end}
                className={({ isActive }) =>
                  `font-mono-ui inline-flex items-center gap-2 border-b-2 py-5 text-[11px] font-medium uppercase tracking-[0.16em] transition-colors ${
                    isActive
                      ? 'border-[var(--pd-brand)] text-[var(--pd-text)]'
                      : 'border-transparent text-[var(--pd-text-muted)] hover:text-[var(--pd-text)]'
                  }`
                }
              >
                {item.live ? (
                  <span
                    className="h-1.5 w-1.5 rounded-full bg-[var(--pd-live)]"
                    aria-hidden="true"
                  />
                ) : null}
                <span>{item.label}</span>
              </NavLink>
            ))}
          </nav>

          {/* Right: Theme toggle, user/sign-out, and primary blue CTA with arrow */}
          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={toggleTheme}
              aria-label={theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
              title={theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
              className="rounded-[2px] border border-[var(--pd-border-strong)] bg-[var(--pd-surface)] p-2 text-[var(--pd-text-muted)] transition-colors hover:border-[var(--pd-brand)] hover:text-[var(--pd-text)]"
            >
              {theme === 'dark' ? (
                <svg
                  className="h-4 w-4"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="1.9"
                  aria-hidden="true"
                >
                  <circle cx="12" cy="12" r="4" />
                  <path
                    strokeLinecap="round"
                    d="M12 2v2m0 16v2M4.93 4.93l1.41 1.41m11.32 11.32 1.41 1.41M2 12h2m16 0h2M4.93 19.07l1.41-1.41m11.32-11.32 1.41-1.41"
                  />
                </svg>
              ) : (
                <svg
                  className="h-4 w-4"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="1.9"
                  aria-hidden="true"
                >
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    d="M21 12.79A9 9 0 1 1 11.21 3a7 7 0 0 0 9.79 9.79Z"
                  />
                </svg>
              )}
            </button>

            <span className="font-mono-ui hidden text-[11px] uppercase tracking-[0.12em] text-[var(--pd-text-muted)] lg:inline">
              {user?.name}
            </span>

            <button
              type="button"
              onClick={handleLogout}
              className="pd-btn-secondary hidden sm:inline-flex"
            >
              Sign out
            </button>

            <Link to="/services?add=1" className="pd-btn-primary hidden md:inline-flex">
              <span>New Monitor</span>
              <span aria-hidden="true">→</span>
            </Link>

            <button
              type="button"
              onClick={() => setMobileMenuOpen((prev) => !prev)}
              aria-expanded={mobileMenuOpen}
              aria-label="Toggle navigation menu"
              className="rounded-[2px] border border-[var(--pd-border-strong)] p-2 text-[var(--pd-text-muted)] hover:text-[var(--pd-text)] md:hidden"
            >
              <svg
                className="h-5 w-5"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                aria-hidden="true"
              >
                <path strokeLinecap="round" d="M4 6h16M4 12h16M4 18h16" />
              </svg>
            </button>
          </div>
        </div>

        {mobileMenuOpen ? (
          <div className="border-t border-[var(--pd-border)] bg-[var(--pd-surface)] px-4 py-4 md:hidden">
            <nav aria-label="Mobile navigation" className="flex flex-col gap-1">
              {NAV_ITEMS.map((item) => (
                <NavLink
                  key={item.to}
                  to={item.to}
                  end={item.end}
                  onClick={() => setMobileMenuOpen(false)}
                  className={({ isActive }) =>
                    `font-mono-ui flex items-center gap-2 rounded-[2px] px-3 py-2.5 text-[11px] font-medium uppercase tracking-[0.16em] ${
                      isActive
                        ? 'bg-[var(--pd-brand-soft)] text-[var(--pd-brand)]'
                        : 'text-[var(--pd-text-muted)] hover:bg-[var(--pd-surface-muted)] hover:text-[var(--pd-text)]'
                    }`
                  }
                >
                  {item.live ? (
                    <span
                      className="h-1.5 w-1.5 rounded-full bg-[var(--pd-live)]"
                      aria-hidden="true"
                    />
                  ) : null}
                  <span>{item.label}</span>
                </NavLink>
              ))}
              <Link
                to="/services?add=1"
                onClick={() => setMobileMenuOpen(false)}
                className="pd-btn-primary mt-2 w-full"
              >
                <span>New Monitor</span>
                <span aria-hidden="true">→</span>
              </Link>
              <div className="mt-3 flex items-center justify-between border-t border-[var(--pd-border)] pt-3">
                <span className="font-mono-ui text-[11px] text-[var(--pd-text-muted)]">
                  {user?.email}
                </span>
                <button type="button" onClick={handleLogout} className="pd-btn-secondary">
                  Sign out
                </button>
              </div>
            </nav>
          </div>
        ) : null}
      </header>

      <main className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
        <Outlet />
      </main>
    </div>
  );
}
