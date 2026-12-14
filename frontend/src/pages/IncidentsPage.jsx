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
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 id="incidents-heading" className="text-2xl font-bold tracking-tight">
            Incidents
          </h1>
          <p className="text-sm text-slate-600 dark:text-slate-400">
            Track automatic outages, investigate timelines, and document postmortems.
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
            className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-900"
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
            className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-900"
          >
            <option value="">All severities</option>
            <option value="critical">Critical</option>
            <option value="high">High</option>
            <option value="medium">Medium</option>
            <option value="low">Low</option>
          </select>
        </div>
      </div>

      {loading ? (
        <TableSkeleton rows={4} />
      ) : error ? (
        <div className="rounded-xl border border-rose-500/30 bg-rose-500/10 p-5 text-sm text-rose-700 dark:text-rose-300">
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
            className="table-wrapper responsive-table rounded-xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900"
          >
            <table className="text-left text-sm">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50/80 text-xs uppercase text-slate-500 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-400">
                  <th className="px-4 py-3 font-semibold">Incident</th>
                  <th className="px-4 py-3 font-semibold">Service</th>
                  <th className="px-4 py-3 font-semibold">Status</th>
                  <th className="px-4 py-3 font-semibold">Severity</th>
                  <th className="px-4 py-3 font-semibold">Started</th>
                  <th className="px-4 py-3 font-semibold">Downtime</th>
                  <th className="px-4 py-3 font-semibold">Postmortem</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
                {items.map((inc) => {
                  const hasPostmortem = Boolean(
                    inc.postmortem?.rootCause || inc.postmortem?.resolution
                  );
                  return (
                    <tr key={inc._id}>
                      <td data-label="Incident" className="px-4 py-3.5">
                        <Link
                          to={`/incidents/${inc._id}`}
                          className="font-semibold text-blue-600 hover:underline dark:text-blue-400"
                        >
                          {inc.title}
                        </Link>
                      </td>
                      <td data-label="Service" className="px-4 py-3.5">
                        {inc.service ? (
                          <Link
                            to={`/services/${inc.service._id}`}
                            className="text-slate-700 hover:underline dark:text-slate-300"
                          >
                            {inc.service.name}
                          </Link>
                        ) : (
                          '—'
                        )}
                      </td>
                      <td data-label="Status" className="px-4 py-3.5">
                        <StatusBadge status={inc.status} />
                      </td>
                      <td data-label="Severity" className="px-4 py-3.5">
                        <SeverityBadge severity={inc.severity} />
                      </td>
                      <td
                        data-label="Started"
                        className="px-4 py-3.5 text-xs text-slate-600 dark:text-slate-400"
                      >
                        {formatDateTime(inc.startedAt)}
                      </td>
                      <td data-label="Downtime" className="px-4 py-3.5">
                        {inc.status === 'resolved' ? formatDuration(inc.durationMs) : 'Ongoing'}
                      </td>
                      <td data-label="Postmortem" className="px-4 py-3.5 text-xs">
                        {hasPostmortem ? (
                          <span className="font-medium text-emerald-600 dark:text-emerald-400">
                            Completed
                          </span>
                        ) : (
                          <span className="text-slate-500 dark:text-slate-400">Pending</span>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          <div className="flex items-center justify-between text-xs text-slate-600 dark:text-slate-400">
            <span>
              Page {pagination.page} of {pagination.totalPages} ({pagination.totalItems} total)
            </span>
            <div className="flex gap-2">
              <button
                type="button"
                disabled={pagination.page <= 1}
                onClick={() => setPage((p) => Math.max(1, p - 1))}
                className="rounded-lg border border-slate-300 px-3 py-1 font-medium hover:bg-slate-100 disabled:opacity-40 dark:border-slate-700 dark:hover:bg-slate-800"
              >
                Previous
              </button>
              <button
                type="button"
                disabled={pagination.page >= pagination.totalPages}
                onClick={() => setPage((p) => p + 1)}
                className="rounded-lg border border-slate-300 px-3 py-1 font-medium hover:bg-slate-100 disabled:opacity-40 dark:border-slate-700 dark:hover:bg-slate-800"
              >
                Next
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
