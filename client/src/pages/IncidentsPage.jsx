import { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router';
import { api } from '../api/client';
import { useApi } from '../hooks/useApi';
import Pagination from '../components/Pagination';
import { Alert, EmptyState, SeverityBadge, Spinner, StatusBadge } from '../components/ui';
import { ENVIRONMENTS, SEVERITIES, STATUSES, capitalize, timeAgo } from '../utils/format';

const FILTER_KEYS = ['status', 'severity', 'environment', 'assignee', 'q', 'sort', 'page'];

export default function IncidentsPage() {
  // Filters live in the URL, so they survive refresh and can be shared.
  const [params, setParams] = useSearchParams();
  const filters = Object.fromEntries(FILTER_KEYS.map((k) => [k, params.get(k) || '']));
  const page = Number(filters.page) || 1;

  // Search box: wait 300ms after typing stops before searching.
  const [search, setSearch] = useState(filters.q);
  useEffect(() => {
    const t = setTimeout(() => {
      if (search !== filters.q) update({ q: search });
    }, 300);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [search]);

  const key = params.toString();
  const { data, error, loading, reload } = useApi(
    () => api.listIncidents({ ...filters, page, limit: 10 }),
    [key]
  );

  function update(changes) {
    const next = new URLSearchParams(params);
    Object.entries(changes).forEach(([k, v]) => (v ? next.set(k, v) : next.delete(k)));
    if (!('page' in changes)) next.delete('page'); // new filter -> back to page 1
    setParams(next);
  }

  const hasFilters = FILTER_KEYS.some((k) => k !== 'page' && k !== 'sort' && filters[k]);

  return (
    <section>
      <div className="page-head row">
        <h1>Incidents</h1>
        <Link to="/incidents/new" className="btn btn-primary">
          + Report incident
        </Link>
      </div>

      <div className="filters" role="search">
        <input
          type="search"
          aria-label="Search by title or service"
          placeholder="Search title or service..."
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />
        <select aria-label="Status" value={filters.status} onChange={(e) => update({ status: e.target.value })}>
          <option value="">All statuses</option>
          <option value="active">Active (not resolved)</option>
          {STATUSES.map((s) => (
            <option key={s} value={s}>
              {capitalize(s)}
            </option>
          ))}
        </select>
        <select aria-label="Severity" value={filters.severity} onChange={(e) => update({ severity: e.target.value })}>
          <option value="">All severities</option>
          {SEVERITIES.map((s) => (
            <option key={s} value={s}>
              {s}
            </option>
          ))}
        </select>
        <select aria-label="Environment" value={filters.environment} onChange={(e) => update({ environment: e.target.value })}>
          <option value="">All environments</option>
          {ENVIRONMENTS.map((s) => (
            <option key={s} value={s}>
              {capitalize(s)}
            </option>
          ))}
        </select>
        <select aria-label="Assignee" value={filters.assignee} onChange={(e) => update({ assignee: e.target.value })}>
          <option value="">Anyone</option>
          <option value="me">Assigned to me</option>
          <option value="unassigned">Unassigned</option>
        </select>
        <select aria-label="Sort" value={filters.sort || 'newest'} onChange={(e) => update({ sort: e.target.value })}>
          <option value="newest">Newest first</option>
          <option value="oldest">Oldest first</option>
          <option value="severity">Most severe first</option>
        </select>
        {hasFilters && (
          <button
            type="button"
            className="btn btn-ghost btn-small"
            onClick={() => {
              setSearch('');
              setParams(new URLSearchParams());
            }}
          >
            Clear filters
          </button>
        )}
      </div>

      <Alert onRetry={reload}>{error?.message}</Alert>
      {loading && !data && <Spinner />}

      {data && data.data.length === 0 && (
        <EmptyState title="No incidents found">
          {hasFilters ? 'Try different filters.' : 'Nothing reported yet. Report the first one.'}
        </EmptyState>
      )}

      {data && data.data.length > 0 && (
        <div className={`table-wrap ${loading ? 'is-loading' : ''}`}>
          <table className="table">
            <thead>
              <tr>
                <th>Severity</th>
                <th>Title</th>
                <th>Service</th>
                <th>Status</th>
                <th>Assignee</th>
                <th>Reported</th>
              </tr>
            </thead>
            <tbody>
              {data.data.map((i) => (
                <tr key={i.id}>
                  <td>
                    <SeverityBadge severity={i.severity} />
                  </td>
                  <td>
                    <Link to={`/incidents/${i.id}`} className="row-link">
                      {i.title}
                    </Link>
                  </td>
                  <td>
                    <code>{i.service}</code>
                    {i.environment !== 'production' && <small className="env-tag">{i.environment}</small>}
                  </td>
                  <td>
                    <StatusBadge status={i.status} />
                  </td>
                  <td>{i.assignee?.name || <span className="muted">Unassigned</span>}</td>
                  <td className="muted">{timeAgo(i.createdAt)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {data && (
        <Pagination
          page={data.meta.page}
          totalPages={data.meta.totalPages}
          total={data.meta.total}
          onChange={(p) => update({ page: String(p) })}
        />
      )}
    </section>
  );
}
