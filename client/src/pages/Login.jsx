import { useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { Eye, EyeOff, Lock, LogIn, Mail, Store, User } from 'lucide-react';
import toast from 'react-hot-toast';
import { cn } from '../lib/cn';
import { useAuth } from '../context/AuthContext';
import { AuthLayout } from '../components/layout/AuthLayout';
import { Button } from '../components/ui/Button';
import { Input } from '../components/ui/Input';
import { Alert } from '../components/ui/Feedback';

/** Prefilled logins so a reviewer can see both sides without registering. */
const DEMO_ACCOUNTS = [
  {
    role: 'Buyer',
    icon: User,
    email: 'buyer@weavehub.test',
    password: 'Password123',
    note: 'Onboarded, with live order history',
  },
  {
    role: 'Supplier',
    icon: Store,
    email: 'supplier@weavehub.test',
    password: 'Password123',
    note: 'Meridian Mills — inventory and orders',
  },
];

export default function Login() {
  const navigate = useNavigate();
  const location = useLocation();
  const { login } = useAuth();

  const [form, setForm] = useState({ email: '', password: '' });
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState(null);
  const [fieldErrors, setFieldErrors] = useState({});
  const [submitting, setSubmitting] = useState(false);

  /** Where to land after signing in — honour the page the user was aiming for. */
  const redirectTo = location.state?.from;

  const set = (key) => (event) => {
    setForm((prev) => ({ ...prev, [key]: event.target.value }));
    setFieldErrors((prev) => ({ ...prev, [key]: undefined }));
    setError(null);
  };

  const submit = async (event, credentials = form) => {
    event?.preventDefault();
    setSubmitting(true);
    setError(null);
    setFieldErrors({});

    try {
      const res = await login(credentials);
      const user = res.data.user;
      toast.success(res.message ?? 'Signed in');

      if (!user.onboardingCompleted) navigate('/onboarding', { replace: true });
      else navigate(redirectTo ?? (user.role === 'supplier' ? '/supplier' : '/'), { replace: true });
    } catch (err) {
      setError(err.message);
      setFieldErrors(err.fieldErrors ?? {});
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <AuthLayout
      title="Welcome back"
      subtitle="Sign in to manage your sourcing, orders and inventory."
      footer={
        <p className="text-center text-sm text-ink-muted">
          New to WeaveHub?{' '}
          <Link to="/register" className="font-semibold text-brand-600 hover:underline">
            Create an account
          </Link>
        </p>
      }
    >
      <form onSubmit={submit} className="space-y-4" noValidate>
        {error && <Alert tone="danger">{error}</Alert>}

        <Input
          label="Work email"
          type="email"
          autoComplete="email"
          required
          icon={Mail}
          placeholder="you@company.com"
          value={form.email}
          onChange={set('email')}
          error={fieldErrors.email}
        />

        <div>
          <Input
            label="Password"
            type={showPassword ? 'text' : 'password'}
            autoComplete="current-password"
            required
            icon={Lock}
            placeholder="••••••••"
            value={form.password}
            onChange={set('password')}
            error={fieldErrors.password}
          />
          <button
            type="button"
            onClick={() => setShowPassword((v) => !v)}
            className="mt-1.5 inline-flex items-center gap-1.5 text-xs text-ink-muted transition-colors hover:text-brand-600"
          >
            {showPassword ? (
              <EyeOff className="h-3.5 w-3.5" aria-hidden />
            ) : (
              <Eye className="h-3.5 w-3.5" aria-hidden />
            )}
            {showPassword ? 'Hide' : 'Show'} password
          </button>
        </div>

        <Button type="submit" size="lg" icon={LogIn} loading={submitting} className="w-full">
          Sign in
        </Button>
      </form>

      {/* Demo accounts */}
      <div className="mt-8">
        <div className="mb-3 flex items-center gap-3">
          <span className="h-px flex-1 bg-sand-200" />
          <span className="text-2xs font-semibold uppercase tracking-label text-ink-muted">
            Or try a demo account
          </span>
          <span className="h-px flex-1 bg-sand-200" />
        </div>

        <div className="grid gap-2.5">
          {DEMO_ACCOUNTS.map((account) => (
            <button
              key={account.email}
              type="button"
              disabled={submitting}
              onClick={(e) => {
                setForm({ email: account.email, password: account.password });
                submit(e, { email: account.email, password: account.password });
              }}
              className={cn(
                'flex items-center gap-3 rounded-xl border border-sand-300 bg-white p-3 text-left transition-all',
                'hover:-translate-y-0.5 hover:border-brand-400 hover:shadow-card disabled:pointer-events-none disabled:opacity-60'
              )}
            >
              <span className="grid h-9 w-9 shrink-0 place-items-center rounded-lg bg-brand-50 text-brand-600">
                <account.icon className="h-4 w-4" aria-hidden />
              </span>
              <span className="min-w-0 flex-1">
                <span className="block text-sm font-semibold">Sign in as {account.role}</span>
                <span className="block truncate text-xs text-ink-muted">{account.note}</span>
              </span>
            </button>
          ))}
        </div>

        <p className="mt-3 text-center text-2xs text-ink-muted">
          Demo credentials are seeded data. Password for every demo account is{' '}
          <code className="rounded bg-sand-200 px-1 py-0.5 font-mono">Password123</code>.
        </p>
      </div>
    </AuthLayout>
  );
}
