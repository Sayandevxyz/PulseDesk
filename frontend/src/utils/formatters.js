const relativeFormatter = new Intl.RelativeTimeFormat(undefined, { numeric: 'auto' });

export const STATUS_META = {
  up: {
    label: 'Operational',
    badgeClass:
      'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 ring-1 ring-inset ring-emerald-600/25',
    dotClass: 'bg-emerald-500',
  },
  degraded: {
    label: 'Degraded',
    badgeClass:
      'bg-amber-500/15 text-amber-700 dark:text-amber-300 ring-1 ring-inset ring-amber-600/25',
    dotClass: 'bg-amber-500',
  },
  down: {
    label: 'Down',
    badgeClass:
      'bg-rose-500/15 text-rose-700 dark:text-rose-300 ring-1 ring-inset ring-rose-600/25',
    dotClass: 'bg-rose-500',
  },
  unknown: {
    label: 'Pending',
    badgeClass:
      'bg-slate-500/15 text-slate-700 dark:text-slate-300 ring-1 ring-inset ring-slate-500/25',
    dotClass: 'bg-slate-400',
  },
  open: {
    label: 'Open',
    badgeClass:
      'bg-rose-500/15 text-rose-700 dark:text-rose-300 ring-1 ring-inset ring-rose-600/25',
    dotClass: 'bg-rose-500',
  },
  resolved: {
    label: 'Resolved',
    badgeClass:
      'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 ring-1 ring-inset ring-emerald-600/25',
    dotClass: 'bg-emerald-500',
  },
};

export const SEVERITY_META = {
  critical: {
    label: 'Critical',
    badgeClass:
      'bg-rose-500/15 text-rose-700 dark:text-rose-300 ring-1 ring-inset ring-rose-600/25',
  },
  high: {
    label: 'High',
    badgeClass:
      'bg-orange-500/15 text-orange-700 dark:text-orange-300 ring-1 ring-inset ring-orange-600/25',
  },
  medium: {
    label: 'Medium',
    badgeClass:
      'bg-amber-500/15 text-amber-700 dark:text-amber-300 ring-1 ring-inset ring-amber-600/25',
  },
  low: {
    label: 'Low',
    badgeClass: 'bg-sky-500/15 text-sky-700 dark:text-sky-300 ring-1 ring-inset ring-sky-600/25',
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
