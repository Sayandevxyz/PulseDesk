import { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import {
  checkServiceNow,
  createService,
  deleteService,
  listServices,
  updateService,
} from '../services/serviceApi';
import { useAsyncData } from '../hooks/useAsyncData';
import { usePolling } from '../hooks/usePolling';
import { useToast } from '../context/ToastContext';
import { TableSkeleton } from '../components/Skeleton';
import { EmptyState } from '../components/EmptyState';
import { StatusBadge } from '../components/StatusBadge';
import { ServiceFormModal } from '../components/ServiceFormModal';
import { ConfirmDialog } from '../components/ConfirmDialog';
import { DemoFlakyControls } from '../components/DemoFlakyControls';
import { formatDuration, formatRelativeTime } from '../utils/formatters';

export function ServicesPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [formOpen, setFormOpen] = useState(false);
  const [editingService, setEditingService] = useState(null);
  const [deletingService, setDeletingService] = useState(null);
  const [deletingLoading, setDeletingLoading] = useState(false);
  const [checkingId, setCheckingId] = useState(null);
  const toast = useToast();

  useEffect(() => {
    if (searchParams.get('add') === '1') {
      setEditingService(null);
      setFormOpen(true);
    }
  }, [searchParams]);

  const closeFormModal = () => {
    setFormOpen(false);
    setEditingService(null);
    if (searchParams.has('add')) {
      const next = new URLSearchParams(searchParams);
      next.delete('add');
      setSearchParams(next, { replace: true });
    }
  };

  const {
    data: services,
    loading,
    error,
    refetch,
  } = useAsyncData(
    () =>
      listServices({
        ...(search.trim() ? { search: search.trim() } : {}),
        ...(statusFilter ? { status: statusFilter } : {}),
      }),
    [search, statusFilter]
  );

  usePolling(() => refetch({ silent: true }), 10000, !formOpen && !deletingService);

  const handleSaveService = async (payload) => {
    if (editingService) {
      await updateService(editingService._id, payload);
      toast.success(`Updated "${payload.name}"`);
    } else {
      await createService(payload);
      toast.success(`Added "${payload.name}"`);
    }
    closeFormModal();
    await refetch({ silent: true });
  };

  const handleDeleteConfirm = async () => {
    if (!deletingService) return;
    setDeletingLoading(true);
    try {
      await deleteService(deletingService._id);
      toast.success(`Deleted "${deletingService.name}"`);
      setDeletingService(null);
      await refetch({ silent: true });
    } catch (err) {
      toast.error(err.message);
    } finally {
      setDeletingLoading(false);
    }
  };

  const handleCheckNow = async (svc) => {
    setCheckingId(svc._id);
    try {
      const result = await checkServiceNow(svc._id);
      if (result.incidentAction === 'auto_opened') {
        toast.error(`Incident auto-opened for "${svc.name}" after 3 consecutive failures!`);
      } else if (result.incidentAction === 'auto_resolved') {
        toast.success(`"${svc.name}" recovered — open incident auto-resolved.`);
      } else if (result.check.status === 'up') {
        toast.success(
          `${svc.name}: HTTP ${result.check.statusCode} (${result.check.responseTimeMs}ms)`
        );
      } else {
        toast.error(
          `${svc.name} failed (${result.service.consecutiveFailures}/3): ${
            result.check.error || `HTTP ${result.check.statusCode}`
          }`
        );
      }
      await refetch({ silent: true });
    } catch (err) {
      toast.error(err.message);
    } finally {
      setCheckingId(null);
    }
  };

  return (
    <div className="space-y-7">
      <section className="pd-hero-glow pd-card px-6 py-8 sm:px-8">
        <div className="flex flex-wrap items-end justify-between gap-6">
          <div>
            <p className="pd-eyebrow">Service Inventory</p>
            <h1 id="services-heading" className="font-serif-display mt-3 text-4xl sm:text-[2.5rem]">
              Monitored <span className="text-[var(--pd-brand)]">HTTP endpoints.</span>
            </h1>
            <p className="mt-2.5 max-w-2xl text-sm text-[var(--pd-text-muted)] [text-wrap:pretty]">
              Configure check intervals, inspect failure streaks, and execute instant manual probes.
            </p>
          </div>

          <button
            type="button"
            onClick={() => {
              setEditingService(null);
              setFormOpen(true);
            }}
            className="pd-btn-primary"
          >
            <span>Add Service</span>
            <span aria-hidden="true">→</span>
          </button>
        </div>
      </section>

      <DemoFlakyControls />

      <div className="flex flex-wrap items-center gap-3">
        <div className="min-w-[220px] flex-1">
          <label htmlFor="service-search" className="visually-hidden">
            Search services
          </label>
          <input
            id="service-search"
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search by service name or URL..."
            className="pd-input"
          />
        </div>

        <div>
          <label htmlFor="service-status-filter" className="visually-hidden">
            Filter by status
          </label>
          <select
            id="service-status-filter"
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="pd-input font-mono-ui text-xs uppercase tracking-[0.1em]"
          >
            <option value="">All statuses</option>
            <option value="up">Operational</option>
            <option value="degraded">Degraded</option>
            <option value="down">Down</option>
            <option value="unknown">Pending</option>
          </select>
        </div>
      </div>

      {loading ? (
        <TableSkeleton rows={4} />
      ) : error ? (
        <div className="pd-card border-rose-500/40 p-5 text-sm text-rose-700 dark:text-rose-300">
          {error}
        </div>
      ) : !services || services.length === 0 ? (
        <EmptyState
          title="No services match your view"
          description={
            search || statusFilter
              ? 'Try clearing your search or status filter.'
              : 'Add a service endpoint (like /demo/flaky) to start automated monitoring.'
          }
          action={
            !search && !statusFilter ? (
              <button
                type="button"
                onClick={() => {
                  setEditingService(null);
                  setFormOpen(true);
                }}
                className="pd-btn-primary"
              >
                <span>Add Service</span>
                <span aria-hidden="true">→</span>
              </button>
            ) : null
          }
        />
      ) : (
        <div
          tabIndex={0}
          role="region"
          aria-labelledby="services-heading"
          className="table-wrapper responsive-table pd-card"
        >
          <table className="text-left text-sm">
            <thead>
              <tr className="border-b border-[var(--pd-border)] bg-[var(--pd-surface-muted)]/70 text-[var(--pd-text-muted)]">
                <th className="pd-mono-label px-5 py-3.5">Service</th>
                <th className="pd-mono-label px-5 py-3.5">Status</th>
                <th className="pd-mono-label px-5 py-3.5">Interval</th>
                <th className="pd-mono-label px-5 py-3.5">Latency</th>
                <th className="pd-mono-label px-5 py-3.5">Last Checked</th>
                <th className="pd-mono-label px-5 py-3.5 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--pd-border)]">
              {services.map((svc) => (
                <tr key={svc._id} className="hover:bg-[var(--pd-surface-muted)]/50">
                  <td data-label="Service" className="px-5 py-4">
                    <div className="flex items-center gap-2">
                      <Link
                        to={`/services/${svc._id}`}
                        className="font-semibold text-[var(--pd-text)] hover:text-[var(--pd-brand)] hover:underline"
                      >
                        {svc.name}
                      </Link>
                      {!svc.isActive ? (
                        <span className="font-mono-ui rounded-[2px] border border-[var(--pd-border-strong)] bg-[var(--pd-surface-muted)] px-1.5 py-0.5 text-[10px] uppercase tracking-[0.1em] text-[var(--pd-text-muted)]">
                          Paused
                        </span>
                      ) : null}
                    </div>
                    <div className="font-mono-ui mt-0.5 max-w-xs truncate text-xs text-[var(--pd-text-muted)]">
                      {svc.url}
                    </div>
                  </td>

                  <td data-label="Status" className="px-5 py-4">
                    <div className="flex items-center gap-2">
                      <StatusBadge status={svc.currentStatus} />
                      {svc.consecutiveFailures > 0 ? (
                        <span className="font-mono-ui text-[11px] font-medium text-rose-600 dark:text-rose-400">
                          {svc.consecutiveFailures}/3
                        </span>
                      ) : null}
                    </div>
                  </td>

                  <td
                    data-label="Interval"
                    className="font-mono-ui px-5 py-4 text-xs text-[var(--pd-text-muted)]"
                  >
                    {svc.intervalSeconds}s
                  </td>

                  <td data-label="Latency" className="px-5 py-4 tabular-nums">
                    {formatDuration(svc.lastResponseTimeMs)}
                  </td>

                  <td
                    data-label="Last Checked"
                    className="font-mono-ui px-5 py-4 text-xs text-[var(--pd-text-muted)]"
                  >
                    {formatRelativeTime(svc.lastCheckedAt)}
                  </td>

                  <td data-label="Actions" className="px-5 py-4 text-right">
                    <div className="inline-flex items-center gap-1.5">
                      <button
                        type="button"
                        disabled={checkingId === svc._id}
                        onClick={() => handleCheckNow(svc)}
                        className="pd-btn-secondary px-2.5 py-1.5 text-[11px]"
                      >
                        {checkingId === svc._id ? 'Probing...' : 'Check Now'}
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setEditingService(svc);
                          setFormOpen(true);
                        }}
                        className="pd-btn-secondary px-2.5 py-1.5 text-[11px]"
                      >
                        Edit
                      </button>
                      <button
                        type="button"
                        onClick={() => setDeletingService(svc)}
                        className="pd-btn-danger px-2.5 py-1.5 text-[11px]"
                      >
                        Delete
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <ServiceFormModal
        open={formOpen}
        onClose={closeFormModal}
        onSubmit={handleSaveService}
        initialService={editingService}
      />

      <ConfirmDialog
        open={Boolean(deletingService)}
        title="Delete Monitored Service"
        message={`Are you sure you want to delete "${deletingService?.name}"? All historical check telemetry and linked incidents for this service will be permanently removed.`}
        confirmLabel="Delete Service"
        onCancel={() => setDeletingService(null)}
        onConfirm={handleDeleteConfirm}
        loading={deletingLoading}
      />
    </div>
  );
}
