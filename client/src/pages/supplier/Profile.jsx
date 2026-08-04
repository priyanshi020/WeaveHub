import { useEffect, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  Building2,
  Check,
  Clock,
  Globe,
  Mail,
  MapPin,
  Phone,
  Save,
  Store,
} from 'lucide-react';
import toast from 'react-hot-toast';
import { cn } from '../../lib/cn';
import { endpoints } from '../../lib/api';
import { useAuth } from '../../context/AuthContext';
import { useMeta } from '../../context/MetaContext';
import { Button } from '../../components/ui/Button';
import { Checkbox, Input, Select, Textarea } from '../../components/ui/Input';
import { Alert, ErrorState, PageLoader } from '../../components/ui/Feedback';
import { Monogram } from '../../components/ui/Misc';
import { DashboardShell } from '../../components/layout/DashboardShell';
import { SUPPLIER_NAV } from './Dashboard';

const DAYS = [
  { key: 'mon', label: 'Monday' },
  { key: 'tue', label: 'Tuesday' },
  { key: 'wed', label: 'Wednesday' },
  { key: 'thu', label: 'Thursday' },
  { key: 'fri', label: 'Friday' },
  { key: 'sat', label: 'Saturday' },
  { key: 'sun', label: 'Sunday' },
];

/** Fills any missing day so the editor always shows a full week. */
function normaliseHours(hours = []) {
  const byDay = new Map(hours.map((h) => [h.day, h]));
  return DAYS.map(({ key }) => {
    const existing = byDay.get(key);
    return {
      day: key,
      open: existing?.open ?? '09:30',
      close: existing?.close ?? '18:30',
      closed: existing?.closed ?? key === 'sun',
    };
  });
}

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
              {active && <Check className="mr-1 inline h-3 w-3" aria-hidden />}
              {optionLabel}
            </button>
          );
        })}
      </div>
      {hint && <p className="hint">{hint}</p>}
    </div>
  );
}

