import { useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import {
  Area,
  AreaChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  checkServiceNow,
  deleteService,
  getService,
  getServiceChecks,
  updateService,
} from '../services/serviceApi';
import { useAsyncData } from '../hooks/useAsyncData';
import { usePolling } from '../hooks/usePolling';
import { useToast } from '../context/ToastContext';
import { DashboardSkeleton } from '../components/Skeleton';
import { StatusBadge } from '../components/StatusBadge';
import { ServiceFormModal } from '../components/ServiceFormModal';
import { ConfirmDialog } from '../components/ConfirmDialog';
import { formatDateTime, formatDuration, formatUptime } from '../utils/formatters';

export function ServiceDetailPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const toast = useToast();

  const [page, setPage] = useState(1);
  const [statusFilter, setStatusFilter] = useState('');
  const [editOpen, setEditOpen] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [checking, setChecking] = useState(false);
  const [deleting, setDeleting] = useState(false);

  const { data, loading, error, refetch } = useAsyncData(async () => {
    const [service, checksPayload] = await Promise.all([
      getService(id),
      getServiceChecks(id, {
        page,
        limit: 15,
        ...(statusFilter ? { status: statusFilter } : {}),
      }),
    ]);
    return { service, ...checksPayload };
  }, [id, page, statusFilter]);

  usePolling(() => refetch({ silent: true }), 10000, !editOpen && !deleteOpen);

  const handleCheckNow = async () => {
    setChecking(true);
    try {
      const result = await checkServiceNow(id);
      if (result.incidentAction === 'auto_opened') {
        toast.error('3 consecutive failures detected — incident auto-opened!');
      } else if (result.incidentAction === 'auto_resolved') {
        toast.success('Service recovered — open incident auto-resolved!');
      } else if (result.check.status === 'up') {
        toast.success(`Check passed (${result.check.responseTimeMs}ms)`);
      } else {
        toast.error(`Check failed (${result.service.consecutiveFailures}/3)`);
      }
      await refetch({ silent: true });
    } catch (err) {
      toast.error(err.message);
    } finally {
      setChecking(false);
    }
  };

  const handleToggleActive = async () => {
    if (!data?.service) return;
    try {
      await updateService(id, { isActive: !data.service.isActive });
      toast.info(data.service.isActive ? 'Monitoring paused' : 'Monitoring resumed');
      await refetch({ silent: true });
    } catch (err) {
      toast.error(err.message);
    }
  };

  const handleUpdate = async (payload) => {
    await updateService(id, payload);
    toast.success('Service configuration updated');
    await refetch({ silent: true });
  };

  const handleDelete = async () => {
    setDeleting(true);
    try {
      await deleteService(id);
      toast.success('Service deleted');
      navigate('/services', { replace: true });
    } catch (err) {
      toast.error(err.message);
      setDeleting(false);
    }
  };

  if (loading) {
    return <DashboardSkeleton />;
  }

  if (error || !data?.service) {
    return (
      <div className="space-y-4">
        <Link to="/services" className="pd-mono-label text-[var(--pd-brand)] hover:underline">
          ← Back to services
        </Link>
        <div className="pd-card border-rose-500/40 p-5 text-sm text-rose-700 dark:text-rose-300">
          {error || 'Service not found.'}
        </div>
      </div>
    );
  }

  const { service, items, pagination, stats, recentSeries } = data;
  const chartData = (recentSeries || []).map((item) => ({
    time: new Date(item.checkedAt).toLocaleTimeString([], {
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
    }),
    responseTimeMs: item.responseTimeMs,
    status: item.status,
  }));

  return (
    <div className="space-y-7">
      <section className="pd-hero-glow pd-card px-6 py-8 sm:px-8">
        <Link
          to="/services"
          className="pd-mono-label inline-flex items-center gap-1.5 text-[var(--pd-brand)] hover:underline"
        >
          <span aria-hidden="true">←</span>
          <span>Back to services</span>
        </Link>

        <div className="mt-4 flex flex-wrap items-end justify-between gap-6">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-3">
              <h1 className="font-serif-display text-3xl sm:text-[2.5rem]">{service.name}</h1>
              <StatusBadge status={service.currentStatus} />
              {!service.isActive ? (
                <span className="font-mono-ui rounded-[2px] border border-[var(--pd-border-strong)] bg-[var(--pd-surface-muted)] px-2 py-0.5 text-[11px] uppercase tracking-[0.12em] text-[var(--pd-text-muted)]">
                  Paused
                </span>
              ) : null}
            </div>
            <p className="font-mono-ui mt-2.5 break-all text-xs text-[var(--pd-text-muted)]">
              {service.url} · EVERY {service.intervalSeconds}S · EXPECTS HTTP{' '}
              {service.expectedStatus} · TIMEOUT {service.timeoutMs}MS
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              disabled={checking}
              onClick={handleCheckNow}
              className="pd-btn-primary"
            >
              <span>{checking ? 'Probing...' : 'Check Now'}</span>
              <span aria-hidden="true">→</span>
            </button>
            <button type="button" onClick={handleToggleActive} className="pd-btn-secondary">
              {service.isActive ? 'Pause' : 'Resume'}
            </button>
            <button type="button" onClick={() => setEditOpen(true)} className="pd-btn-secondary">
              Edit
            </button>
            <button type="button" onClick={() => setDeleteOpen(true)} className="pd-btn-danger">
              Delete
            </button>
          </div>
        </div>
      </section>

      <div className="grid gap-4 sm:grid-cols-3">
        <div className="pd-card p-6">
          <div className="flex items-center justify-between">
            <span className="pd-mono-label text-[var(--pd-text-muted)]">Historical Uptime</span>
            <span className="pd-tile-blue-cyan h-6 w-6 rounded-[2px]" aria-hidden="true" />
          </div>
          <p className="font-serif-display mt-3 text-4xl tabular-nums">
            {formatUptime(stats?.uptimePct)}
          </p>
          <p className="mt-2 text-xs text-[var(--pd-text-muted)]">
            {stats?.upChecks ?? 0} passed out of {stats?.totalChecks ?? 0}
          </p>
        </div>

        <div className="pd-card p-6">
          <div className="flex items-center justify-between">
            <span className="pd-mono-label text-[var(--pd-text-muted)]">Average Latency</span>
            <span className="pd-tile-emerald h-6 w-6 rounded-[2px]" aria-hidden="true" />
          </div>
          <p className="font-serif-display mt-3 text-4xl tabular-nums">
            {formatDuration(stats?.avgResponseTimeMs)}
          </p>
          <p className="mt-2 text-xs text-[var(--pd-text-muted)]">
            Last check: {formatDuration(service.lastResponseTimeMs)}
          </p>
        </div>

        <div className="pd-card p-6">
          <div className="flex items-center justify-between">
            <span className="pd-mono-label text-[var(--pd-text-muted)]">Failure Streak</span>
            <span className="pd-tile-orange h-6 w-6 rounded-[2px]" aria-hidden="true" />
          </div>
          <p className="font-serif-display mt-3 text-4xl tabular-nums">
            {service.consecutiveFailures} / 3
          </p>
          <p className="mt-2 truncate text-xs text-[var(--pd-text-muted)]">
            {service.lastError || 'No active errors'}
          </p>
        </div>
      </div>

      <section className="pd-card p-6">
        <div className="mb-4">
          <p className="pd-eyebrow">Latency Telemetry</p>
          <h2 className="font-serif-display mt-1 text-2xl">Response Time (Recent 30 Checks)</h2>
        </div>

        {chartData.length === 0 ? (
          <div className="flex h-56 items-center justify-center border border-dashed border-[var(--pd-border)] text-sm text-[var(--pd-text-muted)]">
            No checks recorded yet. Click &ldquo;Check Now&rdquo; to record the first probe.
          </div>
        ) : (
          <div className="mt-4 h-60 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={chartData} margin={{ top: 8, right: 12, left: -12, bottom: 0 }}>
                <defs>
                  <linearGradient id="latencyFill" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#2F6BFF" stopOpacity={0.28} />
                    <stop offset="95%" stopColor="#2F6BFF" stopOpacity={0.02} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="#94a3b8" strokeOpacity={0.2} />
                <XAxis
                  dataKey="time"
                  tick={{ fontSize: 11, fontFamily: 'IBM Plex Mono' }}
                  stroke="#64748b"
                />
                <YAxis
                  unit="ms"
                  tick={{ fontSize: 11, fontFamily: 'IBM Plex Mono' }}
                  stroke="#64748b"
                />
                <Tooltip
                  formatter={(value) => [`${value} ms`, 'Response Time']}
                  contentStyle={{
                    borderRadius: '2px',
                    borderColor: '#1f2a44',
                    backgroundColor: '#0b1020',
                    color: '#f3f6ff',
                    fontSize: '12px',
                    fontFamily: 'IBM Plex Mono',
                  }}
                />
                <Area
                  type="monotone"
                  dataKey="responseTimeMs"
                  stroke="#2F6BFF"
                  strokeWidth={2}
                  fill="url(#latencyFill)"
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        )}
      </section>

      <section className="pd-card p-6">
        <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
          <div>
            <p className="pd-eyebrow">Audit Log</p>
            <h2 id="checks-history-heading" className="font-serif-display mt-1 text-2xl">
              Check History
            </h2>
          </div>
          <select
            aria-label="Filter check history by status"
            value={statusFilter}
            onChange={(e) => {
              setStatusFilter(e.target.value);
              setPage(1);
            }}
            className="pd-input font-mono-ui w-auto text-xs uppercase tracking-[0.1em]"
          >
            <option value="">All checks</option>
            <option value="up">Up only</option>
            <option value="down">Failed only</option>
          </select>
        </div>

        {!items || items.length === 0 ? (
          <p className="py-10 text-center text-sm text-[var(--pd-text-muted)]">
            No check entries match this filter.
          </p>
        ) : (
          <>
            <div
              tabIndex={0}
              role="region"
              aria-labelledby="checks-history-heading"
              className="table-wrapper responsive-table"
            >
              <table className="text-left text-sm">
                <thead>
                  <tr className="border-b border-[var(--pd-border)] bg-[var(--pd-surface)] text-[var(--pd-text-muted)]">
                    <th className="pd-mono-label py-3 pr-4">Timestamp</th>
                    <th className="pd-mono-label py-3 pr-4">Status</th>
                    <th className="pd-mono-label py-3 pr-4">HTTP</th>
                    <th className="pd-mono-label py-3 pr-4">Latency</th>
                    <th className="pd-mono-label py-3">Notes / Error</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--pd-border)]">
                  {items.map((check) => (
                    <tr key={check._id} className="hover:bg-[var(--pd-surface-muted)]/50">
                      <td
                        data-label="Timestamp"
                        className="font-mono-ui py-3 pr-4 text-xs text-[var(--pd-text-muted)]"
                      >
                        {formatDateTime(check.checkedAt)}
                      </td>
                      <td data-label="Status" className="py-3 pr-4">
                        <StatusBadge status={check.status} />
                      </td>
                      <td data-label="HTTP" className="font-mono-ui py-3 pr-4 text-xs">
                        {check.statusCode ?? '—'}
                      </td>
                      <td data-label="Latency" className="py-3 pr-4 tabular-nums">
                        {formatDuration(check.responseTimeMs)}
                      </td>
                      <td data-label="Error" className="py-3 text-xs text-[var(--pd-text-muted)]">
                        {check.error || 'Healthy response'}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div className="mt-5 flex items-center justify-between border-t border-[var(--pd-border)] pt-4 text-xs text-[var(--pd-text-muted)]">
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
          </>
        )}
      </section>

      <ServiceFormModal
        open={editOpen}
        onClose={() => setEditOpen(false)}
        onSubmit={handleUpdate}
        initialService={service}
      />

      <ConfirmDialog
        open={deleteOpen}
        title="Delete Monitored Service"
        message={`Delete "${service.name}" and all associated checks and incidents?`}
        confirmLabel="Delete Service"
        onCancel={() => setDeleteOpen(false)}
        onConfirm={handleDelete}
        loading={deleting}
      />
    </div>
  );
}
