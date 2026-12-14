const relativeFormatter = new Intl.RelativeTimeFormat(undefined, { numeric: 'auto' });

export const STATUS_META = {
  up: {
    label: 'Operational',
    badgeClass:
      'border border-emerald-600/30 bg-emerald-500/10 text-emerald-800 dark:border-emerald-400/30 dark:text-emerald-300',
    dotClass: 'bg-emerald-500',
  },
  degraded: {
    label: 'Degraded',
    badgeClass:
      'border border-amber-600/30 bg-amber-500/10 text-amber-800 dark:border-amber-400/30 dark:text-amber-300',
    dotClass: 'bg-amber-500',
  },
  down: {
    label: 'Down',
    badgeClass:
      'border border-rose-600/30 bg-rose-500/10 text-rose-800 dark:border-rose-400/30 dark:text-rose-300',
    dotClass: 'bg-rose-500',
  },
  unknown: {
    label: 'Pending',
    badgeClass:
      'border border-[var(--pd-border-strong)] bg-[var(--pd-surface-muted)] text-[var(--pd-text-muted)]',
    dotClass: 'bg-slate-400',
  },
  open: {
    label: 'Open',
    badgeClass:
      'border border-rose-600/30 bg-rose-500/10 text-rose-800 dark:border-rose-400/30 dark:text-rose-300',
    dotClass: 'bg-rose-500',
  },
  resolved: {
    label: 'Resolved',
    badgeClass:
      'border border-emerald-600/30 bg-emerald-500/10 text-emerald-800 dark:border-emerald-400/30 dark:text-emerald-300',
    dotClass: 'bg-emerald-500',
  },
};

export const SEVERITY_META = {
  critical: {
    label: 'Critical',
    badgeClass:
      'border border-rose-600/30 bg-rose-500/10 text-rose-800 dark:border-rose-400/30 dark:text-rose-300',
  },
  high: {
    label: 'High',
    badgeClass:
      'border border-orange-600/30 bg-orange-500/10 text-orange-800 dark:border-orange-400/30 dark:text-orange-300',
  },
  medium: {
    label: 'Medium',
    badgeClass:
      'border border-amber-600/30 bg-amber-500/10 text-amber-800 dark:border-amber-400/30 dark:text-amber-300',
  },
  low: {
    label: 'Low',
    badgeClass:
      'border border-blue-600/30 bg-blue-500/10 text-blue-800 dark:border-blue-400/30 dark:text-blue-300',
  },
};

export function formatDuration(ms) {
  if (ms == null || Number.isNaN(ms) || ms < 0) {
    return '—';
  }
  if (ms < 1000) {
    return `${Math.round(ms)}ms`;
  }
  const totalSeconds = Math.floor(ms / 1000);
  const hours = Math.floor(totalSeconds / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  const seconds = totalSeconds % 60;

  if (hours > 0) {
    return minutes > 0 ? `${hours}h ${minutes}m` : `${hours}h`;
  }
  if (minutes > 0) {
    return seconds > 0 ? `${minutes}m ${seconds}s` : `${minutes}m`;
  }
  return `${seconds}s`;
}

export function formatUptime(pct) {
  if (pct == null || Number.isNaN(pct)) {
    return '—';
  }
  return `${Number(pct).toFixed(2)}%`;
}

export function formatDateTime(dateInput) {
  if (!dateInput) return '—';
  const date = new Date(dateInput);
  if (Number.isNaN(date.getTime())) return '—';
  return new Intl.DateTimeFormat(undefined, {
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  }).format(date);
}

export function formatRelativeTime(dateInput) {
  if (!dateInput) return 'Never';
  const date = new Date(dateInput);
  if (Number.isNaN(date.getTime())) return 'Never';

  const diffSeconds = Math.round((date.getTime() - Date.now()) / 1000);
  const absSeconds = Math.abs(diffSeconds);

  if (absSeconds < 45) return 'Just now';
  if (absSeconds < 3600) return relativeFormatter.format(Math.round(diffSeconds / 60), 'minute');
  if (absSeconds < 86400) return relativeFormatter.format(Math.round(diffSeconds / 3600), 'hour');
  return relativeFormatter.format(Math.round(diffSeconds / 86400), 'day');
}
