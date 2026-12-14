import { useState } from 'react';
import { Link } from 'react-router-dom';
import { listIncidents } from '../services/incidentApi';
import { useAsyncData } from '../hooks/useAsyncData';
import { usePolling } from '../hooks/usePolling';
import { TableSkeleton } from '../components/Skeleton';
import { EmptyState } from '../components/EmptyState';
import { SeverityBadge, StatusBadge } from '../components/StatusBadge';
import { formatDateTime, formatDuration } from '../utils/formatters';

export function IncidentsPage() {
  const [statusFilter, setStatusFilter] = useState('');
  const [severityFilter, setSeverityFilter] = useState('');
  const [page, setPage] = useState(1);

  const { data, loading, error, refetch } = useAsyncData(
    () =>
      listIncidents({
        page,
        limit: 15,
        ...(statusFilter ? { status: statusFilter } : {}),
        ...(severityFilter ? { severity: severityFilter } : {}),
      }),
    [page, statusFilter, severityFilter]
  );

  usePolling(() => refetch({ silent: true }), 10000);

  const items = data?.items || [];
  const pagination = data?.pagination || { page: 1, totalPages: 1, totalItems: 0 };

  return (
    <div className="space-y-7">
      <section className="pd-hero-glow pd-card px-6 py-8 sm:px-8">
        <div className="flex flex-wrap items-end justify-between gap-6">
          <div>
            <p className="pd-eyebrow">Incident Operations</p>
            <h1
              id="incidents-heading"
              className="font-serif-display mt-3 text-4xl sm:text-[2.5rem]"
            >
              Outage log &amp; <span className="text-[var(--pd-brand)]">postmortems.</span>
            </h1>
            <p className="mt-2.5 max-w-2xl text-sm text-[var(--pd-text-muted)] [text-wrap:pretty]">
              Track automatically detected outages, inspect response timelines, and document root
              causes.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <select
              aria-label="Filter by incident status"
              value={statusFilter}
              onChange={(e) => {
                setStatusFilter(e.target.value);
                setPage(1);
              }}
              className="pd-input font-mono-ui w-auto text-xs uppercase tracking-[0.1em]"
            >
              <option value="">All statuses</option>
              <option value="open">Open</option>
              <option value="resolved">Resolved</option>
            </select>

            <select
              aria-label="Filter by severity"
              value={severityFilter}
              onChange={(e) => {
                setSeverityFilter(e.target.value);
                setPage(1);
              }}
              className="pd-input font-mono-ui w-auto text-xs uppercase tracking-[0.1em]"
            >
              <option value="">All severities</option>
              <option value="critical">Critical</option>
              <option value="high">High</option>
              <option value="medium">Medium</option>
              <option value="low">Low</option>
            </select>
          </div>
        </div>
      </section>

      {loading ? (
        <TableSkeleton rows={4} />
      ) : error ? (
        <div className="pd-card border-rose-500/40 p-5 text-sm text-rose-700 dark:text-rose-300">
          {error}
        </div>
      ) : items.length === 0 ? (
        <EmptyState
          title="No incidents found"
          description={
            statusFilter || severityFilter
              ? 'Try clearing your status or severity filters.'
              : 'Incidents open automatically when a monitored service fails 3 consecutive health checks.'
          }
        />
      ) : (
        <div className="space-y-4">
          <div
            tabIndex={0}
            role="region"
            aria-labelledby="incidents-heading"
            className="table-wrapper responsive-table pd-card"
          >
            <table className="text-left text-sm">
              <thead>
                <tr className="border-b border-[var(--pd-border)] bg-[var(--pd-surface-muted)]/70 text-[var(--pd-text-muted)]">
                  <th className="pd-mono-label px-5 py-3.5">Incident</th>
                  <th className="pd-mono-label px-5 py-3.5">Service</th>
                  <th className="pd-mono-label px-5 py-3.5">Status</th>
                  <th className="pd-mono-label px-5 py-3.5">Severity</th>
                  <th className="pd-mono-label px-5 py-3.5">Started</th>
                  <th className="pd-mono-label px-5 py-3.5">Downtime</th>
                  <th className="pd-mono-label px-5 py-3.5">Postmortem</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--pd-border)]">
                {items.map((inc) => {
                  const hasPostmortem = Boolean(
                    inc.postmortem?.rootCause || inc.postmortem?.resolution
                  );
                  return (
                    <tr key={inc._id} className="hover:bg-[var(--pd-surface-muted)]/50">
                      <td data-label="Incident" className="px-5 py-4">
                        <Link
                          to={`/incidents/${inc._id}`}
                          className="font-semibold text-[var(--pd-text)] hover:text-[var(--pd-brand)] hover:underline"
                        >
                          {inc.title}
                        </Link>
                      </td>
                      <td data-label="Service" className="px-5 py-4">
                        {inc.service ? (
                          <Link
                            to={`/services/${inc.service._id}`}
                            className="text-[var(--pd-text-muted)] hover:text-[var(--pd-brand)] hover:underline"
                          >
                            {inc.service.name}
                          </Link>
                        ) : (
                          '—'
                        )}
                      </td>
                      <td data-label="Status" className="px-5 py-4">
                        <StatusBadge status={inc.status} />
                      </td>
                      <td data-label="Severity" className="px-5 py-4">
                        <SeverityBadge severity={inc.severity} />
                      </td>
                      <td
                        data-label="Started"
                        className="font-mono-ui px-5 py-4 text-xs text-[var(--pd-text-muted)]"
                      >
                        {formatDateTime(inc.startedAt)}
                      </td>
                      <td data-label="Downtime" className="px-5 py-4 tabular-nums">
                        {inc.status === 'resolved' ? formatDuration(inc.durationMs) : 'Ongoing'}
                      </td>
                      <td data-label="Postmortem" className="px-5 py-4">
                        {hasPostmortem ? (
                          <span className="pd-mono-label text-[11px] text-emerald-700 dark:text-emerald-300">
                            Completed
                          </span>
                        ) : (
                          <span className="pd-mono-label text-[11px] text-[var(--pd-text-muted)]">
                            Pending
                          </span>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          <div className="flex items-center justify-between text-xs text-[var(--pd-text-muted)]">
            <span className="font-mono-ui uppercase tracking-[0.1em]">
              Page {pagination.page} of {pagination.totalPages} ({pagination.totalItems} total)
            </span>
            <div className="flex gap-2">
              <button
                type="button"
                disabled={pagination.page <= 1}
                onClick={() => setPage((p) => Math.max(1, p - 1))}
                className="pd-btn-secondary px-3 py-1.5 text-[11px]"
              >
                ← Prev
              </button>
              <button
                type="button"
                disabled={pagination.page >= pagination.totalPages}
                onClick={() => setPage((p) => p + 1)}
                className="pd-btn-secondary px-3 py-1.5 text-[11px]"
              >
                Next →
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
