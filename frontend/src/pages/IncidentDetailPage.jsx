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
        <Link to="/incidents" className="pd-mono-label text-[var(--pd-brand)] hover:underline">
          ← Back to incidents
        </Link>
        <div className="pd-card border-rose-500/40 p-5 text-sm text-rose-700 dark:text-rose-300">
          {error || 'Incident not found.'}
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-7">
      <section className="pd-hero-glow pd-card px-6 py-8 sm:px-8">
        <Link
          to="/incidents"
          className="pd-mono-label inline-flex items-center gap-1.5 text-[var(--pd-brand)] hover:underline"
        >
          <span aria-hidden="true">←</span>
          <span>Back to incidents</span>
        </Link>

        <div className="mt-4 flex flex-wrap items-end justify-between gap-6">
          <div>
            <div className="flex flex-wrap items-center gap-3">
              <h1 className="font-serif-display text-3xl sm:text-[2.5rem]">{incident.title}</h1>
              <StatusBadge status={incident.status} />
              <SeverityBadge severity={incident.severity} />
            </div>
            <p className="font-mono-ui mt-3 text-xs text-[var(--pd-text-muted)]">
              SERVICE:{' '}
              {incident.service ? (
                <Link
                  to={`/services/${incident.service._id}`}
                  className="text-[var(--pd-brand)] hover:underline"
                >
                  {incident.service.name}
                </Link>
              ) : (
                'UNKNOWN'
              )}{' '}
              · STARTED {formatDateTime(incident.startedAt)}
              {incident.resolvedAt
                ? ` · RESOLVED ${formatDateTime(incident.resolvedAt)} (${formatDuration(
                    incident.durationMs
                  )})`
                : ' · ONGOING'}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <select
              aria-label="Incident severity"
              value={incident.severity}
              disabled={updatingStatus}
              onChange={handleSeverityChange}
              className="pd-input font-mono-ui w-auto text-xs uppercase tracking-[0.1em]"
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
              className="pd-btn-primary"
            >
              <span>{incident.status === 'open' ? 'Resolve Incident' : 'Reopen Incident'}</span>
              <span aria-hidden="true">→</span>
            </button>
          </div>
        </div>
      </section>

      <div className="grid gap-6 lg:grid-cols-2">
        <section className="pd-card p-6">
          <p className="pd-eyebrow">Chronological Log</p>
          <h2 className="font-serif-display mt-1 text-2xl">Incident Timeline</h2>

          <ol className="mt-5 space-y-5 border-l border-[var(--pd-border-strong)] pl-5">
            {(incident.timeline || []).map((entry, idx) => (
              <li key={entry._id || idx} className="relative">
                <span
                  aria-hidden="true"
                  className="absolute -left-[25px] top-1.5 h-2 w-2 rounded-full bg-[var(--pd-brand)] ring-4 ring-[var(--pd-surface)]"
                />
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="pd-mono-label text-[11px] text-[var(--pd-text)]">
                    {TIMELINE_LABELS[entry.type] || 'Event'}
                    {entry.createdBy?.name ? ` · ${entry.createdBy.name}` : ' · System'}
                  </span>
                  <span className="font-mono-ui text-[11px] text-[var(--pd-text-muted)]">
                    {formatDateTime(entry.createdAt)}
                  </span>
                </div>
                <p className="mt-1.5 text-sm leading-relaxed text-[var(--pd-text)]">
                  {entry.message}
                </p>
              </li>
            ))}
          </ol>

          <form onSubmit={handleAddNote} className="mt-6 border-t border-[var(--pd-border)] pt-5">
            <label htmlFor="timeline-note" className="pd-mono-label block text-[var(--pd-text)]">
              Add Investigation Note
            </label>
            <textarea
              id="timeline-note"
              rows={3}
              required
              value={noteText}
              onChange={(e) => setNoteText(e.target.value)}
              placeholder="Log triage findings, mitigation steps, or escalation notes..."
              className="pd-input mt-2"
            />
            <div className="mt-3 flex justify-end">
              <button
                type="submit"
                disabled={addingNote || !noteText.trim()}
                className="pd-btn-primary"
              >
                <span>{addingNote ? 'Posting...' : 'Add Note'}</span>
                <span aria-hidden="true">→</span>
              </button>
            </div>
          </form>
        </section>

        <section className="pd-card p-6">
          <div className="flex flex-wrap items-start justify-between gap-2">
            <div>
              <p className="pd-eyebrow">Engineering Review</p>
              <h2 className="font-serif-display mt-1 text-2xl">Postmortem Report</h2>
            </div>
            {incident.postmortem?.updatedAt ? (
              <span className="font-mono-ui text-[11px] text-[var(--pd-text-muted)]">
                Updated {formatDateTime(incident.postmortem.updatedAt)}
              </span>
            ) : null}
          </div>

          <form onSubmit={handleSavePostmortem} className="mt-5 space-y-4">
            <div>
              <label htmlFor="pm-root" className="pd-mono-label block text-[var(--pd-text)]">
                Root Cause *
              </label>
              <textarea
                id="pm-root"
                rows={3}
                required
                value={postmortem.rootCause}
                onChange={(e) => setPostmortem((prev) => ({ ...prev, rootCause: e.target.value }))}
                placeholder="What underlying trigger caused the outage?"
                className="pd-input mt-2"
              />
            </div>

            <div>
              <label htmlFor="pm-impact" className="pd-mono-label block text-[var(--pd-text)]">
                Customer &amp; System Impact
              </label>
              <textarea
                id="pm-impact"
                rows={2}
                value={postmortem.impact}
                onChange={(e) => setPostmortem((prev) => ({ ...prev, impact: e.target.value }))}
                placeholder="Which regions, endpoints, or users were affected?"
                className="pd-input mt-2"
              />
            </div>

            <div>
              <label htmlFor="pm-resolution" className="pd-mono-label block text-[var(--pd-text)]">
                Resolution *
              </label>
              <textarea
                id="pm-resolution"
                rows={3}
                required
                value={postmortem.resolution}
                onChange={(e) => setPostmortem((prev) => ({ ...prev, resolution: e.target.value }))}
                placeholder="How was normal service restored?"
                className="pd-input mt-2"
              />
            </div>

            <div>
              <label htmlFor="pm-prevention" className="pd-mono-label block text-[var(--pd-text)]">
                Follow-Up &amp; Prevention
              </label>
              <textarea
                id="pm-prevention"
                rows={3}
                value={postmortem.prevention}
                onChange={(e) => setPostmortem((prev) => ({ ...prev, prevention: e.target.value }))}
                placeholder="Action items to prevent recurrence..."
                className="pd-input mt-2"
              />
            </div>

            <div className="flex justify-end pt-1">
              <button type="submit" disabled={savingPostmortem} className="pd-btn-primary">
                <span>{savingPostmortem ? 'Saving...' : 'Save Postmortem'}</span>
                <span aria-hidden="true">→</span>
              </button>
            </div>
          </form>
        </section>
      </div>
    </div>
  );
}
