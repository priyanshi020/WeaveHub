import { useMemo, useState } from 'react';
import { Link, Navigate, useNavigate } from 'react-router-dom';
import {
  ArrowLeft,
  ArrowRight,
  Building2,
  Check,
  ClipboardCheck,
  FileText,
  Mail,
  MapPin,
  Phone,
  ShieldCheck,
  Truck,
  User,
} from 'lucide-react';
import toast from 'react-hot-toast';
import { cn } from '../lib/cn';
import { endpoints } from '../lib/api';
import { money, number, unitShort } from '../lib/format';
import { useAuth } from '../context/AuthContext';
import { useCart } from '../context/CartContext';
import { Button } from '../components/ui/Button';
import { Checkbox, Input, Textarea } from '../components/ui/Input';
import { Alert, PageLoader } from '../components/ui/Feedback';
import { Container, Monogram, SmartImage } from '../components/ui/Misc';

const STEPS = [
  { key: 'shipping', label: 'Shipping', icon: Truck },
  { key: 'review', label: 'Review', icon: ClipboardCheck },
];

const REQUIRED = ['fullName', 'phone', 'line1', 'city', 'state', 'pincode'];

/**
 * Two-step checkout: shipping details, then a review of exactly what will be
 * ordered from each supplier. Payment is out of scope, so orders are placed on
 * invoice terms — the review step is the last confirmation.
 */
