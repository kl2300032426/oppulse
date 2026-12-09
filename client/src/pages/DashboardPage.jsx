import { Link } from 'react-router';
import { api } from '../api/client';
import { useApi } from '../hooks/useApi';
import { useAuth } from '../context/AuthContext';
import { Alert, EmptyState, SeverityBadge, Spinner, StatusBadge } from '../components/ui';
import { SEVERITIES, STATUSES, capitalize, formatMinutes, timeAgo } from '../utils/format';

function StatCard({ label, value, to, tone }) {
  const body = (
    <>
      <span className="stat-value">{value}</span>
      <span className="stat-label">{label}</span>
    </>
  );
  return to ? (
    <Link to={to} className={`stat-card ${tone || ''}`}>
      {body}
    </Link>
  ) : (
    <div className={`stat-card ${tone || ''}`}>{body}</div>
  );
}

export default function DashboardPage() {
  const { user } = useAuth();
  const stats = useApi(() => api.summary(), []);
  const recent = useApi(() => api.listIncidents({ status: 'active', sort: 'severity', limit: 5 }), []);

  if (stats.loading && !stats.data) return <Spinner />;
  if (stats.error) return <Alert onRetry={stats.reload}>{stats.error.message}</Alert>;

  const s = stats.data;
  const maxStatus = Math.max(1, ...STATUSES.map((k) => s.byStatus[k]));

  return (
    <section>
      <div className="page-head">
        <h1>Hi {user.name.split(' ')[0]}</h1>
        <p className="muted">Here is what is happening right now.</p>
      </div>

      <div className="stats-grid">
        <StatCard label="Active incidents" value={s.active} to="/incidents?status=active" tone={s.active ? 'warn' : ''} />
        <StatCard label="Active SEV1" value={s.activeBySeverity.SEV1} to="/incidents?status=active&severity=SEV1" tone={s.activeBySeverity.SEV1 ? 'danger' : ''} />
        <StatCard label="Assigned to me" value={s.assignedToMe} to="/incidents?status=active&assignee=me" />
        <StatCard label="Resolved (30 days)" value={s.resolvedLast30Days} to="/incidents?status=resolved" tone="ok" />
        <StatCard label="MTTR (30 days)" value={formatMinutes(s.mttrMinutesLast30Days)} />
      </div>

      <div className="grid-2 dash-panels">
        <div className="panel">
          <h2>Incidents by status</h2>
          <ul className="bars">
            {STATUSES.map((k) => (
              <li key={k}>
                <span className="bar-label">{capitalize(k)}</span>
                <span className="bar-track">
                  <span className={`bar-fill status-${k}`} style={{ width: `${(s.byStatus[k] / maxStatus) * 100}%` }} />
                </span>
                <span className="bar-value">{s.byStatus[k]}</span>
              </li>
            ))}
          </ul>
          <h2>Active by severity</h2>
          <div className="sev-row">
            {SEVERITIES.map((k) => (
              <Link key={k} to={`/incidents?status=active&severity=${k}`} className="sev-chip">
                <SeverityBadge severity={k} /> <b>{s.activeBySeverity[k]}</b>
              </Link>
            ))}
          </div>
        </div>

        <div className="panel">
          <h2>Top active incidents</h2>
          {recent.loading && !recent.data && <Spinner />}
          <Alert onRetry={recent.reload}>{recent.error?.message}</Alert>
          {recent.data && recent.data.data.length === 0 && (
            <EmptyState title="All clear">No active incidents. Nice work.</EmptyState>
          )}
          <ul className="mini-list">
            {recent.data?.data.map((i) => (
              <li key={i.id}>
                <Link to={`/incidents/${i.id}`}>
                  <SeverityBadge severity={i.severity} />
                  <span className="mini-title">{i.title}</span>
                  <StatusBadge status={i.status} />
                  <small className="muted">{timeAgo(i.createdAt)}</small>
                </Link>
              </li>
            ))}
          </ul>
        </div>
      </div>
    </section>
  );
}