export default function SupplierProfile() {
  const { setSupplier } = useAuth();
  const meta = useMeta();
  const queryClient = useQueryClient();

  const [form, setForm] = useState(null);
  const [error, setError] = useState(null);
  const [fieldErrors, setFieldErrors] = useState({});

  const { data, isLoading, isError, error: loadError, refetch } = useQuery({
    queryKey: ['supplier', 'profile'],
    queryFn: () => endpoints.supplier.profile(),
  });

  useEffect(() => {
    const profile = data?.data;
    if (!profile) return;

    setForm({
      businessName: profile.businessName ?? '',
      businessType: profile.businessType ?? '',
      tagline: profile.tagline ?? '',
      description: profile.description ?? '',
      coverUrl: profile.coverUrl ?? '',
      contactEmail: profile.contact?.email ?? '',
      contactPhone: profile.contact?.phone ?? '',
      website: profile.contact?.website ?? '',
      whatsapp: profile.contact?.whatsapp ?? '',
      line1: profile.address?.line1 ?? '',
      line2: profile.address?.line2 ?? '',
      city: profile.address?.city ?? '',
      state: profile.address?.state ?? '',
      pincode: profile.address?.pincode ?? '',
      country: profile.address?.country ?? 'India',
      categories: profile.categories ?? [],
      fabricTypes: profile.fabricTypes ?? [],
      certifications: profile.certifications ?? [],
      moq: profile.moq ?? 50,
      moqUnit: profile.moqUnit ?? 'meter',
      leadTimeDays: profile.leadTimeDays ?? 10,
      establishedYear: profile.establishedYear ?? '',
      operatingHours: normaliseHours(profile.operatingHours),
    });
  }, [data]);

  const save = useMutation({
    mutationFn: (payload) => endpoints.supplier.updateProfile(payload),
    onSuccess: (res) => {
      toast.success(res.message ?? 'Business profile updated');
      // Keep the navbar and dashboard heading in step with the new name.
      setSupplier(res.data);
      queryClient.invalidateQueries({ queryKey: ['supplier'] });
      queryClient.invalidateQueries({ queryKey: ['suppliers'] });
    },
    onError: (err) => {
      setError(err.message);
      setFieldErrors(err.fieldErrors ?? {});
      window.scrollTo({ top: 0, behavior: 'smooth' });
    },
  });

  if (isLoading || !form) {
    if (isError) {
      return (
        <DashboardShell eyebrow="Supplier console" title="Business profile" nav={SUPPLIER_NAV}>
          <ErrorState error={loadError} onRetry={refetch} />
        </DashboardShell>
      );
    }
    return <PageLoader label="Loading your profile" />;
  }

  const set = (key) => (event) => {
    setForm((prev) => ({ ...prev, [key]: event.target.value }));
    setFieldErrors((prev) => ({ ...prev, [key]: undefined }));
    setError(null);
  };

  const setValue = (key) => (value) => setForm((prev) => ({ ...prev, [key]: value }));

  const setHours = (index, patch) => {
    setForm((prev) => {
      const next = [...prev.operatingHours];
      next[index] = { ...next[index], ...patch };
      return { ...prev, operatingHours: next };
    });
  };

  const submit = (event) => {
    event.preventDefault();
    setError(null);

    if (form.businessName.trim().length < 2) {
      setFieldErrors({ businessName: 'Business name is required' });
      setError('Please fix the highlighted fields.');
      return;
    }

    save.mutate({
      businessName: form.businessName.trim(),
      businessType: form.businessType,
      tagline: form.tagline.trim(),
      description: form.description.trim(),
      coverUrl: form.coverUrl.trim(),
      contact: {
        email: form.contactEmail.trim(),
        phone: form.contactPhone.trim(),
        website: form.website.trim(),
        whatsapp: form.whatsapp.trim(),
      },
      address: {
        line1: form.line1.trim(),
        line2: form.line2.trim(),
        city: form.city.trim(),
        state: form.state.trim(),
        pincode: form.pincode.trim(),
        country: form.country.trim() || 'India',
      },
      categories: form.categories,
      fabricTypes: form.fabricTypes,
      certifications: form.certifications,
      moq: Number(form.moq) || 0,
      moqUnit: form.moqUnit,
      leadTimeDays: Number(form.leadTimeDays) || 0,
      ...(form.establishedYear ? { establishedYear: Number(form.establishedYear) } : {}),
      operatingHours: form.operatingHours,
    });
  };

  const supplier = data?.data;

  return (
    <DashboardShell
      eyebrow="Supplier console"
      title="Business profile"
      description="This is what buyers see on your storefront and on every fabric you list."
      nav={SUPPLIER_NAV}
      action={
        <Button variant="secondary" icon={Store} to={`/suppliers/${supplier?.slug ?? ''}`}>
          View storefront
        </Button>
      }
    >
      <form onSubmit={submit} className="grid gap-6 lg:grid-cols-[1fr_18rem]" noValidate>
        <div className="min-w-0 space-y-6">
          {error && <Alert tone="danger">{error}</Alert>}

          {/* Identity */}
          <section className="rounded-xl border border-sand-200 bg-white p-5 sm:p-6">
            <h2 className="mb-4 font-display text-base font-semibold">Identity</h2>

            <div className="mb-5 flex items-center gap-3.5">
              <Monogram name={form.businessName} size="xl" />
              <div className="min-w-0">
                <p className="text-sm font-semibold">{form.businessName || 'Your business'}</p>
                <p className="text-xs text-ink-muted">
                  Buyers see a monogram until you add a logo URL.
                </p>
              </div>
            </div>

            <div className="space-y-4">
              <Input
                label="Business name"
                required
                icon={Building2}
                value={form.businessName}
                onChange={set('businessName')}
                error={fieldErrors.businessName}
              />

              <div className="grid gap-4 sm:grid-cols-2">
                <Select
                  label="Business type"
                  placeholder="Select a type"
                  options={meta.businessTypes}
                  value={form.businessType}
                  onChange={set('businessType')}
                />
                <Input
                  label="Year established"
                  type="number"
                  min={1800}
                  max={new Date().getFullYear()}
                  value={form.establishedYear}
                  onChange={set('establishedYear')}
                  error={fieldErrors.establishedYear}
                />
              </div>

              <Input
                label="Tagline"
                value={form.tagline}
                onChange={set('tagline')}
                maxLength={200}
                hint="One line, shown under your name on the storefront."
              />

              <Textarea
                label="About the business"
                rows={5}
                value={form.description}
                onChange={set('description')}
                maxLength={3000}
                hint="Capacity, machinery, what you're known for, how you handle sampling."
              />

              <Input
                label="Cover image URL"
                value={form.coverUrl}
                onChange={set('coverUrl')}
                hint="Banner across the top of your storefront."
              />
            </div>
          </section>

          {/* Contact */}
          <section className="rounded-xl border border-sand-200 bg-white p-5 sm:p-6">
            <h2 className="mb-4 font-display text-base font-semibold">Contact</h2>

            <div className="space-y-4">
              <div className="grid gap-4 sm:grid-cols-2">
                <Input
                  label="Sales email"
                  type="email"
                  icon={Mail}
                  value={form.contactEmail}
                  onChange={set('contactEmail')}
                  error={fieldErrors['contact.email']}
                />
                <Input
                  label="Phone"
                  type="tel"
                  icon={Phone}
                  value={form.contactPhone}
                  onChange={set('contactPhone')}
                />
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <Input
                  label="Website"
                  icon={Globe}
                  value={form.website}
                  onChange={set('website')}
                />
                <Input
                  label="WhatsApp"
                  type="tel"
                  value={form.whatsapp}
                  onChange={set('whatsapp')}
                />
              </div>
            </div>
          </section>

          {/* Address */}
          <section className="rounded-xl border border-sand-200 bg-white p-5 sm:p-6">
            <h2 className="mb-4 font-display text-base font-semibold">Address</h2>

            <div className="space-y-4">
              <Input
                label="Street address"
                icon={MapPin}
                value={form.line1}
                onChange={set('line1')}
              />
              <Input label="Area / landmark" value={form.line2} onChange={set('line2')} />
              <div className="grid gap-4 sm:grid-cols-3">
                <Input label="City" value={form.city} onChange={set('city')} />
                <Input label="State" value={form.state} onChange={set('state')} />
                <Input label="Pincode" value={form.pincode} onChange={set('pincode')} />
              </div>
              <Input label="Country" value={form.country} onChange={set('country')} />
            </div>
          </section>

          {/* Operating hours */}
          <section className="rounded-xl border border-sand-200 bg-white p-5 sm:p-6">
            <h2 className="mb-1 flex items-center gap-2 font-display text-base font-semibold">
              <Clock className="h-4 w-4 text-ink-muted" aria-hidden />
              Operating hours
            </h2>
            <p className="mb-4 text-sm text-ink-muted">
              When buyers can reach your sales desk. Shown on your storefront.
            </p>

            <ul className="divide-y divide-sand-200">
              {form.operatingHours.map((hours, index) => (
                <li key={hours.day} className="flex flex-wrap items-center gap-3 py-2.5">
                  <span className="w-24 shrink-0 text-sm font-medium">
                    {DAYS.find((d) => d.key === hours.day)?.label}
                  </span>

                  {hours.closed ? (
                    <span className="flex-1 text-sm text-ink-muted">Closed</span>
                  ) : (
                    <div className="flex flex-1 items-center gap-2">
                      <input
                        type="time"
                        value={hours.open}
                        onChange={(e) => setHours(index, { open: e.target.value })}
                        aria-label={`Opening time on ${hours.day}`}
                        className="h-9 rounded-lg border border-sand-300 px-2.5 text-sm outline-none focus:border-brand-500"
                      />
                      <span className="text-xs text-ink-muted">to</span>
                      <input
                        type="time"
                        value={hours.close}
                        onChange={(e) => setHours(index, { close: e.target.value })}
                        aria-label={`Closing time on ${hours.day}`}
                        className="h-9 rounded-lg border border-sand-300 px-2.5 text-sm outline-none focus:border-brand-500"
                      />
                    </div>
                  )}

                  <Checkbox
                    label="Closed"
                    checked={hours.closed}
                    onChange={(e) => setHours(index, { closed: e.target.checked })}
                    className="shrink-0"
                  />
                </li>
              ))}
            </ul>
          </section>
        </div>

        {/* Capabilities */}
        <aside className="space-y-5 lg:sticky lg:top-24 lg:self-start">
          <section className="rounded-xl border border-sand-200 bg-white p-5">
            <h2 className="mb-4 font-display text-base font-semibold">What you supply</h2>

            <div className="space-y-5">
              <ChipSelect
                label="Categories"
                options={meta.categories.map((c) => ({ value: c.slug, label: c.name }))}
                value={form.categories}
                onChange={setValue('categories')}
                hint="Buyers filter suppliers by these."
              />
              <ChipSelect
                label="Fabric types"
                options={meta.fabricTypes}
                value={form.fabricTypes}
                onChange={setValue('fabricTypes')}
              />
              <ChipSelect
                label="Certifications"
                options={meta.certifications}
                value={form.certifications}
                onChange={setValue('certifications')}
              />
            </div>
          </section>

          <section className="rounded-xl border border-sand-200 bg-white p-5">
            <h2 className="mb-4 font-display text-base font-semibold">Default terms</h2>

            <div className="space-y-4">
              <div className="grid grid-cols-2 gap-3">
                <Input
                  label="Minimum order"
                  type="number"
                  min={0}
                  value={form.moq}
                  onChange={set('moq')}
                  error={fieldErrors.moq}
                />
                <Select
                  label="Unit"
                  options={meta.priceUnits}
                  value={form.moqUnit}
                  onChange={set('moqUnit')}
                />
              </div>
              <Input
                label="Typical lead time"
                type="number"
                min={0}
                max={365}
                suffix="days"
                value={form.leadTimeDays}
                onChange={set('leadTimeDays')}
                error={fieldErrors.leadTimeDays}
                hint="Individual fabrics can override this."
              />
            </div>
          </section>

          <Button type="submit" size="lg" icon={Save} loading={save.isPending} className="w-full">
            Save profile
          </Button>

          {supplier?.verified ? (
            <Alert tone="success" title="Verified supplier" icon={Check}>
              Your registration and certifications have been checked. Buyers see a verified badge on
              your listings.
            </Alert>
          ) : (
            <Alert tone="info" title="Not yet verified">
              Complete your profile and certifications to be considered for a verified badge.
            </Alert>
          )}
        </aside>
      </form>
    </DashboardShell>
  );
}
