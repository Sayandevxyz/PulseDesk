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
        <Link
          to="/services"
          className="text-sm font-medium text-blue-600 hover:underline dark:text-blue-400"
        >
          ← Back to services
        </Link>
        <div className="rounded-xl border border-rose-500/30 bg-rose-500/10 p-5 text-sm text-rose-700 dark:text-rose-300">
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
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <Link
            to="/services"
            className="text-xs font-semibold text-blue-600 hover:underline dark:text-blue-400"
          >
            ← Back to services
          </Link>
          <div className="mt-2 flex flex-wrap items-center gap-3">
            <h1 className="text-2xl font-bold tracking-tight">{service.name}</h1>
            <StatusBadge status={service.currentStatus} />
            {!service.isActive ? (
              <span className="rounded-full bg-slate-200 px-2.5 py-0.5 text-xs font-semibold text-slate-700 dark:bg-slate-800 dark:text-slate-300">
                Paused
              </span>
            ) : null}
          </div>
          <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
            {service.url} · Every {service.intervalSeconds}s · Expects HTTP {service.expectedStatus}{' '}
            · Timeout {service.timeoutMs}ms
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            disabled={checking}
            onClick={handleCheckNow}
            className="rounded-lg bg-blue-600 px-3.5 py-2 text-sm font-semibold text-white hover:bg-blue-700 disabled:opacity-50"
          >
            {checking ? 'Checking...' : 'Check Now'}
          </button>
          <button
            type="button"
            onClick={handleToggleActive}
            className="rounded-lg border border-slate-300 px-3 py-2 text-sm font-medium hover:bg-slate-100 dark:border-slate-700 dark:hover:bg-slate-800"
          >
            {service.isActive ? 'Pause' : 'Resume'}
          </button>
          <button
            type="button"
            onClick={() => setEditOpen(true)}
            className="rounded-lg border border-slate-300 px-3 py-2 text-sm font-medium hover:bg-slate-100 dark:border-slate-700 dark:hover:bg-slate-800"
          >
            Edit
          </button>
          <button
            type="button"
            onClick={() => setDeleteOpen(true)}
            className="rounded-lg border border-rose-300 px-3 py-2 text-sm font-medium text-rose-600 hover:bg-rose-50 dark:border-rose-900/50 dark:text-rose-400 dark:hover:bg-rose-950/50"
          >
            Delete
          </button>
        </div>
      </div>

      <div className="grid gap-4 sm:grid-cols-3">
        <div className="rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
          <p className="text-xs font-medium uppercase text-slate-500 dark:text-slate-400">
            Historical Uptime
          </p>
          <p className="mt-2 text-2xl font-bold">{formatUptime(stats?.uptimePct)}</p>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            {stats?.upChecks ?? 0} passed out of {stats?.totalChecks ?? 0}
          </p>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
          <p className="text-xs font-medium uppercase text-slate-500 dark:text-slate-400">
            Average Latency
          </p>
          <p className="mt-2 text-2xl font-bold">{formatDuration(stats?.avgResponseTimeMs)}</p>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            Last check: {formatDuration(service.lastResponseTimeMs)}
          </p>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
          <p className="text-xs font-medium uppercase text-slate-500 dark:text-slate-400">
            Failure Streak
          </p>
          <p className="mt-2 text-2xl font-bold">{service.consecutiveFailures} / 3</p>
          <p className="mt-1 truncate text-xs text-slate-500 dark:text-slate-400">
            {service.lastError || 'No active errors'}
          </p>
        </div>
      </div>

      <section className="rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
        <h2 className="text-base font-semibold">Response Time (Recent 30 Checks)</h2>
        {chartData.length === 0 ? (
          <div className="flex h-56 items-center justify-center text-sm text-slate-500 dark:text-slate-400">
            No checks recorded yet. Click "Check Now" to record the first probe.
          </div>
        ) : (
          <div className="mt-4 h-60 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={chartData} margin={{ top: 8, right: 12, left: -12, bottom: 0 }}>
                <defs>
                  <linearGradient id="latencyFill" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#10b981" stopOpacity={0.35} />
                    <stop offset="95%" stopColor="#10b981" stopOpacity={0.02} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="#94a3b8" strokeOpacity={0.2} />
                <XAxis dataKey="time" tick={{ fontSize: 11 }} stroke="#94a3b8" />
                <YAxis unit="ms" tick={{ fontSize: 11 }} stroke="#94a3b8" />
                <Tooltip
                  formatter={(value) => [`${value} ms`, 'Response Time']}
                  contentStyle={{
                    borderRadius: '0.75rem',
                    borderColor: '#334155',
                    backgroundColor: '#0f172a',
                    color: '#f8fafc',
                    fontSize: '12px',
                  }}
                />
                <Area
                  type="monotone"
                  dataKey="responseTimeMs"
                  stroke="#10b981"
                  strokeWidth={2}
                  fill="url(#latencyFill)"
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        )}
      </section>

      <section className="rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
          <h2 id="checks-history-heading" className="text-base font-semibold">
            Check History
          </h2>
          <select
            aria-label="Filter check history by status"
            value={statusFilter}
            onChange={(e) => {
              setStatusFilter(e.target.value);
              setPage(1);
            }}
            className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium dark:border-slate-700 dark:bg-slate-950"
          >
            <option value="">All checks</option>
            <option value="up">Up only</option>
            <option value="down">Failed only</option>
          </select>
        </div>

        {!items || items.length === 0 ? (
          <p className="py-8 text-center text-sm text-slate-500 dark:text-slate-400">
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
                  <tr className="border-b border-slate-200 bg-white text-xs uppercase text-slate-500 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-400">
                    <th className="py-2.5 pr-4 font-semibold">Timestamp</th>
                    <th className="py-2.5 pr-4 font-semibold">Status</th>
                    <th className="py-2.5 pr-4 font-semibold">HTTP Code</th>
                    <th className="py-2.5 pr-4 font-semibold">Latency</th>
                    <th className="py-2.5 font-semibold">Notes / Error</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
                  {items.map((check) => (
                    <tr key={check._id}>
                      <td
                        data-label="Timestamp"
                        className="py-2.5 pr-4 text-xs text-slate-600 dark:text-slate-300"
                      >
                        {formatDateTime(check.checkedAt)}
                      </td>
                      <td data-label="Status" className="py-2.5 pr-4">
                        <StatusBadge status={check.status} />
                      </td>
                      <td data-label="HTTP Code" className="py-2.5 pr-4 font-mono text-xs">
                        {check.statusCode ?? '—'}
                      </td>
                      <td data-label="Latency" className="py-2.5 pr-4">
                        {formatDuration(check.responseTimeMs)}
                      </td>
                      <td
                        data-label="Error"
                        className="py-2.5 text-xs text-slate-600 dark:text-slate-400"
                      >
                        {check.error || 'Healthy response'}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div className="mt-4 flex items-center justify-between text-xs text-slate-600 dark:text-slate-400">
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
