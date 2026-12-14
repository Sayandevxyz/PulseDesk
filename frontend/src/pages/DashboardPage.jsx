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
      <div className="pd-card border-rose-500/40 p-6 text-sm text-rose-700 dark:text-rose-300">
        <p className="pd-mono-label text-rose-600 dark:text-rose-400">Telemetry Unavailable</p>
        <p className="mt-2">{error}</p>
        <button type="button" onClick={() => refetch()} className="pd-btn-primary mt-4">
          <span>Retry</span>
          <span aria-hidden="true">→</span>
        </button>
      </div>
    );
  }

  const summary = data?.summary || {};
  const trend = data?.uptimeTrend || [];
  const openIncidents = data?.openIncidents || [];
  const breakdown = data?.serviceBreakdown || [];

  return (
    <div className="space-y-8">
      {/* Editorial Hero Header with Soft Ambient Glow */}
      <section className="pd-hero-glow pd-card px-6 py-8 sm:px-8 sm:py-10">
        <div className="flex flex-wrap items-end justify-between gap-6">
          <div className="max-w-2xl">
            <p className="pd-eyebrow">Real-Time Reliability Telemetry</p>
            <h1 className="font-serif-display mt-3 text-4xl sm:text-[2.75rem]">
              Service uptime &amp;{' '}
              <span className="text-[var(--pd-brand)]">incident velocity.</span>
            </h1>
            <p className="mt-3 text-sm text-[var(--pd-text-muted)] [text-wrap:pretty] sm:text-base">
              Continuous endpoint health checks, noise-resistant 3-strike alerting, and recovery
              analytics across your monitored stack.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <div
              role="group"
              aria-label="Time window"
              className="inline-flex rounded-[2px] border border-[var(--pd-border-strong)] bg-[var(--pd-surface)] p-0.5"
            >
              {WINDOWS.map((win) => (
                <button
                  key={win}
                  type="button"
                  onClick={() => setWindowRange(win)}
                  className={`font-mono-ui rounded-[1px] px-3 py-1.5 text-[11px] font-medium uppercase tracking-[0.14em] transition-colors ${
                    windowRange === win
                      ? 'bg-[var(--pd-brand)] text-white'
                      : 'text-[var(--pd-text-muted)] hover:text-[var(--pd-text)]'
                  }`}
                >
                  {win}
                </button>
              ))}
            </div>

            <button type="button" onClick={() => setModalOpen(true)} className="pd-btn-primary">
              <span>Add Service</span>
              <span aria-hidden="true">→</span>
            </button>
          </div>
        </div>
      </section>

      <DemoFlakyControls />

      {/* KPI Cards with Accent Gradient Icon Tiles */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="pd-card p-6">
          <div className="flex items-center justify-between">
            <span className="pd-mono-label text-[var(--pd-text-muted)]">
              Uptime ({windowRange})
            </span>
            <span
              className="pd-tile-blue-cyan flex h-8 w-8 items-center justify-center rounded-[2px] text-white"
              aria-hidden="true"
            >
              <svg
                className="h-4 w-4"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
              >
                <path strokeLinecap="round" strokeLinejoin="round" d="M3 12h4l3-7 4 14 3-7h4" />
              </svg>
            </span>
          </div>
          <p className="font-serif-display mt-4 text-4xl tabular-nums">
            {formatUptime(summary.overallUptimePct)}
          </p>
          <p className="mt-2 text-xs text-[var(--pd-text-muted)]">
            Across {summary.totalChecks ?? 0} recorded probes
          </p>
        </div>

        <div className="pd-card p-6">
          <div className="flex items-center justify-between">
            <span className="pd-mono-label text-[var(--pd-text-muted)]">Avg Latency</span>
            <span
              className="pd-tile-emerald flex h-8 w-8 items-center justify-center rounded-[2px] text-white"
              aria-hidden="true"
            >
              <svg
                className="h-4 w-4"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
              >
                <circle cx="12" cy="12" r="9" />
                <path strokeLinecap="round" d="M12 7v5l3 2" />
              </svg>
            </span>
          </div>
          <p className="font-serif-display mt-4 text-4xl tabular-nums">
            {formatDuration(summary.avgResponseTimeMs)}
          </p>
          <p className="mt-2 text-xs text-[var(--pd-text-muted)]">
            {summary.upServices ?? 0} of {summary.totalServices ?? 0} services operational
          </p>
        </div>

        <div className="pd-card p-6">
          <div className="flex items-center justify-between">
            <span className="pd-mono-label text-[var(--pd-text-muted)]">Open Incidents</span>
            <span
              className="pd-tile-orange flex h-8 w-8 items-center justify-center rounded-[2px] text-white"
              aria-hidden="true"
            >
              <svg
                className="h-4 w-4"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  d="M12 9v4m0 4h.01M10.29 3.86 1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0Z"
                />
              </svg>
            </span>
          </div>
          <p
            className={`font-serif-display mt-4 text-4xl tabular-nums ${
              summary.openIncidentsCount > 0 ? 'text-rose-600 dark:text-rose-400' : ''
            }`}
          >
            {summary.openIncidentsCount ?? 0}
          </p>
          <p className="mt-2 text-xs text-[var(--pd-text-muted)]">
            {summary.downServices ?? 0} down · {summary.degradedServices ?? 0} degraded
          </p>
        </div>

        <div className="pd-card p-6">
          <div className="flex items-center justify-between">
            <span className="pd-mono-label text-[var(--pd-text-muted)]">Mean Recovery</span>
            <span
              className="pd-tile-purple-pink flex h-8 w-8 items-center justify-center rounded-[2px] text-white"
              aria-hidden="true"
            >
              <svg
                className="h-4 w-4"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  d="M4 12a8 8 0 0 1 14.93-4M20 12a8 8 0 0 1-14.93 4"
                />
                <path strokeLinecap="round" strokeLinejoin="round" d="M20 4v4h-4M4 20v-4h4" />
              </svg>
            </span>
          </div>
          <p className="font-serif-display mt-4 text-4xl tabular-nums">
            {formatDuration(summary.mttrMs)}
          </p>
          <p className="mt-2 text-xs text-[var(--pd-text-muted)]">
            MTTR across {summary.resolvedIncidentsCount ?? 0} resolved incidents
          </p>
        </div>
      </div>

      {/* Chart + Open Incidents */}
      <div className="grid gap-6 lg:grid-cols-3">
        <section className="pd-card p-6 lg:col-span-2">
          <div className="mb-5 flex flex-wrap items-center justify-between gap-2">
            <div>
              <p className="pd-eyebrow">Availability Curve</p>
              <h2 className="font-serif-display mt-1 text-2xl">Uptime &amp; Latency Trend</h2>
            </div>
            <span className="pd-mono-label text-[var(--pd-text-muted)]">Window: {windowRange}</span>
          </div>

          {trend.length === 0 ? (
            <div className="flex h-64 items-center justify-center border border-dashed border-[var(--pd-border)] text-sm text-[var(--pd-text-muted)]">
              No check telemetry recorded in this window yet. Add a service or click Check Now.
            </div>
          ) : (
            <div className="h-64 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={trend} margin={{ top: 8, right: 12, left: -12, bottom: 0 }}>
                  <defs>
                    <linearGradient id="uptimeFill" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#2F6BFF" stopOpacity={0.28} />
                      <stop offset="95%" stopColor="#2F6BFF" stopOpacity={0.02} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" stroke="#94a3b8" strokeOpacity={0.2} />
                  <XAxis
                    dataKey="label"
                    tick={{ fontSize: 11, fontFamily: 'IBM Plex Mono' }}
                    stroke="#64748b"
                  />
                  <YAxis
                    domain={[0, 100]}
                    unit="%"
                    tick={{ fontSize: 11, fontFamily: 'IBM Plex Mono' }}
                    stroke="#64748b"
                  />
                  <Tooltip
                    formatter={(value, name) =>
                      name === 'uptimePct' ? [`${value}%`, 'Uptime'] : [`${value}ms`, 'Avg Latency']
                    }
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
                    dataKey="uptimePct"
                    stroke="#2F6BFF"
                    strokeWidth={2}
                    fill="url(#uptimeFill)"
                  />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          )}
        </section>

        <section className="pd-card p-6">
          <div className="mb-5 flex items-center justify-between">
            <div>
              <p className="pd-eyebrow">Active Queue</p>
              <h2 className="font-serif-display mt-1 text-2xl">Open Incidents</h2>
            </div>
            <Link
              to="/incidents"
              className="pd-mono-label text-[11px] text-[var(--pd-brand)] hover:underline"
            >
              View all →
            </Link>
          </div>

          {openIncidents.length === 0 ? (
            <div className="flex h-60 flex-col items-center justify-center rounded-[2px] border border-dashed border-emerald-600/30 bg-emerald-500/5 p-5 text-center">
              <span className="mb-3 h-2.5 w-2.5 rounded-full bg-[var(--pd-live)]" />
              <p className="font-serif-display text-xl text-emerald-800 dark:text-emerald-300">
                All systems operational
              </p>
              <p className="mt-1.5 text-xs text-[var(--pd-text-muted)] [text-wrap:pretty]">
                Incidents open automatically after 3 consecutive failed health checks.
              </p>
            </div>
          ) : (
            <ul className="space-y-3">
              {openIncidents.map((incident) => (
                <li
                  key={incident._id}
                  className="rounded-[2px] border border-rose-500/30 bg-rose-500/5 p-3.5"
                >
                  <div className="flex items-start justify-between gap-2">
                    <Link
                      to={`/incidents/${incident._id}`}
                      className="text-sm font-semibold text-[var(--pd-text)] hover:text-[var(--pd-brand)] hover:underline"
                    >
                      {incident.title}
                    </Link>
                    <SeverityBadge severity={incident.severity} />
                  </div>
                  <p className="font-mono-ui mt-1.5 text-[11px] text-[var(--pd-text-muted)]">
                    Started {formatRelativeTime(incident.startedAt)}
                  </p>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>

      {/* Service Health Summary Table */}
      <section className="pd-card p-6">
        <div className="mb-5 flex items-center justify-between">
          <div>
            <p className="pd-eyebrow">Endpoint Matrix</p>
            <h2 id="dash-services-heading" className="font-serif-display mt-1 text-2xl">
              Service Health Summary
            </h2>
          </div>
          <Link
            to="/services"
            className="pd-mono-label text-[11px] text-[var(--pd-brand)] hover:underline"
          >
            Manage services →
          </Link>
        </div>

        {breakdown.length === 0 ? (
          <EmptyState
            title="No monitored services yet"
            description="Add your first HTTP/HTTPS endpoint to start tracking uptime, latency, and automatic incidents."
            action={
              <button type="button" onClick={() => setModalOpen(true)} className="pd-btn-primary">
                <span>Add First Service</span>
                <span aria-hidden="true">→</span>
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
                <tr className="border-b border-[var(--pd-border)] bg-[var(--pd-surface)] text-[var(--pd-text-muted)]">
                  <th className="pd-mono-label py-3 pr-4">Service</th>
                  <th className="pd-mono-label py-3 pr-4">Status</th>
                  <th className="pd-mono-label py-3 pr-4">Uptime</th>
                  <th className="pd-mono-label py-3 pr-4">Avg Latency</th>
                  <th className="pd-mono-label py-3">Checks</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--pd-border)]">
                {breakdown.map((item) => (
                  <tr key={item.serviceId} className="hover:bg-[var(--pd-surface-muted)]/60">
                    <td data-label="Service" className="py-3.5 pr-4">
                      <Link
                        to={`/services/${item.serviceId}`}
                        className="font-semibold text-[var(--pd-text)] hover:text-[var(--pd-brand)] hover:underline"
                      >
                        {item.name}
                      </Link>
                      <div className="font-mono-ui max-w-xs truncate text-xs text-[var(--pd-text-muted)]">
                        {item.url}
                      </div>
                    </td>
                    <td data-label="Status" className="py-3.5 pr-4">
                      <StatusBadge status={item.currentStatus} />
                    </td>
                    <td data-label="Uptime" className="py-3.5 pr-4 font-medium tabular-nums">
                      {formatUptime(item.uptimePct)}
                    </td>
                    <td data-label="Avg Latency" className="py-3.5 pr-4 tabular-nums">
                      {formatDuration(item.avgResponseTimeMs)}
                    </td>
                    <td
                      data-label="Checks"
                      className="font-mono-ui py-3.5 text-xs text-[var(--pd-text-muted)] tabular-nums"
                    >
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