export default function Checkout() {
  const navigate = useNavigate();
  const { user, refreshUser } = useAuth();
  const { cart, isLoading, resetCart } = useCart();

  const defaults = user?.buyerProfile?.defaultShipping ?? {};

  const [step, setStep] = useState('shipping');
  const [submitting, setSubmitting] = useState(false);
  /**
   * Set the moment orders exist server-side. Placing an order empties the cart,
   * which would otherwise trip the empty-cart redirect below and bounce the buyer
   * back to /cart before the confirmation page mounts.
   */
  const [placed, setPlaced] = useState(false);
  const [error, setError] = useState(null);
  const [fieldErrors, setFieldErrors] = useState({});
  const [saveAddress, setSaveAddress] = useState(true);
  const [notes, setNotes] = useState('');

  const [form, setForm] = useState({
    fullName: defaults.fullName ?? user?.name ?? '',
    company: user?.buyerProfile?.companyName ?? '',
    phone: defaults.phone ?? user?.phone ?? '',
    email: user?.email ?? '',
    line1: defaults.line1 ?? '',
    line2: defaults.line2 ?? '',
    city: defaults.city ?? '',
    state: defaults.state ?? '',
    pincode: defaults.pincode ?? '',
    country: defaults.country ?? 'India',
  });

  const set = (key) => (event) => {
    setForm((prev) => ({ ...prev, [key]: event.target.value }));
    setFieldErrors((prev) => ({ ...prev, [key]: undefined }));
    setError(null);
  };

  /** Latest expected delivery across suppliers, for the review summary. */
  const maxLeadTime = useMemo(
    () =>
      cart.groups.reduce((max, group) => Math.max(max, group.supplier?.leadTimeDays ?? 7), 0),
    [cart.groups]
  );

  if (isLoading) return <PageLoader label="Preparing checkout" />;

  // Nothing to check out — send them somewhere useful rather than a blank page.
  if (!cart.items.length && !placed && !submitting) return <Navigate to="/cart" replace />;

  const validateShipping = () => {
    const errors = {};
    REQUIRED.forEach((key) => {
      if (!String(form[key] ?? '').trim()) errors[key] = 'This field is required';
    });
    if (form.phone && form.phone.replace(/\D/g, '').length < 7) {
      errors.phone = 'Enter a valid contact number';
    }
    if (form.pincode && !/^\d{4,10}$/.test(form.pincode.trim())) {
      errors.pincode = 'Enter a valid postal code';
    }
    setFieldErrors(errors);
    return Object.keys(errors).length === 0;
  };

  const goToReview = (event) => {
    event.preventDefault();
    if (!validateShipping()) {
      setError('Please complete the highlighted fields.');
      return;
    }
    setError(null);
    setStep('review');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const placeOrder = async () => {
    setSubmitting(true);
    setError(null);

    try {
      const res = await endpoints.orders.place({
        shippingInfo: {
          fullName: form.fullName.trim(),
          company: form.company.trim(),
          phone: form.phone.trim(),
          email: form.email.trim(),
          line1: form.line1.trim(),
          line2: form.line2.trim(),
          city: form.city.trim(),
          state: form.state.trim(),
          pincode: form.pincode.trim(),
          country: form.country.trim() || 'India',
        },
        notes: notes.trim(),
        saveAddress,
      });

      const orders = res.data.orders ?? [];
      setPlaced(true);

      /* Persist the address for next time. Done client-side because the order
         endpoint records the address on the order, not on the profile. */
      if (saveAddress) {
        try {
          await endpoints.auth.updateProfile({
            buyerProfile: {
              defaultShipping: {
                fullName: form.fullName.trim(),
                phone: form.phone.trim(),
                line1: form.line1.trim(),
                line2: form.line2.trim(),
                city: form.city.trim(),
                state: form.state.trim(),
                pincode: form.pincode.trim(),
                country: form.country.trim() || 'India',
              },
            },
          });
          await refreshUser();
        } catch {
          /* A failed address save must not derail a placed order. */
        }
      }

      resetCart();
      toast.success(res.message ?? 'Order placed');

      navigate('/order-confirmation', { state: { orders }, replace: true });
    } catch (err) {
      setError(err.message);
      setFieldErrors(err.fieldErrors ?? {});
      // A validation failure belongs to the shipping step — send them back.
      if (err.status === 422) setStep('shipping');
      setSubmitting(false);
    }
  };

  const currentIndex = STEPS.findIndex((s) => s.key === step);

  return (
    <Container className="py-8 lg:py-10">
      <div className="mb-7">
        <Link
          to="/cart"
          className="mb-3 inline-flex items-center gap-1.5 text-sm text-ink-muted transition-colors hover:text-brand-600"
        >
          <ArrowLeft className="h-3.5 w-3.5" aria-hidden />
          Back to cart
        </Link>
        <h1 className="font-display text-2xl font-semibold tracking-tight sm:text-3xl">Checkout</h1>
      </div>

      {/* Step indicator */}
      <ol className="mb-8 flex items-center gap-3">
        {STEPS.map((s, index) => {
          const done = index < currentIndex;
          const active = index === currentIndex;
          return (
            <li key={s.key} className="flex items-center gap-3">
              <button
                type="button"
                onClick={() => index < currentIndex && setStep(s.key)}
                disabled={index > currentIndex}
                className={cn(
                  'flex items-center gap-2.5 rounded-xl px-3 py-2 text-sm font-medium transition-colors',
                  active && 'bg-brand-50 text-brand-700',
                  done && 'text-ink-soft hover:bg-sand-100',
                  !active && !done && 'text-ink-muted'
                )}
              >
                <span
                  className={cn(
                    'grid h-7 w-7 shrink-0 place-items-center rounded-full border-2 text-xs font-bold',
                    done && 'border-brand-500 bg-brand-500 text-white',
                    active && 'border-brand-500 text-brand-600',
                    !active && !done && 'border-sand-300 text-sand-400'
                  )}
                >
                  {done ? <Check className="h-3.5 w-3.5" aria-hidden /> : index + 1}
                </span>
                {s.label}
              </button>
              {index < STEPS.length - 1 && (
                <span className={cn('h-0.5 w-8 rounded-full', done ? 'bg-brand-500' : 'bg-sand-300')} />
              )}
            </li>
          );
        })}
      </ol>

      <div className="grid gap-8 lg:grid-cols-[1fr_21rem]">
        <div className="min-w-0">
          {error && (
            <Alert tone="danger" className="mb-5">
              {error}
            </Alert>
          )}

          {/* ------------------------------------------------------- shipping */}
          {step === 'shipping' && (
            <form
              onSubmit={goToReview}
              className="space-y-6 rounded-xl border border-sand-200 bg-white p-5 sm:p-6"
              noValidate
            >
              <div>
                <h2 className="font-display text-lg font-semibold">Delivery address</h2>
                <p className="mt-1 text-sm text-ink-muted">
                  Where the goods should be despatched. Suppliers use this to quote freight.
                </p>
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <Input
                  label="Recipient name"
                  required
                  icon={User}
                  autoComplete="name"
                  value={form.fullName}
                  onChange={set('fullName')}
                  error={fieldErrors.fullName ?? fieldErrors['shippingInfo.fullName']}
                />
                <Input
                  label="Company"
                  icon={Building2}
                  autoComplete="organization"
                  value={form.company}
                  onChange={set('company')}
                />
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <Input
                  label="Contact number"
                  required
                  type="tel"
                  icon={Phone}
                  autoComplete="tel"
                  value={form.phone}
                  onChange={set('phone')}
                  error={fieldErrors.phone ?? fieldErrors['shippingInfo.phone']}
                />
                <Input
                  label="Email"
                  type="email"
                  icon={Mail}
                  autoComplete="email"
                  value={form.email}
                  onChange={set('email')}
                  error={fieldErrors['shippingInfo.email']}
                />
              </div>

              <Input
                label="Street address"
                required
                icon={MapPin}
                autoComplete="address-line1"
                placeholder="Unit, building, street"
                value={form.line1}
                onChange={set('line1')}
                error={fieldErrors.line1 ?? fieldErrors['shippingInfo.line1']}
              />

              <Input
                label="Area / landmark"
                autoComplete="address-line2"
                value={form.line2}
                onChange={set('line2')}
              />

              <div className="grid gap-4 sm:grid-cols-3">
                <Input
                  label="City"
                  required
                  autoComplete="address-level2"
                  value={form.city}
                  onChange={set('city')}
                  error={fieldErrors.city ?? fieldErrors['shippingInfo.city']}
                />
                <Input
                  label="State"
                  required
                  autoComplete="address-level1"
                  value={form.state}
                  onChange={set('state')}
                  error={fieldErrors.state ?? fieldErrors['shippingInfo.state']}
                />
                <Input
                  label="Pincode"
                  required
                  inputMode="numeric"
                  autoComplete="postal-code"
                  value={form.pincode}
                  onChange={set('pincode')}
                  error={fieldErrors.pincode ?? fieldErrors['shippingInfo.pincode']}
                />
              </div>

              <Input label="Country" value={form.country} onChange={set('country')} />

              <Textarea
                label="Delivery notes"
                rows={3}
                placeholder="Gate timings, dock access, packing or labelling instructions…"
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                hint="Passed to every supplier on this order."
              />

              <Checkbox
                label="Save this as my default address"
                description="Pre-fills your next checkout."
                checked={saveAddress}
                onChange={(e) => setSaveAddress(e.target.checked)}
              />

              <div className="flex justify-end border-t border-sand-200 pt-5">
                <Button type="submit" size="lg" iconRight={ArrowRight}>
                  Review order
                </Button>
              </div>
            </form>
          )}

          {/* --------------------------------------------------------- review */}
          {step === 'review' && (
            <div className="space-y-5">
              {/* Address recap */}
              <section className="rounded-xl border border-sand-200 bg-white p-5">
                <div className="flex items-start justify-between gap-4">
                  <div>
                    <h2 className="font-display text-base font-semibold">Delivering to</h2>
                    <address className="mt-2 text-sm not-italic leading-relaxed text-ink-soft">
                      <span className="font-medium text-ink">{form.fullName}</span>
                      {form.company && <> · {form.company}</>}
                      <br />
                      {form.line1}
                      {form.line2 && <>, {form.line2}</>}
                      <br />
                      {form.city}, {form.state} {form.pincode}
                      <br />
                      {form.country}
                      <br />
                      <span className="text-ink-muted">{form.phone}</span>
                      {form.email && <span className="text-ink-muted"> · {form.email}</span>}
                    </address>
                    {notes && (
                      <p className="mt-3 flex items-start gap-2 rounded-lg bg-sand-100 px-3 py-2 text-xs text-ink-soft">
                        <FileText className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden />
                        {notes}
                      </p>
                    )}
                  </div>
                  <Button variant="secondary" size="sm" onClick={() => setStep('shipping')}>
                    Edit
                  </Button>
                </div>
              </section>

              {/* Per-supplier orders */}
              {cart.groups.map((group, index) => {
                const tax = Math.round(group.subtotal * 0.05 * 100) / 100;
                const total = group.subtotal + 500 + tax;

                return (
                  <section
                    key={group.supplier?.id ?? index}
                    className="overflow-hidden rounded-xl border border-sand-200 bg-white"
                  >
                    <header className="flex flex-wrap items-center gap-3 border-b border-sand-200 bg-sand-50 px-4 py-3">
                      <Monogram
                        name={group.supplier?.businessName ?? 'Supplier'}
                        src={group.supplier?.logoUrl}
                        size="sm"
                      />
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-sm font-semibold">
                          Order {index + 1} of {cart.groups.length} ·{' '}
                          {group.supplier?.businessName ?? 'Unknown supplier'}
                        </p>
                        <p className="text-xs text-ink-muted">
                          {group.items.length} line{group.items.length === 1 ? '' : 's'}
                          {group.supplier?.leadTimeDays
                            ? ` · ${group.supplier.leadTimeDays}-day lead time`
                            : ''}
                        </p>
                      </div>
                      <p className="shrink-0 font-display text-base font-semibold tabular-nums">
                        {money(total)}
                      </p>
                    </header>

                    <ul className="divide-y divide-sand-200">
                      {group.items.map((item) => (
                        <li key={item.id} className="flex items-center gap-3.5 px-4 py-3">
                          <SmartImage
                            src={item.image}
                            alt=""
                            ratio="aspect-square"
                            wrapperClassName="h-12 w-12 shrink-0 rounded-lg"
                          />
                          <div className="min-w-0 flex-1">
                            <p className="truncate text-sm font-medium">{item.name}</p>
                            <p className="text-xs text-ink-muted">
                              {number(item.quantity)} {unitShort(item.priceUnit)} ×{' '}
                              {money(item.unitPrice)}
                              {item.color && ` · ${item.color}`}
                            </p>
                          </div>
                          <p className="shrink-0 text-sm font-semibold tabular-nums">
                            {money(item.lineTotal)}
                          </p>
                        </li>
                      ))}
                    </ul>

                    <dl className="space-y-1.5 border-t border-sand-200 bg-sand-50/60 px-4 py-3 text-xs">
                      <div className="flex justify-between gap-3">
                        <dt className="text-ink-muted">Subtotal</dt>
                        <dd className="tabular-nums">{money(group.subtotal)}</dd>
                      </div>
                      <div className="flex justify-between gap-3">
                        <dt className="text-ink-muted">Freight</dt>
                        <dd className="tabular-nums">{money(500)}</dd>
                      </div>
                      <div className="flex justify-between gap-3">
                        <dt className="text-ink-muted">GST (5%)</dt>
                        <dd className="tabular-nums">{money(tax)}</dd>
                      </div>
                    </dl>
                  </section>
                );
              })}

              <Alert tone="info" title="No payment is taken" icon={ShieldCheck}>
                Payment processing is outside the scope of this prototype. Orders are raised on
                invoice terms and each supplier confirms them from their own dashboard.
              </Alert>

              <div className="flex flex-wrap justify-between gap-3">
                <Button variant="secondary" icon={ArrowLeft} onClick={() => setStep('shipping')}>
                  Back
                </Button>
                <Button size="lg" loading={submitting} onClick={placeOrder} iconRight={ArrowRight}>
                  Place {cart.groups.length > 1 ? `${cart.groups.length} orders` : 'order'}
                </Button>
              </div>
            </div>
          )}
        </div>

        {/* ---------------------------------------------------------- summary */}
        <aside className="lg:sticky lg:top-24 lg:self-start">
          <div className="rounded-xl border border-sand-200 bg-white p-5 shadow-card">
            <h2 className="font-display text-lg font-semibold">Summary</h2>

            <dl className="mt-4 space-y-2.5 border-b border-sand-200 pb-4 text-sm">
              <div className="flex justify-between gap-3">
                <dt className="text-ink-muted">
                  {cart.lineCount} line{cart.lineCount === 1 ? '' : 's'}
                </dt>
                <dd className="font-medium tabular-nums">{money(cart.subtotal)}</dd>
              </div>
              <div className="flex justify-between gap-3">
                <dt className="text-ink-muted">Freight</dt>
                <dd className="font-medium tabular-nums">{money(cart.shippingFee)}</dd>
              </div>
              <div className="flex justify-between gap-3">
                <dt className="text-ink-muted">GST (5%)</dt>
                <dd className="font-medium tabular-nums">{money(cart.tax)}</dd>
              </div>
            </dl>

            <div className="flex items-baseline justify-between gap-3 py-4">
              <span className="text-sm font-semibold">Total</span>
              <span className="font-display text-2xl font-semibold tabular-nums">
                {money(cart.total)}
              </span>
            </div>

            <ul className="space-y-2.5 border-t border-sand-200 pt-4 text-xs text-ink-muted">
              <li className="flex items-center gap-2">
                <Truck className="h-3.5 w-3.5 shrink-0" aria-hidden />
                Expected despatch within {maxLeadTime + 3} days
              </li>
              <li className="flex items-center gap-2">
                <FileText className="h-3.5 w-3.5 shrink-0" aria-hidden />
                Invoice terms · no card required
              </li>
              <li className="flex items-center gap-2">
                <ClipboardCheck className="h-3.5 w-3.5 shrink-0" aria-hidden />
                Split into {cart.groups.length} supplier order
                {cart.groups.length === 1 ? '' : 's'}
              </li>
            </ul>
          </div>
        </aside>
      </div>
    </Container>
  );
}
