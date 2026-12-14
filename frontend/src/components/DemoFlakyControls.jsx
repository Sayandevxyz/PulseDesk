import { useEffect, useState } from 'react';
import { getDemoFlakyStatus, setDemoFlakyMode } from '../services/serviceApi';
import { useToast } from '../context/ToastContext';

const MODES = [
  { value: 'down', label: 'Simulate Down (503)' },
  { value: 'flaky', label: 'Flaky (2/3 Fail)' },
  { value: 'up', label: 'Healthy (200)' },
];

export function DemoFlakyControls() {
  const [mode, setMode] = useState(null);
  const [updating, setUpdating] = useState(false);
  const toast = useToast();

  useEffect(() => {
    let mounted = true;
    getDemoFlakyStatus()
      .then((res) => {
        if (mounted) setMode(res.mode);
      })
      .catch(() => {
        // Ignore if demo status check fails
      });
    return () => {
      mounted = false;
    };
  }, []);

  const handleModeChange = async (nextMode) => {
    setUpdating(true);
    try {
      const res = await setDemoFlakyMode(nextMode);
      setMode(res.mode);
      toast.info(`Demo /demo/flaky endpoint set to "${res.mode}"`);
    } catch (err) {
      toast.error(err.message);
    } finally {
      setUpdating(false);
    }
  };

  if (!mode) return null;

  return (
    <div className="pd-card flex flex-wrap items-center justify-between gap-4 px-5 py-3.5 text-sm">
      <div className="flex flex-wrap items-center gap-2.5">
        <span className="pd-eyebrow">Sandbox Target</span>
        <code className="font-mono-ui rounded-[2px] border border-[var(--pd-border)] bg-[var(--pd-surface-muted)] px-2 py-0.5 text-xs text-[var(--pd-text)]">
          /demo/flaky
        </code>
        <span className="text-xs text-[var(--pd-text-muted)]">
          Toggle response mode to demonstrate 3-strike incident opening &amp; recovery.
        </span>
      </div>
      <div
        className="flex flex-wrap items-center gap-1.5"
        role="group"
        aria-label="Demo endpoint mode"
      >
        {MODES.map((item) => {
          const active = mode === item.value;
          return (
            <button
              key={item.value}
              type="button"
              disabled={updating}
              onClick={() => handleModeChange(item.value)}
              className={`font-mono-ui rounded-[2px] border px-2.5 py-1.5 text-[11px] font-medium uppercase tracking-[0.1em] transition-colors ${
                active
                  ? 'border-[var(--pd-brand)] bg-[var(--pd-brand)] text-white'
                  : 'border-[var(--pd-border-strong)] bg-[var(--pd-surface)] text-[var(--pd-text-muted)] hover:border-[var(--pd-brand)] hover:text-[var(--pd-text)]'
              }`}
            >
              {item.label}
            </button>
          );
        })}
      </div>
    </div>
  );
}
