import { useState } from 'react';
import { capitalize } from '../utils/format';
import { Alert } from './ui';

/**
 * Buttons for the next allowed statuses (the server sends the list).
 * Resolving needs a note, so it opens a small form first.
 */
export default function StatusControl({ incident, onChange }) {
  const [target, setTarget] = useState(null);
  const [note, setNote] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const needsNote = target === 'resolved';

  async function submit(status, text = '') {
    setBusy(true);
    setError('');
    try {
      await onChange(status, text);
      setTarget(null);
      setNote('');
    } catch (err) {
      setError(err.fieldErrors?.note || err.message);
    } finally {
      setBusy(false);
    }
  }

  function pick(status) {
    if (status === 'resolved') setTarget(status);
    else submit(status);
  }

  return (
    <div className="status-control">
      <div className="btn-row">
        {incident.allowedNextStatuses.map((s) => (
          <button
            key={s}
            type="button"
            className={`btn btn-small ${s === 'resolved' ? 'btn-success' : 'btn-ghost'}`}
            disabled={busy}
            onClick={() => pick(s)}
          >
            {incident.status === 'resolved' ? 'Reopen' : `Mark ${capitalize(s)}`}
          </button>
        ))}
      </div>

      {needsNote && (
        <form
          className="resolve-form"
          onSubmit={(e) => {
            e.preventDefault();
            if (note.trim().length < 5) {
              setError('Write a short resolution note (at least 5 characters)');
              return;
            }
            submit('resolved', note.trim());
          }}
        >
          <label htmlFor="resolution-note">What fixed it?</label>
          <textarea
            id="resolution-note"
            rows={3}
            value={note}
            onChange={(e) => setNote(e.target.value)}
            placeholder="e.g. Rolled back deploy v1.4.3"
            maxLength={1000}
          />
          <div className="btn-row">
            <button type="button" className="btn btn-ghost btn-small" onClick={() => setTarget(null)} disabled={busy}>
              Cancel
            </button>
            <button type="submit" className="btn btn-success btn-small" disabled={busy}>
              {busy ? 'Saving...' : 'Resolve incident'}
            </button>
          </div>
        </form>
      )}
      <Alert>{error}</Alert>
    </div>
  );
}
