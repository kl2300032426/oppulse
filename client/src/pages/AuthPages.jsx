import { useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router';
import { useAuth } from '../context/AuthContext';
import { Alert, Field } from '../components/ui';

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function useAuthForm(initial, validate, action) {
  const [values, setValues] = useState(initial);
  const [errors, setErrors] = useState({});
  const [formError, setFormError] = useState('');
  const [busy, setBusy] = useState(false);
  const navigate = useNavigate();
  const location = useLocation();

  const set = (name) => (e) => setValues((v) => ({ ...v, [name]: e.target.value }));

  async function onSubmit(e) {
    e.preventDefault();
    const found = validate(values);
    setErrors(found);
    setFormError('');
    if (Object.keys(found).length) return;
    setBusy(true);
    try {
      await action(values);
      navigate(location.state?.from || '/', { replace: true });
    } catch (err) {
      setErrors(err.fieldErrors || {});
      setFormError(err.message);
      setBusy(false);
    }
  }

  return { values, errors, formError, busy, set, onSubmit };
}

export function LoginPage() {
  const { login } = useAuth();
  const f = useAuthForm(
    { email: '', password: '' },
    (v) => {
      const e = {};
      if (!EMAIL_RE.test(v.email.trim())) e.email = 'Enter a valid email';
      if (!v.password) e.password = 'Password is required';
      return e;
    },
    login
  );

  return (
    <form className="form" onSubmit={f.onSubmit} noValidate>
      <h1>Log in</h1>
      <Alert>{f.formError}</Alert>
      <Field label="Email" name="email" error={f.errors.email}>
        {(p) => <input {...p} type="email" autoComplete="email" value={f.values.email} onChange={f.set('email')} />}
      </Field>
      <Field label="Password" name="password" error={f.errors.password}>
        {(p) => (
          <input {...p} type="password" autoComplete="current-password" value={f.values.password} onChange={f.set('password')} />
        )}
      </Field>
      <button type="submit" className="btn btn-primary btn-block" disabled={f.busy}>
        {f.busy ? 'Logging in...' : 'Log in'}
      </button>
      <p className="muted center">
        New here? <Link to="/register">Create an account</Link>
      </p>
    </form>
  );
}

export function RegisterPage() {
  const { register } = useAuth();
  const f = useAuthForm(
    { name: '', email: '', password: '' },
    (v) => {
      const e = {};
      if (v.name.trim().length < 2) e.name = 'Name must be at least 2 characters';
      if (!EMAIL_RE.test(v.email.trim())) e.email = 'Enter a valid email';
      if (v.password.length < 8) e.password = 'Password must be at least 8 characters';
      else if (!/[A-Za-z]/.test(v.password) || !/\d/.test(v.password))
        e.password = 'Password must contain a letter and a number';
      return e;
    },
    register
  );

  return (
    <form className="form" onSubmit={f.onSubmit} noValidate>
      <h1>Create account</h1>
      <Alert>{f.formError}</Alert>
      <Field label="Name" name="name" error={f.errors.name}>
        {(p) => <input {...p} autoComplete="name" value={f.values.name} onChange={f.set('name')} />}
      </Field>
      <Field label="Email" name="email" error={f.errors.email}>
        {(p) => <input {...p} type="email" autoComplete="email" value={f.values.email} onChange={f.set('email')} />}
      </Field>
      <Field label="Password" name="password" error={f.errors.password} hint="At least 8 characters, with a letter and a number">
        {(p) => (
          <input {...p} type="password" autoComplete="new-password" value={f.values.password} onChange={f.set('password')} />
        )}
      </Field>
      <button type="submit" className="btn btn-primary btn-block" disabled={f.busy}>
        {f.busy ? 'Creating...' : 'Create account'}
      </button>
      <p className="muted center">
        Already have an account? <Link to="/login">Log in</Link>
      </p>
    </form>
  );
}
