import { capitalize, formatDateTime, timeAgo } from '../utils/format';

function describe(entry) {
  switch (entry.type) {
    case 'created':
      return 'reported this incident';
    case 'status_change':
      return (
        <>
          changed status from <b>{capitalize(entry.from)}</b> to <b>{capitalize(entry.to)}</b>
        </>
      );
    case 'assignment':
      return entry.message?.toLowerCase();
    case 'update':
      return entry.message?.toLowerCase();
    case 'note':
    default:
      return 'added a note';
  }
}

export default function Timeline({ entries = [] }) {
  if (!entries.length) return <p className="muted">No activity yet.</p>;
  return (
    <ol className="timeline">
      {entries.map((e) => (
        <li key={e.id} className={`tl-item tl-${e.type}`}>
          <div className="tl-head">
            <strong>{e.author?.name || 'Someone'}</strong> {describe(e)}
            <time dateTime={e.createdAt} title={formatDateTime(e.createdAt)}>
              {timeAgo(e.createdAt)}
            </time>
          </div>
          {/* Show the text for notes and status changes that have one */}
          {e.message && (e.type === 'note' || e.type === 'status_change') && <p className="tl-body">{e.message}</p>}
        </li>
      ))}
    </ol>
  );
}
