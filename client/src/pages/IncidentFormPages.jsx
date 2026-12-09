import { Link, useNavigate, useParams } from 'react-router';
import { api } from '../api/client';
import { useApi } from '../hooks/useApi';
import IncidentForm from '../components/IncidentForm';
import { Alert, Spinner } from '../components/ui';

export function NewIncidentPage() {
  const navigate = useNavigate();
  const users = useApi(() => api.users(), []);

  return (
    <section className="narrow">
      <div className="page-head">
        <h1>Report an incident</h1>
        <p className="muted">Give enough detail so the on-call engineer can start right away.</p>
      </div>
      <div className="panel">
        <IncidentForm
          users={users.data || []}
          submitLabel="Report incident"
          onCancel={() => navigate(-1)}
          onSubmit={async (values) => {
            const created = await api.createIncident(values);
            navigate(`/incidents/${created.id}`);
          }}
        />
      </div>
    </section>
  );
}

export function EditIncidentPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const incident = useApi(() => api.getIncident(id), [id]);
  const users = useApi(() => api.users(), []);

  if (incident.loading) return <Spinner />;
  if (incident.error) return <Alert onRetry={incident.reload}>{incident.error.message}</Alert>;

  const i = incident.data;
  return (
    <section className="narrow">
      <div className="page-head">
        <Link to={`/incidents/${id}`} className="back">
          ← Back to incident
        </Link>
        <h1>Edit incident</h1>
      </div>
      <div className="panel">
        <IncidentForm
          initial={{
            title: i.title,
            description: i.description,
            service: i.service,
            environment: i.environment,
            severity: i.severity,
            assignee: i.assignee?.id || '',
          }}
          users={users.data || []}
          submitLabel="Save changes"
          onCancel={() => navigate(`/incidents/${id}`)}
          onSubmit={async (values) => {
            await api.updateIncident(id, values);
            navigate(`/incidents/${id}`);
          }}
        />
      </div>
    </section>
  );
}
