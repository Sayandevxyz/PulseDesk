import { useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Area,
  AreaChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { getDashboardStats } from '../services/dashboardApi';
import { createService } from '../services/serviceApi';
import { useAsyncData } from '../hooks/useAsyncData';
import { usePolling } from '../hooks/usePolling';
import { useToast } from '../context/ToastContext';
import { DashboardSkeleton } from '../components/Skeleton';
import { EmptyState } from '../components/EmptyState';
import { SeverityBadge, StatusBadge } from '../components/StatusBadge';
import { ServiceFormModal } from '../components/ServiceFormModal';
import { DemoFlakyControls } from '../components/DemoFlakyControls';
import { formatDuration, formatRelativeTime, formatUptime } from '../utils/formatters';

const WINDOWS = ['24h', '7d', '30d'];

export function DashboardPage() {
  const [windowRange, setWindowRange] = useState('24h');
  const [modalOpen, setModalOpen] = useState(false);
  const toast = useToast();

  const { data, loading, error, refetch } = useAsyncData(
    () => getDashboardStats(windowRange),
    [windowRange]
  );

  usePolling(() => refetch({ silent: true }), 10000, !modalOpen);

  const handleCreateService = async (payload) => {
    await createService(payload);
    toast.success(`Added service "${payload.name}"`);
    await refetch({ silent: true });
  };

  if (loading) {
    return <DashboardSkeleton />;
  }

  if (error) {
    return (
      <div className="rounded-xl border border-rose-500/30 bg-rose-500/10 p-6 text-sm text-rose-700 dark:text-rose-300">
        <p className="font-semibold">Unable to load dashboard metrics</p>
        <p className="mt-1">{error}</p>
        <button
          type="button"
          onClick={() => refetch()}
          className="mt-4 rounded-lg bg-rose-600 px-4 py-2 text-xs font-semibold text-white hover:bg-rose-700"
        >
          Retry
        </button>
      </div>
    );
  }

  const summary = data?.summary || {};
  const trend = data?.uptimeTrend || [];
  const openIncidents = data?.openIncidents || [];
  const breakdown = data?.serviceBreakdown || [];

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Operations Dashboard</h1>
          <p className="text-sm text-slate-600 dark:text-slate-400">
            Live service availability, latency telemetry, and incident metrics.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <div
            role="group"
            aria-label="Time window"
            className="inline-flex rounded-lg border border-slate-200 bg-white p-1 dark:border-slate-800 dark:bg-slate-900"
          >
            {WINDOWS.map((win) => (
              <button
                key={win}
                type="button"
                onClick={() => setWindowRange(win)}
                className={`rounded-md px-2.5 py-1 text-xs font-semibold transition-colors ${
                  windowRange === win
                    ? 'bg-blue-600 text-white'
                    : 'text-slate-600 hover:text-slate-900 dark:text-slate-300 dark:hover:text-white'
                }`}
              >
                {win}
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={() => setModalOpen(true)}
            className="rounded-lg bg-blue-600 px-3.5 py-2 text-sm font-semibold text-white hover:bg-blue-700"
          >
            + Add Service
          </button>
        </div>
      </div>

      <DemoFlakyControls />

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
          <p className="text-xs font-medium uppercase tracking-wider text-slate-500 dark:text-slate-400">
            Overall Uptime ({windowRange})
          </p>
          <p className="mt-2 text-3xl font-bold tracking-tight">
            {formatUptime(summary.overallUptimePct)}
          </p>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            Across {summary.totalChecks ?? 0} recorded checks
          </p>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
          <p className="text-xs font-medium uppercase tracking-wider text-slate-500 dark:text-slate-400">
            Avg Response Time
          </p>
          <p className="mt-2 text-3xl font-bold tracking-tight">
            {formatDuration(summary.avgResponseTimeMs)}
          </p>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            {summary.upServices ?? 0} of {summary.totalServices ?? 0} services operational
          </p>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
          <p className="text-xs font-medium uppercase tracking-wider text-slate-500 dark:text-slate-400">
            Open Incidents
          </p>
          <p
            className={`mt-2 text-3xl font-bold tracking-tight ${
              summary.openIncidentsCount > 0 ? 'text-rose-600 dark:text-rose-400' : ''
            }`}
          >
            {summary.openIncidentsCount ?? 0}
          </p>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            {summary.downServices ?? 0} down · {summary.degradedServices ?? 0} degraded
          </p>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
          <p className="text-xs font-medium uppercase tracking-wider text-slate-500 dark:text-slate-400">
            Mean Time To Recovery
          </p>
          <p className="mt-2 text-3xl font-bold tracking-tight">{formatDuration(summary.mttrMs)}</p>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            {summary.resolvedIncidentsCount ?? 0} resolved incidents
          </p>
        </div>
      </div>

      <div className="grid gap-6 lg:grid-cols-3">
        <section className="rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900 lg:col-span-2">
          <div className="mb-4 flex items-center justify-between">
            <div>
              <h2 className="text-base font-semibold">Uptime & Latency Trend</h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Bucketed availability (%) over the selected {windowRange} window
              </p>
            </div>
          </div>

          {trend.length === 0 ? (
            <div className="flex h-64 items-center justify-center text-sm text-slate-500 dark:text-slate-400">
              No check telemetry recorded in this window yet. Add a service or click Check Now.
            </div>
          ) : (
            <div className="h-64 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={trend} margin={{ top: 8, right: 12, left: -12, bottom: 0 }}>
                  <defs>
                    <linearGradient id="uptimeFill" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#2563eb" stopOpacity={0.35} />
                      <stop offset="95%" stopColor="#2563eb" stopOpacity={0.02} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" stroke="#94a3b8" strokeOpacity={0.2} />
                  <XAxis dataKey="label" tick={{ fontSize: 12 }} stroke="#94a3b8" />
                  <YAxis domain={[0, 100]} unit="%" tick={{ fontSize: 12 }} stroke="#94a3b8" />
                  <Tooltip
                    formatter={(value, name) =>
                      name === 'uptimePct' ? [`${value}%`, 'Uptime'] : [`${value}ms`, 'Avg Latency']
                    }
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
                    dataKey="uptimePct"
                    stroke="#2563eb"
                    strokeWidth={2}
                    fill="url(#uptimeFill)"
                  />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          )}
        </section>

        <section className="rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
          <div className="mb-4 flex items-center justify-between">
            <h2 className="text-base font-semibold">Active Open Incidents</h2>
            <Link
              to="/incidents"
              className="text-xs font-semibold text-blue-600 hover:underline dark:text-blue-400"
            >
              View all
            </Link>
          </div>

          {openIncidents.length === 0 ? (
            <div className="flex h-60 flex-col items-center justify-center rounded-lg border border-dashed border-emerald-500/30 bg-emerald-500/5 p-4 text-center">
              <span className="mb-2 h-2.5 w-2.5 rounded-full bg-emerald-500" />
              <p className="text-sm font-medium text-emerald-700 dark:text-emerald-300">
                All clear — zero open incidents
              </p>
              <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                Incidents open automatically after 3 consecutive failed checks.
              </p>
            </div>
          ) : (
            <ul className="space-y-3">
              {openIncidents.map((incident) => (
                <li
                  key={incident._id}
                  className="rounded-lg border border-rose-500/25 bg-rose-500/5 p-3"
                >
                  <div className="flex items-start justify-between gap-2">
                    <Link
                      to={`/incidents/${incident._id}`}
                      className="text-sm font-semibold hover:underline"
                    >
                      {incident.title}
                    </Link>
                    <SeverityBadge severity={incident.severity} />
                  </div>
                  <p className="mt-1 text-xs text-slate-600 dark:text-slate-400">
                    Started {formatRelativeTime(incident.startedAt)}
                  </p>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>

      <section className="rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
        <div className="mb-4 flex items-center justify-between">
          <h2 id="dash-services-heading" className="text-base font-semibold">
            Service Health Summary
          </h2>
          <Link
            to="/services"
            className="text-xs font-semibold text-blue-600 hover:underline dark:text-blue-400"
          >
            Manage services
          </Link>
        </div>

        {breakdown.length === 0 ? (
          <EmptyState
            title="No monitored services yet"
            description="Add your first HTTP/HTTPS endpoint to start tracking uptime, latency, and automatic incidents."
            action={
              <button
                type="button"
                onClick={() => setModalOpen(true)}
                className="rounded-lg bg-blue-600 px-4 py-2 text-sm font-semibold text-white hover:bg-blue-700"
              >
                Add your first service
              </button>
            }
          />
        ) : (
          <div
            tabIndex={0}
            role="region"
            aria-labelledby="dash-services-heading"
            className="table-wrapper responsive-table"
          >
            <table className="text-left text-sm">
              <thead>
                <tr className="border-b border-slate-200 bg-white text-xs uppercase text-slate-500 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-400">
                  <th className="py-2.5 pr-4 font-semibold">Service</th>
                  <th className="py-2.5 pr-4 font-semibold">Status</th>
                  <th className="py-2.5 pr-4 font-semibold">Uptime</th>
                  <th className="py-2.5 pr-4 font-semibold">Avg Latency</th>
                  <th className="py-2.5 font-semibold">Checks</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
                {breakdown.map((item) => (
                  <tr key={item.serviceId}>
                    <td data-label="Service" className="py-3 pr-4">
                      <Link
                        to={`/services/${item.serviceId}`}
                        className="font-semibold text-blue-600 hover:underline dark:text-blue-400"
                      >
                        {item.name}
                      </Link>
                      <div className="max-w-xs truncate text-xs text-slate-500 dark:text-slate-400">
                        {item.url}
                      </div>
                    </td>
                    <td data-label="Status" className="py-3 pr-4">
                      <StatusBadge status={item.currentStatus} />
                    </td>
                    <td data-label="Uptime" className="py-3 pr-4 font-medium">
                      {formatUptime(item.uptimePct)}
                    </td>
                    <td data-label="Avg Latency" className="py-3 pr-4">
                      {formatDuration(item.avgResponseTimeMs)}
                    </td>
                    <td data-label="Checks" className="py-3 text-slate-600 dark:text-slate-400">
                      {item.totalChecks}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <ServiceFormModal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        onSubmit={handleCreateService}
      />
    </div>
  );
}
