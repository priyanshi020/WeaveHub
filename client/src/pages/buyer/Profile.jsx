import { useState } from 'react';
import { KeyRound, LayoutDashboard, Lock, Package, Save, User } from 'lucide-react';
import toast from 'react-hot-toast';
import { cn } from '../../lib/cn';
import { endpoints } from '../../lib/api';
import { useAuth } from '../../context/AuthContext';
import { useMeta } from '../../context/MetaContext';
import { Button } from '../../components/ui/Button';
import { Input, Select, Textarea } from '../../components/ui/Input';
import { Alert } from '../../components/ui/Feedback';
import { Monogram } from '../../components/ui/Misc';
import { DashboardShell } from '../../components/layout/DashboardShell';

const NAV = [
  { to: '/dashboard', label: 'Overview', icon: LayoutDashboard, end: true },
  { to: '/dashboard/orders', label: 'Orders', icon: Package },
  { to: '/dashboard/profile', label: 'Profile', icon: User },
];

/** Chip multi-select, matching the pattern used in onboarding. */
function ChipSelect({ label, options, value = [], onChange, hint }) {
  const toggle = (option) =>
    onChange(value.includes(option) ? value.filter((v) => v !== option) : [...value, option]);

  return (
    <div>
      <p className="field-label">{label}</p>
      <div className="flex flex-wrap gap-1.5">
        {options.map((option) => {
          const optionValue = typeof option === 'string' ? option : option.value;
          const optionLabel = typeof option === 'string' ? option : option.label;
          const active = value.includes(optionValue);
          return (
            <button
              key={optionValue}
              type="button"
              onClick={() => toggle(optionValue)}
              aria-pressed={active}
              className={cn(
                'rounded-lg border px-3 py-1.5 text-xs font-medium transition-colors',
                active
                  ? 'border-brand-600 bg-brand-50 text-brand-700'
                  : 'border-sand-300 bg-white text-ink-soft hover:border-brand-300'
              )}
            >
              {optionLabel}
            </button>
          );
        })}
      </div>
      {hint && <p className="hint">{hint}</p>}
    </div>
  );
}

