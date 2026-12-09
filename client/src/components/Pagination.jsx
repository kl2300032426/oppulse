export default function Pagination({ page, totalPages, total, onChange }) {
  if (!total) return null;
  return (
    <nav className="pagination" aria-label="Pagination">
      <button type="button" className="btn btn-ghost btn-small" disabled={page <= 1} onClick={() => onChange(page - 1)}>
        Previous
      </button>
      <span>
        Page {page} of {totalPages} · {total} incident{total === 1 ? '' : 's'}
      </span>
      <button
        type="button"
        className="btn btn-ghost btn-small"
        disabled={page >= totalPages}
        onClick={() => onChange(page + 1)}
      >
        Next
      </button>
    </nav>
  );
}
