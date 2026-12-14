import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import {
  addTimelineNote,
  getIncident,
  savePostmortem,
  updateIncidentStatus,
} from '../services/incidentApi';
import { useAsyncData } from '../hooks/useAsyncData';
import { useToast } from '../context/ToastContext';
import { DashboardSkeleton } from '../components/Skeleton';
import { SeverityBadge, StatusBadge } from '../components/StatusBadge';
import { formatDateTime, formatDuration } from '../utils/formatters';

const TIMELINE_LABELS = {
  auto_opened: 'Auto-opened',
  auto_resolved: 'Auto-resolved',
  status_change: 'Status update',
  postmortem_updated: 'Postmortem saved',
  note: 'Note',
};

export function IncidentDetailPage() {
  const { id } = useParams();
  const toast = useToast();

  const { data: incident, setData, loading, error } = useAsyncData(() => getIncident(id), [id]);

  const [noteText, setNoteText] = useState('');
  const [addingNote, setAddingNote] = useState(false);
  const [updatingStatus, setUpdatingStatus] = useState(false);

  const [postmortem, setPostmortem] = useState({
    rootCause: '',
    impact: '',
    resolution: '',
    prevention: '',
  });
  const [savingPostmortem, setSavingPostmortem] = useState(false);

  useEffect(() => {
    if (incident?.postmortem) {
      setPostmortem({
        rootCause: incident.postmortem.rootCause || '',
        impact: incident.postmortem.impact || '',
        resolution: incident.postmortem.resolution || '',
        prevention: incident.postmortem.prevention || '',
      });
    }
  }, [incident]);

  const handleAddNote = async (event) => {
    event.preventDefault();
    if (!noteText.trim()) return;
    setAddingNote(true);
    try {
      const updated = await addTimelineNote(id, noteText.trim());
      setData(updated);
      setNoteText('');
      toast.success('Timeline note added');
    } catch (err) {
      toast.error(err.message);
    } finally {
      setAddingNote(false);
    }
  };

  const handleStatusToggle = async () => {
    if (!incident) return;
    const nextStatus = incident.status === 'open' ? 'resolved' : 'open';
    setUpdatingStatus(true);
    try {
      const updated = await updateIncidentStatus(id, { status: nextStatus });
      setData(updated);
      toast.success(`Incident marked as ${nextStatus}`);
    } catch (err) {
      toast.error(err.message);
    } finally {
      setUpdatingStatus(false);
    }
  };

  const handleSeverityChange = async (event) => {
    const nextSeverity = event.target.value;
    setUpdatingStatus(true);
    try {
      const updated = await updateIncidentStatus(id, {
        status: incident.status,
        severity: nextSeverity,
      });
      setData(updated);
      toast.success(`Severity updated to ${nextSeverity}`);
    } catch (err) {
      toast.error(err.message);
    } finally {
      setUpdatingStatus(false);
    }
  };

  const handleSavePostmortem = async (event) => {
    event.preventDefault();
    if (!postmortem.rootCause.trim() || !postmortem.resolution.trim()) {
      toast.error('Root cause and resolution are required to save a postmortem.');
      return;
    }
    setSavingPostmortem(true);
    try {
      const updated = await savePostmortem(id, {
        rootCause: postmortem.rootCause.trim(),
        impact: postmortem.impact.trim(),
        resolution: postmortem.resolution.trim(),
        prevention: postmortem.prevention.trim(),
      });
      setData(updated);
      toast.success('Postmortem saved');
    } catch (err) {
      toast.error(err.message);
    } finally {
      setSavingPostmortem(false);
    }
  };

  if (loading) {
    return <DashboardSkeleton />;
  }

  if (error || !incident) {
    return (
      <div className="space-y-4">
        <Link
          to="/incidents"
          className="text-sm font-medium text-blue-600 hover:underline dark:text-blue-400"
        >
          ← Back to incidents
        </Link>
        <div className="rounded-xl border border-rose-500/30 bg-rose-500/10 p-5 text-sm text-rose-700 dark:text-rose-300">
          {error || 'Incident not found.'}
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <Link
            to="/incidents"
            className="text-xs font-semibold text-blue-600 hover:underline dark:text-blue-400"
          >
            ← Back to incidents
          </Link>
          <div className="mt-2 flex flex-wrap items-center gap-3">
            <h1 className="text-2xl font-bold tracking-tight">{incident.title}</h1>
            <StatusBadge status={incident.status} />
            <SeverityBadge severity={incident.severity} />
          </div>
          <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
            Service:{' '}
            {incident.service ? (
              <Link
                to={`/services/${incident.service._id}`}
                className="font-medium text-blue-600 hover:underline dark:text-blue-400"
              >
                {incident.service.name}
              </Link>
            ) : (
              'Unknown'
            )}{' '}
            · Started {formatDateTime(incident.startedAt)}
            {incident.resolvedAt
              ? ` · Resolved ${formatDateTime(incident.resolvedAt)} (${formatDuration(
                  incident.durationMs
                )})`
              : ' · Ongoing'}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <select
            aria-label="Incident severity"
            value={incident.severity}
            disabled={updatingStatus}
            onChange={handleSeverityChange}
            className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-900"
          >
            <option value="critical">Critical</option>
            <option value="high">High</option>
            <option value="medium">Medium</option>
            <option value="low">Low</option>
          </select>

          <button
            type="button"
            disabled={updatingStatus}
            onClick={handleStatusToggle}
            className={`rounded-lg px-4 py-2 text-sm font-semibold text-white disabled:opacity-50 ${
              incident.status === 'open'
                ? 'bg-emerald-600 hover:bg-emerald-700'
                : 'bg-amber-600 hover:bg-amber-700'
            }`}
          >
            {incident.status === 'open' ? 'Resolve Incident' : 'Reopen Incident'}
          </button>
        </div>
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <section className="rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
          <h2 className="text-base font-semibold">Incident Timeline</h2>

          <ol className="mt-4 space-y-4 border-l-2 border-slate-200 pl-4 dark:border-slate-800">
            {(incident.timeline || []).map((entry, idx) => (
              <li key={entry._id || idx} className="relative">
                <span
                  aria-hidden="true"
                  className="absolute -left-[21px] top-1.5 h-2.5 w-2.5 rounded-full bg-blue-600 ring-4 ring-white dark:ring-slate-900"
                />
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500 dark:text-slate-400">
                  <span className="font-semibold text-slate-700 dark:text-slate-200">
                    {TIMELINE_LABELS[entry.type] || 'Event'}
                    {entry.createdBy?.name ? ` · ${entry.createdBy.name}` : ' · System'}
                  </span>
                  <span>{formatDateTime(entry.createdAt)}</span>
                </div>
                <p className="mt-1 text-sm text-slate-800 dark:text-slate-200">{entry.message}</p>
              </li>
            ))}
          </ol>

          <form
            onSubmit={handleAddNote}
            className="mt-6 border-t border-slate-200 pt-4 dark:border-slate-800"
          >
            <label htmlFor="timeline-note" className="block text-sm font-medium">
              Add investigation note
            </label>
            <textarea
              id="timeline-note"
              rows={3}
              required
              value={noteText}
              onChange={(e) => setNoteText(e.target.value)}
              placeholder="Log triage findings, mitigation steps, or escalation notes..."
              className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm focus:border-blue-500 focus:outline-none dark:border-slate-700 dark:bg-slate-950"
            />
            <div className="mt-2.5 flex justify-end">
              <button
                type="submit"
                disabled={addingNote || !noteText.trim()}
                className="rounded-lg bg-blue-600 px-4 py-2 text-sm font-semibold text-white hover:bg-blue-700 disabled:opacity-50"
              >
                {addingNote ? 'Posting...' : 'Add Note'}
              </button>
            </div>
          </form>
        </section>

        <section className="rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
          <div className="flex items-center justify-between">
            <h2 className="text-base font-semibold">Postmortem Report</h2>
            {incident.postmortem?.updatedAt ? (
              <span className="text-xs text-slate-500 dark:text-slate-400">
                Updated {formatDateTime(incident.postmortem.updatedAt)}
              </span>
            ) : null}
          </div>

          <form onSubmit={handleSavePostmortem} className="mt-4 space-y-4">
            <div>
              <label htmlFor="pm-root" className="block text-sm font-medium">
                Root Cause *
              </label>
              <textarea
                id="pm-root"
                rows={3}
                required
                value={postmortem.rootCause}
                onChange={(e) => setPostmortem((prev) => ({ ...prev, rootCause: e.target.value }))}
                placeholder="What underlying trigger caused the outage?"
                className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm focus:border-blue-500 focus:outline-none dark:border-slate-700 dark:bg-slate-950"
              />
            </div>

            <div>
              <label htmlFor="pm-impact" className="block text-sm font-medium">
                Customer & System Impact
              </label>
              <textarea
                id="pm-impact"
                rows={2}
                value={postmortem.impact}
                onChange={(e) => setPostmortem((prev) => ({ ...prev, impact: e.target.value }))}
                placeholder="Which regions, endpoints, or users were affected?"
                className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm focus:border-blue-500 focus:outline-none dark:border-slate-700 dark:bg-slate-950"
              />
            </div>

            <div>
              <label htmlFor="pm-resolution" className="block text-sm font-medium">
                Resolution *
              </label>
              <textarea
                id="pm-resolution"
                rows={3}
                required
                value={postmortem.resolution}
                onChange={(e) => setPostmortem((prev) => ({ ...prev, resolution: e.target.value }))}
                placeholder="How was normal service restored?"
                className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm focus:border-blue-500 focus:outline-none dark:border-slate-700 dark:bg-slate-950"
              />
            </div>

            <div>
              <label htmlFor="pm-prevention" className="block text-sm font-medium">
                Follow-up & Prevention
              </label>
              <textarea
                id="pm-prevention"
                rows={3}
                value={postmortem.prevention}
                onChange={(e) => setPostmortem((prev) => ({ ...prev, prevention: e.target.value }))}
                placeholder="Action items to prevent recurrence..."
                className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm focus:border-blue-500 focus:outline-none dark:border-slate-700 dark:bg-slate-950"
              />
            </div>

            <div className="flex justify-end">
              <button
                type="submit"
                disabled={savingPostmortem}
                className="rounded-lg bg-blue-600 px-4 py-2 text-sm font-semibold text-white hover:bg-blue-700 disabled:opacity-50"
              >
                {savingPostmortem ? 'Saving...' : 'Save Postmortem'}
              </button>
            </div>
          </form>
        </section>
      </div>
    </div>
  );
}
