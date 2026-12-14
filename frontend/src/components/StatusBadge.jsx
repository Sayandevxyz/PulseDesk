import { SEVERITY_META, STATUS_META } from '../utils/formatters';

export function StatusBadge({ status }) {
  const meta = STATUS_META[status] || STATUS_META.unknown;
  return (
    <span
      className={`font-mono-ui inline-flex items-center gap-1.5 rounded-[2px] px-2 py-0.5 text-[11px] font-medium uppercase tracking-[0.1em] ${meta.badgeClass}`}
    >
      <span className={`h-1.5 w-1.5 rounded-full ${meta.dotClass}`} aria-hidden="true" />
      {meta.label}
    </span>
  );
}

export function SeverityBadge({ severity }) {
  const meta = SEVERITY_META[severity] || SEVERITY_META.high;
  return (
    <span
      className={`font-mono-ui inline-flex items-center rounded-[2px] px-2 py-0.5 text-[11px] font-medium uppercase tracking-[0.1em] ${meta.badgeClass}`}
    >
      {meta.label}
    </span>
  );
}
