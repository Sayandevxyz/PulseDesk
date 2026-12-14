import { useState } from 'react';
import { Link } from 'react-router-dom';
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
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [formOpen, setFormOpen] = useState(false);
  const [editingService, setEditingService] = useState(null);
  const [deletingService, setDeletingService] = useState(null);
  const [deletingLoading, setDeletingLoading] = useState(false);
  const [checkingId, setCheckingId] = useState(null);
  const toast = useToast();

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
    setEditingService(null);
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
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 id="services-heading" className="text-2xl font-bold tracking-tight">
            Monitored Services
          </h1>
          <p className="text-sm text-slate-600 dark:text-slate-400">
            Configure HTTP/HTTPS probes, inspect failure streaks, and trigger instant checks.
          </p>
        </div>

        <button
          type="button"
          onClick={() => {
            setEditingService(null);
            setFormOpen(true);
          }}
          className="rounded-lg bg-blue-600 px-3.5 py-2 text-sm font-semibold text-white hover:bg-blue-700"
        >
          + Add Service
        </button>
      </div>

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
            className="w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-sm focus:border-blue-500 focus:outline-none dark:border-slate-700 dark:bg-slate-900"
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
            className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm focus:border-blue-500 focus:outline-none dark:border-slate-700 dark:bg-slate-900"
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
        <div className="rounded-xl border border-rose-500/30 bg-rose-500/10 p-5 text-sm text-rose-700 dark:text-rose-300">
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
                className="rounded-lg bg-blue-600 px-4 py-2 text-sm font-semibold text-white hover:bg-blue-700"
              >
                + Add Service
              </button>
            ) : null
          }
        />
      ) : (
        <div
          tabIndex={0}
          role="region"
          aria-labelledby="services-heading"
          className="table-wrapper responsive-table rounded-xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900"
        >
          <table className="text-left text-sm">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50/80 text-xs uppercase text-slate-500 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-400">
                <th className="px-4 py-3 font-semibold">Service</th>
                <th className="px-4 py-3 font-semibold">Status</th>
                <th className="px-4 py-3 font-semibold">Interval</th>
                <th className="px-4 py-3 font-semibold">Last Latency</th>
                <th className="px-4 py-3 font-semibold">Last Checked</th>
                <th className="px-4 py-3 text-right font-semibold">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
              {services.map((svc) => (
                <tr key={svc._id}>
                  <td data-label="Service" className="px-4 py-3.5">
                    <div className="flex items-center gap-2">
                      <Link
                        to={`/services/${svc._id}`}
                        className="font-semibold text-blue-600 hover:underline dark:text-blue-400"
                      >
                        {svc.name}
                      </Link>
                      {!svc.isActive ? (
                        <span className="rounded bg-slate-200 px-1.5 py-0.5 text-[10px] font-semibold uppercase text-slate-600 dark:bg-slate-800 dark:text-slate-400">
                          Paused
                        </span>
                      ) : null}
                    </div>
                    <div className="max-w-xs truncate text-xs text-slate-500 dark:text-slate-400">
                      {svc.url}
                    </div>
                  </td>

                  <td data-label="Status" className="px-4 py-3.5">
                    <div className="flex items-center gap-2">
                      <StatusBadge status={svc.currentStatus} />
                      {svc.consecutiveFailures > 0 ? (
                        <span className="text-xs font-medium text-rose-600 dark:text-rose-400">
                          {svc.consecutiveFailures}/3 fails
                        </span>
                      ) : null}
                    </div>
                  </td>

                  <td
                    data-label="Interval"
                    className="px-4 py-3.5 text-slate-600 dark:text-slate-300"
                  >
                    {svc.intervalSeconds}s
                  </td>

                  <td data-label="Last Latency" className="px-4 py-3.5">
                    {formatDuration(svc.lastResponseTimeMs)}
                  </td>

                  <td
                    data-label="Last Checked"
                    className="px-4 py-3.5 text-slate-600 dark:text-slate-400"
                  >
                    {formatRelativeTime(svc.lastCheckedAt)}
                  </td>

                  <td data-label="Actions" className="px-4 py-3.5 text-right">
                    <div className="inline-flex items-center gap-1.5">
                      <button
                        type="button"
                        disabled={checkingId === svc._id}
                        onClick={() => handleCheckNow(svc)}
                        className="rounded-lg border border-slate-200 px-2.5 py-1 text-xs font-medium hover:bg-slate-100 disabled:opacity-50 dark:border-slate-700 dark:hover:bg-slate-800"
                      >
                        {checkingId === svc._id ? 'Checking...' : 'Check Now'}
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setEditingService(svc);
                          setFormOpen(true);
                        }}
                        className="rounded-lg border border-slate-200 px-2.5 py-1 text-xs font-medium hover:bg-slate-100 dark:border-slate-700 dark:hover:bg-slate-800"
                      >
                        Edit
                      </button>
                      <button
                        type="button"
                        onClick={() => setDeletingService(svc)}
                        className="rounded-lg border border-rose-200 px-2.5 py-1 text-xs font-medium text-rose-600 hover:bg-rose-50 dark:border-rose-900/50 dark:text-rose-400 dark:hover:bg-rose-950/50"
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
        onClose={() => {
          setFormOpen(false);
          setEditingService(null);
        }}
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
