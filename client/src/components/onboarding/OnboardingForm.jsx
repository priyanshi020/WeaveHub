import { useState } from 'react';
import { Building2, Check, Mail, MapPin, Phone, Save } from 'lucide-react';
import toast from 'react-hot-toast';
import { cn } from '../../lib/cn';
import { endpoints } from '../../lib/api';
import { useMeta } from '../../context/MetaContext';
import { Button } from '../ui/Button';
import { Input, Select, Textarea } from '../ui/Input';
import { Alert } from '../ui/Feedback';

/** Multi-select rendered as toggle chips — faster to scan than a listbox. */
function ChipSelect({ label, options, value = [], onChange, hint, columns = false }) {
  const toggle = (option) =>
    onChange(value.includes(option) ? value.filter((v) => v !== option) : [...value, option]);

  return (
    <div>
      <p className="field-label">{label}</p>
      <div className={cn('flex flex-wrap gap-1.5', columns && 'grid grid-cols-2 sm:grid-cols-3')}>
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

/**
 * The form alternative to conversational onboarding.
 *
 * It posts to the same /api/onboarding endpoints the chat flow writes through, so
 * a user can start in one mode, switch, and keep everything already captured —
 * `initial` is the draft the conversation had collected.
 */
export function OnboardingForm({ role, initial = {}, onDone }) {
  const meta = useMeta();
  const [error, setError] = useState(null);
  const [fieldErrors, setFieldErrors] = useState({});
  const [submitting, setSubmitting] = useState(false);

  const [form, setForm] = useState(() =>
    role === 'supplier'
      ? {
          businessName: initial.businessName ?? '',
          businessType: initial.businessType ?? '',
          tagline: initial.tagline ?? '',
          description: initial.description ?? '',
          contactEmail: initial.contact?.email ?? '',
          contactPhone: initial.contact?.phone ?? '',
          website: initial.contact?.website ?? '',
          line1: initial.address?.line1 ?? '',
          city: initial.address?.city ?? '',
          state: initial.address?.state ?? '',
          pincode: initial.address?.pincode ?? '',
          categories: initial.categories ?? [],
          fabricTypes: initial.fabricTypes ?? [],
          certifications: initial.certifications ?? [],
          moq: initial.moq ?? 50,
          moqUnit: initial.moqUnit ?? 'meter',
          leadTimeDays: initial.leadTimeDays ?? 10,
          establishedYear: initial.establishedYear ?? '',
        }
      : {
          companyName: initial.companyName ?? '',
          businessType: initial.businessType ?? '',
          industry: initial.industry ?? '',
          gstin: initial.gstin ?? '',
          categories: initial.categories ?? [],
          fabricTypes: initial.fabricTypes ?? [],
          orderQuantityBand: initial.orderQuantityBand ?? '',
          budgetBand: initial.budgetBand ?? '',
          notes: initial.notes ?? '',
        }
  );

  const set = (key) => (event) => {
    const value = event?.target ? event.target.value : event;
    setForm((prev) => ({ ...prev, [key]: value }));
    setFieldErrors((prev) => ({ ...prev, [key]: undefined }));
  };

  const setValue = (key) => (value) => setForm((prev) => ({ ...prev, [key]: value }));

  const submit = async (event) => {
    event.preventDefault();
    setSubmitting(true);
    setError(null);
    setFieldErrors({});

    try {
      if (role === 'supplier') {
        await endpoints.onboarding.supplier({
          businessName: form.businessName.trim(),
          businessType: form.businessType,
          tagline: form.tagline,
          description: form.description,
          contact: {
            email: form.contactEmail,
            phone: form.contactPhone,
            website: form.website,
          },
          address: {
            line1: form.line1,
            city: form.city,
            state: form.state,
            pincode: form.pincode,
          },
          categories: form.categories,
          fabricTypes: form.fabricTypes,
          certifications: form.certifications,
          moq: Number(form.moq) || 0,
          moqUnit: form.moqUnit,
          leadTimeDays: Number(form.leadTimeDays) || 0,
          ...(form.establishedYear ? { establishedYear: Number(form.establishedYear) } : {}),
        });
      } else {
        await endpoints.onboarding.buyer({
          companyName: form.companyName,
          businessType: form.businessType,
          industry: form.industry,
          gstin: form.gstin,
          categories: form.categories,
          fabricTypes: form.fabricTypes,
          orderQuantityBand: form.orderQuantityBand,
          budgetBand: form.budgetBand,
          notes: form.notes,
        });
      }

      toast.success('Profile saved');
      await onDone?.();
    } catch (err) {
      setError(err.message);
      setFieldErrors(err.fieldErrors ?? {});
      setSubmitting(false);
    }
  };

  const categoryOptions = meta.categories.map((c) => ({ value: c.slug, label: c.name }));

  return (
    <form
      onSubmit={submit}
      className="space-y-6 rounded-2xl border border-sand-200 bg-white p-5 shadow-card sm:p-6"
      noValidate
    >
      {error && <Alert tone="danger">{error}</Alert>}

      {role === 'supplier' ? (
        <>
          <section className="space-y-4">
            <h2 className="font-display text-base font-semibold">Business identity</h2>
            <Input
              label="Business name"
              required
              icon={Building2}
              placeholder="Meridian Mills"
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
                error={fieldErrors.businessType}
              />
              <Input
                label="Year established"
                type="number"
                min={1800}
                max={new Date().getFullYear()}
                placeholder="1994"
                value={form.establishedYear}
                onChange={set('establishedYear')}
                error={fieldErrors.establishedYear}
              />
            </div>
            <Input
              label="Tagline"
              placeholder="Certified cotton and organic wovens from Coimbatore"
              value={form.tagline}
              onChange={set('tagline')}
              hint="One line buyers see on your storefront."
            />
            <Textarea
              label="About the business"
              rows={4}
              placeholder="Capacity, machinery, what you're known for, how you handle sampling…"
              value={form.description}
              onChange={set('description')}
            />
          </section>

          <section className="space-y-4 border-t border-sand-200 pt-6">
            <h2 className="font-display text-base font-semibold">Contact</h2>
            <div className="grid gap-4 sm:grid-cols-2">
              <Input
                label="Sales email"
                type="email"
                icon={Mail}
                placeholder="sourcing@yourmill.in"
                value={form.contactEmail}
                onChange={set('contactEmail')}
                error={fieldErrors['contact.email']}
              />
              <Input
                label="Phone"
                type="tel"
                icon={Phone}
                placeholder="+91 98430 11223"
                value={form.contactPhone}
                onChange={set('contactPhone')}
              />
            </div>
            <Input
              label="Website"
              placeholder="https://yourmill.in"
              value={form.website}
              onChange={set('website')}
            />
          </section>

          <section className="space-y-4 border-t border-sand-200 pt-6">
            <h2 className="font-display text-base font-semibold">Address</h2>
            <Input
              label="Street address"
              icon={MapPin}
              placeholder="Plot 14, SIDCO Industrial Estate"
              value={form.line1}
              onChange={set('line1')}
            />
            <div className="grid gap-4 sm:grid-cols-3">
              <Input label="City" placeholder="Coimbatore" value={form.city} onChange={set('city')} />
              <Input label="State" placeholder="Tamil Nadu" value={form.state} onChange={set('state')} />
              <Input
                label="Pincode"
                placeholder="641021"
                value={form.pincode}
                onChange={set('pincode')}
              />
            </div>
          </section>

          <section className="space-y-5 border-t border-sand-200 pt-6">
            <h2 className="font-display text-base font-semibold">What you supply</h2>
            <ChipSelect
              label="Categories you produce"
              options={categoryOptions}
              value={form.categories}
              onChange={setValue('categories')}
            />
            <ChipSelect
              label="Fabric types"
              options={meta.fabricTypes}
              value={form.fabricTypes}
              onChange={setValue('fabricTypes')}
            />
            <ChipSelect
              label="Certifications held"
              options={meta.certifications}
              value={form.certifications}
              onChange={setValue('certifications')}
            />

            <div className="grid gap-4 sm:grid-cols-3">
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
              <Input
                label="Lead time (days)"
                type="number"
                min={0}
                max={365}
                value={form.leadTimeDays}
                onChange={set('leadTimeDays')}
                error={fieldErrors.leadTimeDays}
              />
            </div>
          </section>
        </>
      ) : (
        <>
          <section className="space-y-4">
            <h2 className="font-display text-base font-semibold">Your business</h2>
            <Input
              label="Company name"
              icon={Building2}
              placeholder="Loom & Co. Apparel"
              value={form.companyName}
              onChange={set('companyName')}
              error={fieldErrors.companyName}
            />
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
              placeholder="27AABCL1234M1Z5"
              value={form.gstin}
              onChange={set('gstin')}
              hint="Optional — used on order documents."
            />
          </section>

          <section className="space-y-5 border-t border-sand-200 pt-6">
            <h2 className="font-display text-base font-semibold">What you source</h2>
            <ChipSelect
              label="Categories of interest"
              options={categoryOptions}
              value={form.categories}
              onChange={setValue('categories')}
              hint="Drives your recommendations and the assistant's suggestions."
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
              label="Anything else"
              rows={3}
              placeholder="Certifications you require, lead-time constraints, projects you're sourcing for…"
              value={form.notes}
              onChange={set('notes')}
            />
          </section>
        </>
      )}

      <div className="flex flex-wrap items-center justify-end gap-3 border-t border-sand-200 pt-5">
        <p className="mr-auto text-xs text-ink-muted">You can change all of this later.</p>
        <Button type="submit" icon={Save} loading={submitting}>
          Save and continue
        </Button>
      </div>
    </form>
  );
}

export default OnboardingForm;
