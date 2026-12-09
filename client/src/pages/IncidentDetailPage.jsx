import { useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router';
import { api } from '../api/client';
import { useApi } from '../hooks/useApi';
import { useAuth } from '../context/AuthContext';
import StatusControl from '../components/StatusControl';
import Timeline from '../components/Timeline';
import { Alert, SeverityBadge, Spinner, StatusBadge } from '../components/ui';
import { capitalize, formatDateTime, formatMinutes } from '../utils/format';

function NoteForm({ onAdd }) {
  const [text, setText] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  async function submit(e) {
    e.preventDefault();
    if (!text.trim()) return setError('Write something first');
    setBusy(true);
    setError('');
    try {
      await onAdd(text.trim());
      setText('');
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <form className="note-form" onSubmit={submit}>
      <label htmlFor="note" className="sr-only">
        Add an update
      </label>
      <textarea
        id="note"
        rows={2}
        value={text}
        onChange={(e) => setText(e.target.value)}
        placeholder="Post an update: what you checked, what you found..."
        maxLength={1000}
      />
      <div className="btn-row">
        <Alert>{error}</Alert>
        <button type="submit" className="btn btn-primary btn-small" disabled={busy}>
          {busy ? 'Posting...' : 'Post update'}
        </button>
      </div>
    </form>
  );
}

export default function IncidentDetailPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { user } = useAuth();
  const { data: incident, error, loading, reload, setData } = useApi(() => api.getIncident(id), [id]);
  const [deleteError, setDeleteError] = useState('');

  if (loading && !incident) return <Spinner />;
  if (error) {
    return (
      <Alert onRetry={error.status === 404 ? undefined : reload}>
        {error.status === 404 ? 'This incident does not exist or was deleted.' : error.message}
      </Alert>
    );
  }

  const canDelete = user.role === 'admin' || incident.reporter?.id === user.id;
  const durationMin = incident.resolvedAt
    ? Math.round((new Date(incident.resolvedAt) - new Date(incident.createdAt)) / 60000)
    : null;

  async function handleDelete() {
    // eslint-disable-next-line no-alert
    if (!window.confirm('Delete this incident? This cannot be undone.')) return;
    try {
      await api.deleteIncident(id);
      navigate('/incidents', { replace: true });
    } catch (err) {
      setDeleteError(err.message);
    }
  }

  return (
    <section>
      <Link to="/incidents" className="back">
        ← All incidents
      </Link>

      <div className="detail-head">
        <div>
          <div className="badges">
            <SeverityBadge severity={incident.severity} />
            <StatusBadge status={incident.status} />
            <code>{incident.service}</code>
            <small className="env-tag">{incident.environment}</small>
          </div>
          <h1>{incident.title}</h1>
        </div>
        <div className="btn-row">
          <Link to={`/incidents/${id}/edit`} className="btn btn-ghost btn-small">
            Edit
          </Link>
          {canDelete && (
            <button type="button" className="btn btn-danger btn-small" onClick={handleDelete}>
              Delete
            </button>
          )}
        </div>
      </div>
      <Alert>{deleteError}</Alert>

      <div className="detail-grid">
        <div>
          <div className="panel">
            <h2>Description</h2>
            <p className="pre">{incident.description || <span className="muted">No description.</span>}</p>
            {incident.status === 'resolved' && incident.resolutionNote && (
              <div className="resolution">
                <strong>Resolution:</strong> {incident.resolutionNote}
              </div>
            )}
          </div>

          <div className="panel">
            <h2>Activity</h2>
            <NoteForm onAdd={async (text) => setData(await api.addNote(id, text))} />
            <Timeline entries={incident.timeline} />
          </div>
        </div>

        <aside>
          <div className="panel">
            <h2>Status</h2>
            <p>
              Current: <StatusBadge status={incident.status} />
            </p>
            <StatusControl
              incident={incident}
              onChange={async (status, note) => setData(await api.changeStatus(id, status, note))}
            />
          </div>
          <div className="panel">
            <h2>Details</h2>
            <dl className="meta">
              <dt>Assignee</dt>
              <dd>{incident.assignee?.name || <span className="muted">Unassigned</span>}</dd>
              <dt>Reporter</dt>
              <dd>{incident.reporter?.name}</dd>
              <dt>Environment</dt>
              <dd>{capitalize(incident.environment)}</dd>
              <dt>Reported</dt>
              <dd>{formatDateTime(incident.createdAt)}</dd>
              {incident.resolvedAt && (
                <>
                  <dt>Resolved</dt>
                  <dd>{formatDateTime(incident.resolvedAt)}</dd>
                  <dt>Time to resolve</dt>
                  <dd>{formatMinutes(durationMin)}</dd>
                </>
              )}
            </dl>
          </div>
        </aside>
      </div>
    </section>
  );
}