export default function BuyerProfile() {
  const { user, updateProfile } = useAuth();
  const meta = useMeta();

  const profile = user?.buyerProfile ?? {};
  const shipping = profile.defaultShipping ?? {};

  const [form, setForm] = useState({
    name: user?.name ?? '',
    phone: user?.phone ?? '',
    companyName: profile.companyName ?? '',
    businessType: profile.businessType ?? '',
    industry: profile.industry ?? '',
    gstin: profile.gstin ?? '',
    categories: profile.categories ?? [],
    fabricTypes: profile.fabricTypes ?? [],
    orderQuantityBand: profile.orderQuantityBand ?? '',
    budgetBand: profile.budgetBand ?? '',
    notes: profile.notes ?? '',
    shipFullName: shipping.fullName ?? '',
    shipPhone: shipping.phone ?? '',
    shipLine1: shipping.line1 ?? '',
    shipLine2: shipping.line2 ?? '',
    shipCity: shipping.city ?? '',
    shipState: shipping.state ?? '',
    shipPincode: shipping.pincode ?? '',
    shipCountry: shipping.country ?? 'India',
  });

  const [saving, setSaving] = useState(false);
  const [error, setError] = useState(null);
  const [fieldErrors, setFieldErrors] = useState({});

  const [passwordForm, setPasswordForm] = useState({ currentPassword: '', newPassword: '' });
  const [passwordSaving, setPasswordSaving] = useState(false);
  const [passwordError, setPasswordError] = useState(null);

  const set = (key) => (event) => {
    setForm((prev) => ({ ...prev, [key]: event.target.value }));
    setFieldErrors((prev) => ({ ...prev, [key]: undefined }));
    setError(null);
  };

  const setValue = (key) => (value) => setForm((prev) => ({ ...prev, [key]: value }));

  const save = async (event) => {
    event.preventDefault();
    setSaving(true);
    setError(null);
    setFieldErrors({});

    try {
      await updateProfile({
        name: form.name.trim(),
        phone: form.phone.trim(),
        buyerProfile: {
          companyName: form.companyName.trim(),
          businessType: form.businessType,
          industry: form.industry,
          gstin: form.gstin.trim(),
          categories: form.categories,
          fabricTypes: form.fabricTypes,
          orderQuantityBand: form.orderQuantityBand,
          budgetBand: form.budgetBand,
          notes: form.notes.trim(),
          defaultShipping: {
            fullName: form.shipFullName.trim(),
            phone: form.shipPhone.trim(),
            line1: form.shipLine1.trim(),
            line2: form.shipLine2.trim(),
            city: form.shipCity.trim(),
            state: form.shipState.trim(),
            pincode: form.shipPincode.trim(),
            country: form.shipCountry.trim() || 'India',
          },
        },
      });

      toast.success('Profile updated');
    } catch (err) {
      setError(err.message);
      setFieldErrors(err.fieldErrors ?? {});
    } finally {
      setSaving(false);
    }
  };

  const changePassword = async (event) => {
    event.preventDefault();
    setPasswordSaving(true);
    setPasswordError(null);

    try {
      await endpoints.auth.changePassword(passwordForm);
      toast.success('Password updated');
      setPasswordForm({ currentPassword: '', newPassword: '' });
    } catch (err) {
      setPasswordError(err.message);
    } finally {
      setPasswordSaving(false);
    }
  };

  const categoryOptions = meta.categories.map((c) => ({ value: c.slug, label: c.name }));

  return (
    <DashboardShell
      eyebrow="Buyer dashboard"
      title="Profile & preferences"
      description="Your sourcing preferences shape recommendations, the assistant's suggestions and your default checkout details."
      nav={NAV}
    >
      <div className="grid gap-8 lg:grid-cols-[1.6fr_1fr]">
        <form onSubmit={save} className="min-w-0 space-y-6" noValidate>
          {error && <Alert tone="danger">{error}</Alert>}

          {/* Account */}
          <section className="rounded-xl border border-sand-200 bg-white p-5 sm:p-6">
            <h2 className="mb-4 font-display text-base font-semibold">Account</h2>
            <div className="mb-5 flex items-center gap-3.5">
              <Monogram name={form.name || user?.name || ''} size="lg" />
              <div className="min-w-0">
                <p className="truncate text-sm font-semibold">{user?.email}</p>
                <p className="text-xs text-ink-muted">
                  Buyer account · joined{' '}
                  {new Date(user?.createdAt ?? Date.now()).toLocaleDateString('en-IN', {
                    month: 'long',
                    year: 'numeric',
                  })}
                </p>
              </div>
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <Input
                label="Full name"
                required
                value={form.name}
                onChange={set('name')}
                error={fieldErrors.name}
              />
              <Input label="Phone" type="tel" value={form.phone} onChange={set('phone')} />
            </div>
          </section>

          {/* Business */}
          <section className="rounded-xl border border-sand-200 bg-white p-5 sm:p-6">
            <h2 className="mb-4 font-display text-base font-semibold">Business</h2>
            <div className="space-y-4">
              <Input label="Company name" value={form.companyName} onChange={set('companyName')} />
              <div className="grid gap-4 sm:grid-cols-2">
                <Select
                  label="Business type"
                  placeholder="Select a type"
                  options={meta.businessTypes}
                  value={form.businessType}
                  onChange={set('businessType')}
                />
                <Select
                  label="Industry"
                  placeholder="Select an industry"
                  options={meta.industries}
                  value={form.industry}
                  onChange={set('industry')}
                />
              </div>
              <Input
                label="GSTIN"
                value={form.gstin}
                onChange={set('gstin')}
                hint="Appears on order documents."
              />
            </div>
          </section>

          {/* Sourcing preferences */}
          <section className="rounded-xl border border-sand-200 bg-white p-5 sm:p-6">
            <h2 className="mb-1 font-display text-base font-semibold">Sourcing preferences</h2>
            <p className="mb-4 text-sm text-ink-muted">
              These drive your recommendations and how the assistant ranks results.
            </p>

            <div className="space-y-5">
              <ChipSelect
                label="Categories of interest"
                options={categoryOptions}
                value={form.categories}
                onChange={setValue('categories')}
              />
              <ChipSelect
                label="Preferred fabric types"
                options={meta.fabricTypes}
                value={form.fabricTypes}
                onChange={setValue('fabricTypes')}
              />
              <div className="grid gap-4 sm:grid-cols-2">
                <Select
                  label="Typical order size"
                  placeholder="Select a range"
                  options={meta.orderQuantityBands}
                  value={form.orderQuantityBand}
                  onChange={set('orderQuantityBand')}
                />
                <Select
                  label="Budget per metre"
                  placeholder="Select a band"
                  options={meta.budgetBands}
                  value={form.budgetBand}
                  onChange={set('budgetBand')}
                />
              </div>
              <Textarea
                label="Notes for suppliers"
                rows={3}
                value={form.notes}
                onChange={set('notes')}
                hint="Certification requirements, lead-time constraints, current projects."
              />
            </div>
          </section>

          {/* Default address */}
          <section className="rounded-xl border border-sand-200 bg-white p-5 sm:p-6">
            <h2 className="mb-1 font-display text-base font-semibold">Default delivery address</h2>
            <p className="mb-4 text-sm text-ink-muted">Pre-fills your checkout.</p>

            <div className="space-y-4">
              <div className="grid gap-4 sm:grid-cols-2">
                <Input
                  label="Recipient name"
                  value={form.shipFullName}
                  onChange={set('shipFullName')}
                />
                <Input label="Phone" type="tel" value={form.shipPhone} onChange={set('shipPhone')} />
              </div>
              <Input label="Street address" value={form.shipLine1} onChange={set('shipLine1')} />
              <Input label="Area / landmark" value={form.shipLine2} onChange={set('shipLine2')} />
              <div className="grid gap-4 sm:grid-cols-3">
                <Input label="City" value={form.shipCity} onChange={set('shipCity')} />
                <Input label="State" value={form.shipState} onChange={set('shipState')} />
                <Input label="Pincode" value={form.shipPincode} onChange={set('shipPincode')} />
              </div>
              <Input label="Country" value={form.shipCountry} onChange={set('shipCountry')} />
            </div>
          </section>

          <div className="flex justify-end">
            <Button type="submit" size="lg" icon={Save} loading={saving}>
              Save changes
            </Button>
          </div>
        </form>

        {/* Password */}
        <aside className="space-y-5">
          <section className="card p-5">
            <h2 className="mb-1 flex items-center gap-2 font-display text-base font-semibold">
              <KeyRound className="h-4 w-4 text-ink-muted" aria-hidden />
              Change password
            </h2>
            <p className="mb-4 text-xs text-ink-muted">At least 8 characters.</p>

            <form onSubmit={changePassword} className="space-y-4" noValidate>
              {passwordError && <Alert tone="danger">{passwordError}</Alert>}

              <Input
                label="Current password"
                type="password"
                required
                icon={Lock}
                autoComplete="current-password"
                value={passwordForm.currentPassword}
                onChange={(e) =>
                  setPasswordForm((prev) => ({ ...prev, currentPassword: e.target.value }))
                }
              />
              <Input
                label="New password"
                type="password"
                required
                minLength={8}
                icon={Lock}
                autoComplete="new-password"
                value={passwordForm.newPassword}
                onChange={(e) =>
                  setPasswordForm((prev) => ({ ...prev, newPassword: e.target.value }))
                }
              />

              <Button
                type="submit"
                variant="secondary"
                className="w-full"
                loading={passwordSaving}
                disabled={!passwordForm.currentPassword || passwordForm.newPassword.length < 8}
              >
                Update password
              </Button>
            </form>
          </section>

          <section className="rounded-xl border border-sand-200 bg-sand-100/60 p-5">
            <h2 className="font-display text-base font-semibold">Prefer to talk it through?</h2>
            <p className="mt-1.5 text-xs leading-relaxed text-ink-muted">
              You can re-run the conversational setup at any time and update your preferences by
              typing or speaking.
            </p>
            <Button variant="secondary" size="sm" to="/onboarding" className="mt-3.5 w-full">
              Redo guided setup
            </Button>
          </section>
        </aside>
      </div>
    </DashboardShell>
  );
}
