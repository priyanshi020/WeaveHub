import { useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { Building2, Check, Eye, EyeOff, Lock, Mail, Phone, Store, User, UserPlus } from 'lucide-react';
import toast from 'react-hot-toast';
import { cn } from '../lib/cn';
import { useAuth } from '../context/AuthContext';
import { AuthLayout } from '../components/layout/AuthLayout';
import { Button } from '../components/ui/Button';
import { Input } from '../components/ui/Input';
import { Alert } from '../components/ui/Feedback';

const ROLES = [
  {
    value: 'buyer',
    label: 'I’m buying fabric',
    icon: User,
    blurb: 'Brands, manufacturers, designers and retailers sourcing material.',
  },
  {
    value: 'supplier',
    label: 'I’m selling fabric',
    icon: Store,
    blurb: 'Mills, wholesalers and export houses listing inventory.',
  },
];

/** Password strength shown as a hint, matching the server's 8-character floor. */
function strengthOf(password) {
  if (!password) return { score: 0, label: '' };
  let score = 0;
  if (password.length >= 8) score += 1;
  if (password.length >= 12) score += 1;
  if (/[A-Z]/.test(password) && /[a-z]/.test(password)) score += 1;
  if (/\d/.test(password)) score += 1;
  if (/[^\w\s]/.test(password)) score += 1;

  const labels = ['Too short', 'Weak', 'Fair', 'Good', 'Strong', 'Strong'];
  return { score, label: labels[score] };
}

export default function Register() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const { register } = useAuth();

  const requestedRole = searchParams.get('role') === 'supplier' ? 'supplier' : 'buyer';

  const [role, setRole] = useState(requestedRole);
  const [form, setForm] = useState({
    name: '',
    email: '',
    password: '',
    phone: '',
    businessName: '',
  });
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState(null);
  const [fieldErrors, setFieldErrors] = useState({});
  const [submitting, setSubmitting] = useState(false);

  const strength = strengthOf(form.password);

  const set = (key) => (event) => {
    setForm((prev) => ({ ...prev, [key]: event.target.value }));
    setFieldErrors((prev) => ({ ...prev, [key]: undefined }));
    setError(null);
  };

  const submit = async (event) => {
    event.preventDefault();
    setSubmitting(true);
    setError(null);
    setFieldErrors({});

    try {
      const payload = {
        name: form.name.trim(),
        email: form.email.trim(),
        password: form.password,
        role,
        ...(form.phone.trim() ? { phone: form.phone.trim() } : {}),
        ...(role === 'supplier' && form.businessName.trim()
          ? { businessName: form.businessName.trim() }
          : {}),
      };

      await register(payload);
      toast.success('Account created — let’s set things up');
      // Every new account goes through onboarding next.
      navigate('/onboarding', { replace: true });
    } catch (err) {
      setError(err.message);
      setFieldErrors(err.fieldErrors ?? {});
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <AuthLayout
      title="Create your account"
      subtitle="One account, two sides of the marketplace. Setup takes about a minute."
      footer={
        <p className="text-center text-sm text-ink-muted">
          Already have an account?{' '}
          <Link to="/login" className="font-semibold text-brand-600 hover:underline">
            Sign in
          </Link>
        </p>
      }
      aside={<SupplierAside role={role} />}
    >
      <form onSubmit={submit} className="space-y-5" noValidate>
        {error && <Alert tone="danger">{error}</Alert>}

        {/* Role */}
        <fieldset>
          <legend className="field-label">I’m here to…</legend>
          <div className="grid gap-2.5 sm:grid-cols-2">
            {ROLES.map((option) => (
              <button
                key={option.value}
                type="button"
                onClick={() => setRole(option.value)}
                aria-pressed={role === option.value}
                className={cn(
                  'relative rounded-xl border-2 p-3.5 text-left transition-all',
                  role === option.value
                    ? 'border-brand-600 bg-brand-50'
                    : 'border-sand-300 bg-white hover:border-sand-400'
                )}
              >
                {role === option.value && (
                  <span className="absolute right-2.5 top-2.5 grid h-5 w-5 place-items-center rounded-full bg-brand-600 text-white">
                    <Check className="h-3 w-3" aria-hidden />
                  </span>
                )}
                <option.icon
                  className={cn(
                    'h-5 w-5',
                    role === option.value ? 'text-brand-600' : 'text-ink-muted'
                  )}
                  aria-hidden
                />
                <span className="mt-2 block text-sm font-semibold">{option.label}</span>
                <span className="mt-1 block text-xs leading-snug text-ink-muted">{option.blurb}</span>
              </button>
            ))}
          </div>
        </fieldset>

        <Input
          label="Full name"
          required
          icon={User}
          autoComplete="name"
          placeholder="Aarav Mehta"
          value={form.name}
          onChange={set('name')}
          error={fieldErrors.name}
        />

        {role === 'supplier' && (
          <Input
            label="Business name"
            icon={Building2}
            autoComplete="organization"
            placeholder="Meridian Mills"
            value={form.businessName}
            onChange={set('businessName')}
            error={fieldErrors.businessName}
            hint="You can refine this during onboarding."
          />
        )}

        <Input
          label="Work email"
          type="email"
          required
          icon={Mail}
          autoComplete="email"
          placeholder="you@company.com"
          value={form.email}
          onChange={set('email')}
          error={fieldErrors.email}
        />

        <Input
          label="Phone"
          type="tel"
          icon={Phone}
          autoComplete="tel"
          placeholder="+91 98200 45671"
          value={form.phone}
          onChange={set('phone')}
          error={fieldErrors.phone}
          hint="Optional — suppliers use it to confirm large orders."
        />

        <div>
          <Input
            label="Password"
            type={showPassword ? 'text' : 'password'}
            required
            minLength={8}
            icon={Lock}
            autoComplete="new-password"
            placeholder="At least 8 characters"
            value={form.password}
            onChange={set('password')}
            error={fieldErrors.password}
          />

          <div className="mt-2 flex items-center gap-3">
            <div className="flex flex-1 gap-1" aria-hidden>
              {[1, 2, 3, 4, 5].map((step) => (
                <span
                  key={step}
                  className={cn(
                    'h-1 flex-1 rounded-full transition-colors',
                    strength.score >= step
                      ? strength.score <= 1
                        ? 'bg-danger-500'
                        : strength.score <= 3
                          ? 'bg-warning-500'
                          : 'bg-success-500'
                      : 'bg-sand-200'
                  )}
                />
              ))}
            </div>
            {strength.label && (
              <span className="w-16 shrink-0 text-right text-2xs font-medium text-ink-muted">
                {strength.label}
              </span>
            )}
            <button
              type="button"
              onClick={() => setShowPassword((v) => !v)}
              aria-label={showPassword ? 'Hide password' : 'Show password'}
              className="shrink-0 text-ink-muted transition-colors hover:text-brand-600"
            >
              {showPassword ? (
                <EyeOff className="h-3.5 w-3.5" aria-hidden />
              ) : (
                <Eye className="h-3.5 w-3.5" aria-hidden />
              )}
            </button>
          </div>
        </div>

        <Button type="submit" size="lg" icon={UserPlus} loading={submitting} className="w-full">
          Create {role} account
        </Button>

        <p className="text-center text-2xs leading-relaxed text-ink-muted">
          This is a prototype build. No payment details are collected and no real orders are
          fulfilled.
        </p>
      </form>
    </AuthLayout>
  );
}

/** The context panel changes with the selected role. */
function SupplierAside({ role }) {
  const content =
    role === 'supplier'
      ? {
          quote: '“I want buyers to see what’s actually on the floor, not last season’s pricelist.”',
          items: [
            'A storefront with your specs, certifications and hours',
            'Inventory control with low-stock alerts',
            'Orders arrive with a status workflow you drive',
            'Conversational setup — talk or type your profile',
          ],
        }
      : {
          quote: '“Sourcing used to mean forty emails before we knew a price.”',
          items: [
            'Real specifications on every listing',
            'Live stock levels and honest lead times',
            'Volume pricing visible before you enquire',
            'An AI assistant that only quotes real inventory',
          ],
        };

  return (
    <>
      <blockquote className="max-w-lg">
        <p className="font-display text-2xl font-semibold leading-snug xl:text-3xl">
          {content.quote}
        </p>
        <footer className="mt-5 text-sm text-brand-200">
          {role === 'supplier' ? 'What suppliers tell us they need.' : 'What buyers tell us they need.'}
        </footer>
      </blockquote>

      <ul className="mt-12 space-y-4">
        {content.items.map((item) => (
          <li key={item} className="flex items-start gap-3 text-sm text-brand-50">
            <Check className="mt-0.5 h-4 w-4 shrink-0 text-accent-300" aria-hidden />
            {item}
          </li>
        ))}
      </ul>
    </>
  );
}
