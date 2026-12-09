import { useState } from 'react';
import { ENVIRONMENTS, SEVERITIES, SEVERITY_LABELS, capitalize } from '../utils/format';
import { validateIncident } from '../utils/validation';
import { Alert, Field } from './ui';

const EMPTY = { title: '', description: '', service: '', environment: 'production', severity: 'SEV3', assignee: '' };

/**
 * Used for both "create" and "edit".
 * onSubmit gets clean values and should throw ApiRequestError on failure.
 */
export default function IncidentForm({ initial, users = [], submitLabel = 'Save', onSubmit, onCancel }) {
  const [values, setValues] = useState({ ...EMPTY, ...initial });
  const [errors, setErrors] = useState({});
  const [formError, setFormError] = useState('');
  const [saving, setSaving] = useState(false);

  const set = (name) => (e) => {
    setValues((v) => ({ ...v, [name]: e.target.value }));
    if (errors[name]) setErrors((er) => ({ ...er, [name]: undefined }));
  };

  async function handleSubmit(e) {
    e.preventDefault();
    const found = validateIncident(values);
    setErrors(found);
    setFormError('');
    if (Object.keys(found).length) return;

    setSaving(true);
    try {
      await onSubmit({
        title: values.title.trim(),
        description: values.description.trim(),
        service: values.service.trim().toLowerCase(),
        environment: values.environment,
        severity: values.severity,
        assignee: values.assignee || null,
      });
    } catch (err) {
      setErrors(err.fieldErrors || {});
      setFormError(err.message || 'Could not save');
      setSaving(false);
    }
  }

  return (
    <form className="form" onSubmit={handleSubmit} noValidate>
      <Alert>{formError}</Alert>

      <Field label="Title" name="title" error={errors.title}>
        {(p) => (
          <input {...p} value={values.title} onChange={set('title')} placeholder="e.g. Checkout API returning 502" maxLength={120} />
        )}
      </Field>

      <div className="grid-2">
        <Field label="Service" name="service" error={errors.service} hint="Lowercase, e.g. payments-api">
          {(p) => <input {...p} value={values.service} onChange={set('service')} placeholder="payments-api" maxLength={60} />}
        </Field>
        <Field label="Environment" name="environment">
          {(p) => (
            <select {...p} value={values.environment} onChange={set('environment')}>
              {ENVIRONMENTS.map((env) => (
                <option key={env} value={env}>
                  {capitalize(env)}
                </option>
              ))}
            </select>
          )}
        </Field>
      </div>

      <div className="grid-2">
        <Field label="Severity" name="severity" error={errors.severity}>
          {(p) => (
            <select {...p} value={values.severity} onChange={set('severity')}>
              {SEVERITIES.map((s) => (
                <option key={s} value={s}>
                  {SEVERITY_LABELS[s]}
                </option>
              ))}
            </select>
          )}
        </Field>
        <Field label="Assignee" name="assignee" error={errors.assignee}>
          {(p) => (
            <select {...p} value={values.assignee} onChange={set('assignee')}>
              <option value="">Unassigned</option>
              {users.map((u) => (
                <option key={u.id} value={u.id}>
                  {u.name}
                </option>
              ))}
            </select>
          )}
        </Field>
      </div>

      <Field label="Description" name="description" error={errors.description}>
        {(p) => (
          <textarea
            {...p}
            rows={5}
            value={values.description}
            onChange={set('description')}
            placeholder="What is broken? Who is affected? Any error messages?"
          />
        )}
      </Field>

      <div className="form-actions">
        {onCancel && (
          <button type="button" className="btn btn-ghost" onClick={onCancel} disabled={saving}>
            Cancel
          </button>
        )}
        <button type="submit" className="btn btn-primary" disabled={saving}>
          {saving ? 'Saving...' : submitLabel}
        </button>
      </div>
    </form>
  );
}
