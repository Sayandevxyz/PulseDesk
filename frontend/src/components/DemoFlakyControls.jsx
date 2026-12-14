import { useEffect, useState } from 'react';
import { getDemoFlakyStatus, setDemoFlakyMode } from '../services/serviceApi';
import { useToast } from '../context/ToastContext';

const MODES = [
  { value: 'down', label: 'Simulate Down (503)' },
  { value: 'flaky', label: 'Flaky (2/3 fail)' },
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
    <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm dark:border-slate-800 dark:bg-slate-900">
      <div>
        <span className="font-semibold">Demo Target:</span>{' '}
        <code className="rounded bg-slate-100 px-1.5 py-0.5 text-xs dark:bg-slate-800">
          /demo/flaky
        </code>{' '}
        <span className="text-slate-600 dark:text-slate-400">
          — Toggle failure mode to demo 3-strike incident opening & auto-recovery.
        </span>
      </div>
      <div
        className="flex flex-wrap items-center gap-1.5"
        role="group"
        aria-label="Demo endpoint mode"
      >
        {MODES.map((item) => (
          <button
            key={item.value}
            type="button"
            disabled={updating}
            onClick={() => handleModeChange(item.value)}
            className={`rounded-lg px-2.5 py-1 text-xs font-medium transition-colors ${
              mode === item.value
                ? 'bg-blue-600 text-white'
                : 'border border-slate-200 text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800'
            }`}
          >
            {item.label}
          </button>
        ))}
      </div>
    </div>
  );
}
