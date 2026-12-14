import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';

const ThemeContext = createContext(null);

function getSystemScheme() {
  if (typeof window === 'undefined' || !window.matchMedia) {
    return 'light';
  }
  return window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
}

function readStoredScheme() {
  try {
    const value = localStorage.getItem('color-scheme');
    return value === 'light' || value === 'dark' ? value : null;
  } catch {
    return null;
  }
}

function applySchemeToDocument(storedScheme, systemScheme) {
  const effective = storedScheme || systemScheme;
  const meta = document.querySelector('meta[name="color-scheme"]');
  if (meta) {
    meta.content = storedScheme || 'light dark';
  }
  document.documentElement.classList.toggle('dark', effective === 'dark');
  return effective;
}

export function ThemeProvider({ children }) {
  const [storedScheme, setStoredScheme] = useState(readStoredScheme);
  const [systemScheme, setSystemScheme] = useState(getSystemScheme);

  const resolvedTheme = storedScheme || systemScheme;

  useEffect(() => {
    applySchemeToDocument(storedScheme, systemScheme);
  }, [storedScheme, systemScheme]);

  useEffect(() => {
    const media = window.matchMedia?.('(prefers-color-scheme: dark)');
    if (!media) return undefined;

    const handleMediaChange = (event) => {
      setSystemScheme(event.matches ? 'dark' : 'light');
    };

    media.addEventListener('change', handleMediaChange);
    return () => media.removeEventListener('change', handleMediaChange);
  }, []);

  useEffect(() => {
    const handleStorage = (event) => {
      if (event.key === 'color-scheme') {
        setStoredScheme(
          event.newValue === 'light' || event.newValue === 'dark' ? event.newValue : null
        );
      }
    };
    window.addEventListener('storage', handleStorage);
    return () => window.removeEventListener('storage', handleStorage);
  }, []);

  const toggleTheme = useCallback(() => {
    const currentRendered = storedScheme || systemScheme;
    const target = currentRendered === 'dark' ? 'light' : 'dark';

    try {
      if (target === systemScheme) {
        localStorage.removeItem('color-scheme');
        setStoredScheme(null);
      } else {
        localStorage.setItem('color-scheme', target);
        setStoredScheme(target);
      }
    } catch {
      setStoredScheme(target === systemScheme ? null : target);
    }
  }, [storedScheme, systemScheme]);

  const value = useMemo(
    () => ({
      theme: resolvedTheme,
      isOverride: storedScheme !== null,
      toggleTheme,
    }),
    [resolvedTheme, storedScheme, toggleTheme]
  );

  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
}

export function useTheme() {
  const ctx = useContext(ThemeContext);
  if (!ctx) {
    throw new Error('useTheme must be used inside ThemeProvider');
  }
  return ctx;
}
