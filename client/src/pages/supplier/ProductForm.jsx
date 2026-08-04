import { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { ArrowLeft, Check, Eye, Plus, Save, Trash2, X } from 'lucide-react';
import toast from 'react-hot-toast';
import { cn } from '../../lib/cn';
import { endpoints } from '../../lib/api';
import { money, number, unitShort } from '../../lib/format';
import { useMeta } from '../../context/MetaContext';
import { Button } from '../../components/ui/Button';
import { Badge } from '../../components/ui/Badge';
import { Checkbox, Input, Select, Textarea } from '../../components/ui/Input';
import { Alert, ErrorState, PageLoader } from '../../components/ui/Feedback';
import { Container } from '../../components/ui/Misc';
import { ImageUploader } from '../../components/supplier/ImageUploader';

/** Sensible starting point for a new listing. */
const BLANK = {
  name: '',
  category: '',
  fabricType: '',
  shortDescription: '',
  description: '',
  images: [],
  colors: [],
  certifications: [],
  tags: [],
  specs: {
    composition: '',
    gsm: '',
    width: '',
    weave: '',
    finish: '',
    pattern: '',
    stretch: '',
    shrinkage: '',
    careInstructions: '',
    countryOfOrigin: 'India',
  },
  price: '',
  priceUnit: 'meter',
  compareAtPrice: '',
  bulkTiers: [],
  moq: 50,
  stock: 0,
  lowStockThreshold: 100,
  leadTimeDays: 10,
  status: 'available',
  featured: false,
};

/**
 * Create and edit a fabric listing.
 *
 * One form serves both cases — the route parameter decides. Numeric fields are
 * held as strings while editing so a partially-typed value doesn't get coerced to
 * NaN, then converted once on submit.
 */
export default function SupplierProductForm() {
  const { id } = useParams();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const meta = useMeta();

  const isEdit = Boolean(id);

  const [form, setForm] = useState(BLANK);
  const [error, setError] = useState(null);
  const [fieldErrors, setFieldErrors] = useState({});
  const [colorDraft, setColorDraft] = useState({ name: '', hex: '#cccccc' });
  const [tagDraft, setTagDraft] = useState('');

  const existing = useQuery({
    queryKey: ['supplier', 'product', id],
    queryFn: () => endpoints.supplier.product(id),
    enabled: isEdit,
  });

  /* Hydrate the form once the record arrives. */
  useEffect(() => {
    const product = existing.data?.data;
    if (!product) return;

    setForm({
      ...BLANK,
      ...product,
      fabricType: product.fabricType ?? '',
      shortDescription: product.shortDescription ?? '',
      description: product.description ?? '',
      compareAtPrice: product.compareAtPrice ?? '',
      images: product.images ?? [],
      colors: product.colors ?? [],
      certifications: product.certifications ?? [],
      tags: product.tags ?? [],
      bulkTiers: product.bulkTiers ?? [],
      specs: {
        ...BLANK.specs,
        ...(product.specs ?? {}),
        gsm: product.specs?.gsm ?? '',
        width: product.specs?.width ?? '',
        weave: product.specs?.weave ?? '',
      },
    });
  }, [existing.data]);

  const set = (key) => (event) => {
    const value = event?.target
      ? event.target.type === 'checkbox'
        ? event.target.checked
        : event.target.value
      : event;
    setForm((prev) => ({ ...prev, [key]: value }));
    setFieldErrors((prev) => ({ ...prev, [key]: undefined }));
    setError(null);
  };

  const setSpec = (key) => (event) => {
    const { value } = event.target;
    setForm((prev) => ({ ...prev, specs: { ...prev.specs, [key]: value } }));
  };

  const setValue = (key) => (value) => setForm((prev) => ({ ...prev, [key]: value }));

  /** Strips empty optional fields and coerces numerics for the API. */
  const payload = useMemo(() => {
    const specs = Object.fromEntries(
      Object.entries(form.specs)
        .filter(([, value]) => value !== '' && value !== null && value !== undefined)
        .map(([key, value]) =>
          key === 'gsm' || key === 'width' ? [key, Number(value)] : [key, value]
        )
    );

    return {
      name: form.name.trim(),
      category: form.category,
      ...(form.fabricType ? { fabricType: form.fabricType } : {}),
      ...(form.shortDescription ? { shortDescription: form.shortDescription.trim() } : {}),
      ...(form.description ? { description: form.description.trim() } : {}),
      images: form.images,
      colors: form.colors,
      ...(Object.keys(specs).length ? { specs } : {}),
      certifications: form.certifications,
      tags: form.tags,
      price: Number(form.price),
      priceUnit: form.priceUnit,
      ...(form.compareAtPrice ? { compareAtPrice: Number(form.compareAtPrice) } : {}),
      bulkTiers: form.bulkTiers
        .filter((tier) => tier.minQty && tier.price)
        .map((tier) => ({ minQty: Number(tier.minQty), price: Number(tier.price) })),
      moq: Number(form.moq) || 1,
      stock: Number(form.stock) || 0,
      lowStockThreshold: Number(form.lowStockThreshold) || 0,
      leadTimeDays: Number(form.leadTimeDays) || 0,
      status: form.status,
      featured: Boolean(form.featured),
    };
  }, [form]);

  const save = useMutation({
    mutationFn: () =>
      isEdit
        ? endpoints.supplier.updateProduct(id, payload)
        : endpoints.supplier.createProduct(payload),
    onSuccess: (res) => {
      toast.success(res.message ?? 'Saved');
      queryClient.invalidateQueries({ queryKey: ['supplier'] });
      queryClient.invalidateQueries({ queryKey: ['products'] });
      navigate('/supplier/products');
    },
    onError: (err) => {
      setError(err.message);
      setFieldErrors(err.fieldErrors ?? {});
      window.scrollTo({ top: 0, behavior: 'smooth' });
    },
  });

  const submit = (event) => {
    event.preventDefault();
    setError(null);

    const errors = {};
    if (payload.name.length < 3) errors.name = 'Give the fabric a descriptive name';
    if (!payload.category) errors.category = 'Pick a category';
    if (!(payload.price > 0)) errors.price = 'Price must be greater than zero';
    if (payload.status === 'available' && payload.stock <= 0) {
      errors.stock = 'Add stock, or save this as a draft / out of stock';
    }

    if (Object.keys(errors).length) {
      setFieldErrors(errors);
      setError('Please fix the highlighted fields.');
      window.scrollTo({ top: 0, behavior: 'smooth' });
      return;
    }

    save.mutate();
  };

  const addColor = () => {
    const name = colorDraft.name.trim();
    if (!name) return;
    if (form.colors.some((c) => c.name.toLowerCase() === name.toLowerCase())) {
      toast.error('That colour is already listed');
      return;
    }
    setValue('colors')([...form.colors, { name, hex: colorDraft.hex, inStock: true }]);
    setColorDraft({ name: '', hex: '#cccccc' });
  };

  const addTag = () => {
    const tag = tagDraft.trim().toLowerCase();
    if (!tag || form.tags.includes(tag)) {
      setTagDraft('');
      return;
    }
    setValue('tags')([...form.tags, tag]);
    setTagDraft('');
  };

  if (isEdit && existing.isLoading) return <PageLoader label="Loading fabric" />;

  if (isEdit && existing.isError) {
    return (
      <Container className="py-16">
        <ErrorState error={existing.error} title="Product not found in your catalogue" />
        <div className="mt-6 text-center">
          <Button variant="secondary" to="/supplier/products">
            Back to inventory
          </Button>
        </div>
      </Container>
    );
  }

  return (
    <Container className="py-8 lg:py-10">
      <Link
        to="/supplier/products"
        className="mb-5 inline-flex items-center gap-1.5 text-sm text-ink-muted transition-colors hover:text-brand-600"
      >
        <ArrowLeft className="h-3.5 w-3.5" aria-hidden />
        Back to inventory
      </Link>

      <header className="mb-7 flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="eyebrow mb-1.5">{isEdit ? 'Edit listing' : 'New listing'}</p>
          <h1 className="font-display text-2xl font-semibold tracking-tight sm:text-3xl">
            {isEdit ? form.name || 'Edit fabric' : 'Add a fabric'}
          </h1>
          <p className="mt-2 max-w-2xl text-sm text-ink-muted">
            Buyers filter on weight, width, certification and MOQ — the more of the specification you
            fill in, the more searches your fabric appears in.
          </p>
        </div>

        {isEdit && existing.data?.data?.slug && (
          <Button
            variant="secondary"
            size="sm"
            icon={Eye}
            to={`/product/${existing.data.data.slug}`}
          >
            View public page
          </Button>
        )}
      </header>

      <form onSubmit={submit} className="grid gap-6 lg:grid-cols-[1fr_20rem]" noValidate>
        <div className="min-w-0 space-y-6">
          {error && <Alert tone="danger">{error}</Alert>}

          {/* Basics */}
          <section className="rounded-xl border border-sand-200 bg-white p-5 sm:p-6">
            <h2 className="mb-4 font-display text-base font-semibold">The basics</h2>

            <div className="space-y-4">
              <Input
                label="Fabric name"
                required
                placeholder="Organic Cotton Poplin 120 GSM"
                value={form.name}
                onChange={set('name')}
                error={fieldErrors.name}
                hint="Include the weight or construction — it's what buyers search for."
              />

              <div className="grid gap-4 sm:grid-cols-2">
                <Select
                  label="Category"
                  required
                  placeholder="Select a category"
                  options={meta.categories.map((c) => ({ value: c.slug, label: c.name }))}
                  value={form.category}
                  onChange={set('category')}
                  error={fieldErrors.category}
                />
                <Select
                  label="Fabric type"
                  placeholder="Select a type"
                  options={meta.fabricTypes}
                  value={form.fabricType}
                  onChange={set('fabricType')}
                />
              </div>

              <Input
                label="One-line summary"
                placeholder="Crisp GOTS-certified poplin for shirting"
                value={form.shortDescription}
                onChange={set('shortDescription')}
                maxLength={300}
                hint="Shown under the name on the product page."
              />

              <Textarea
                label="Full description"
                rows={5}
                placeholder="Construction, handle, what it's used for, shade consistency, anything a buyer would ask on a call…"
                value={form.description}
                onChange={set('description')}
                maxLength={5000}
              />
            </div>
          </section>

          {/* Images */}
          <section className="rounded-xl border border-sand-200 bg-white p-5 sm:p-6">
            <ImageUploader
              images={form.images}
              onChange={setValue('images')}
              disabled={save.isPending}
            />
          </section>

          {/* Specification */}
          <section className="rounded-xl border border-sand-200 bg-white p-5 sm:p-6">
            <h2 className="mb-1 font-display text-base font-semibold">Specification</h2>
            <p className="mb-4 text-sm text-ink-muted">
              GSM and width power the marketplace filters — fill them in if you can.
            </p>

            <div className="space-y-4">
              <Input
                label="Composition"
                placeholder="100% Organic Cotton"
                value={form.specs.composition}
                onChange={setSpec('composition')}
              />

              <div className="grid gap-4 sm:grid-cols-3">
                <Input
                  label="Weight"
                  type="number"
                  min={0}
                  max={3000}
                  suffix="GSM"
                  placeholder="120"
                  value={form.specs.gsm}
                  onChange={setSpec('gsm')}
                />
                <Input
                  label="Width"
                  type="number"
                  min={0}
                  max={200}
                  suffix="inch"
                  placeholder="58"
                  value={form.specs.width}
                  onChange={setSpec('width')}
                />
                <Select
                  label="Weave"
                  placeholder="Select"
                  options={meta.weaves}
                  value={form.specs.weave}
                  onChange={setSpec('weave')}
                />
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <Select
                  label="Finish"
                  placeholder="Select a finish"
                  options={meta.finishes}
                  value={form.specs.finish}
                  onChange={setSpec('finish')}
                />
                <Input
                  label="Pattern"
                  placeholder="Solid, stripe, check…"
                  value={form.specs.pattern}
                  onChange={setSpec('pattern')}
                />
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <Input
                  label="Stretch"
                  placeholder="None, 2-way, 4-way…"
                  value={form.specs.stretch}
                  onChange={setSpec('stretch')}
                />
                <Input
                  label="Shrinkage"
                  placeholder="2-3% warp"
                  value={form.specs.shrinkage}
                  onChange={setSpec('shrinkage')}
                />
              </div>

              <Input
                label="Care instructions"
                placeholder="Machine wash 30°C, warm iron"
                value={form.specs.careInstructions}
                onChange={setSpec('careInstructions')}
              />

              <Input
                label="Country of origin"
                value={form.specs.countryOfOrigin}
                onChange={setSpec('countryOfOrigin')}
              />
            </div>
          </section>

          {/* Colours */}
          <section className="rounded-xl border border-sand-200 bg-white p-5 sm:p-6">
            <h2 className="mb-1 font-display text-base font-semibold">Available colours</h2>
            <p className="mb-4 text-sm text-ink-muted">
              Buyers filter by shade, and can flag a colour as temporarily unavailable.
            </p>

            {form.colors.length > 0 && (
              <ul className="mb-4 space-y-2">
                {form.colors.map((color, index) => (
                  <li
                    key={color.name}
                    className="flex items-center gap-3 rounded-lg border border-sand-200 p-2.5"
                  >
                    <span
                      aria-hidden
                      className="h-7 w-7 shrink-0 rounded-md ring-1 ring-inset ring-ink/15"
                      style={{ backgroundColor: color.hex || '#ccc' }}
                    />
                    <span className="min-w-0 flex-1 truncate text-sm font-medium">{color.name}</span>
                    <span className="shrink-0 font-mono text-2xs text-ink-muted">{color.hex}</span>

                    <Checkbox
                      label="In stock"
                      checked={color.inStock !== false}
                      onChange={(e) => {
                        const next = [...form.colors];
                        next[index] = { ...color, inStock: e.target.checked };
                        setValue('colors')(next);
                      }}
                      className="shrink-0"
                    />

                    <button
                      type="button"
                      onClick={() => setValue('colors')(form.colors.filter((_, i) => i !== index))}
                      aria-label={`Remove ${color.name}`}
                      className="grid h-7 w-7 shrink-0 place-items-center rounded-lg text-ink-muted transition-colors hover:bg-danger-50 hover:text-danger-600"
                    >
                      <X className="h-3.5 w-3.5" aria-hidden />
                    </button>
                  </li>
                ))}
              </ul>
            )}

            <div className="flex flex-wrap items-end gap-2">
              <Input
                label="Colour name"
                placeholder="Optic White"
                value={colorDraft.name}
                onChange={(e) => setColorDraft((prev) => ({ ...prev, name: e.target.value }))}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault();
                    addColor();
                  }
                }}
                containerClassName="min-w-[12rem] flex-1"
              />
              <div>
                <label htmlFor="color-hex" className="field-label">
                  Shade
                </label>
                <input
                  id="color-hex"
                  type="color"
                  value={colorDraft.hex}
                  onChange={(e) => setColorDraft((prev) => ({ ...prev, hex: e.target.value }))}
                  className="h-11 w-16 cursor-pointer rounded-xl border border-sand-300 bg-white p-1"
                />
              </div>
              <Button type="button" variant="secondary" icon={Plus} onClick={addColor}>
                Add colour
              </Button>
            </div>
          </section>

          {/* Certifications and tags */}
          <section className="rounded-xl border border-sand-200 bg-white p-5 sm:p-6">
            <h2 className="mb-4 font-display text-base font-semibold">Certifications & tags</h2>

            <div>
              <p className="field-label">Certifications</p>
              <div className="flex flex-wrap gap-1.5">
                {meta.certifications.map((cert) => {
                  const active = form.certifications.includes(cert);
                  return (
                    <button
                      key={cert}
                      type="button"
                      onClick={() =>
                        setValue('certifications')(
                          active
                            ? form.certifications.filter((c) => c !== cert)
                            : [...form.certifications, cert]
                        )
                      }
                      aria-pressed={active}
                      className={cn(
                        'rounded-lg border px-3 py-1.5 text-xs font-medium transition-colors',
                        active
                          ? 'border-success-500 bg-success-50 text-success-700'
                          : 'border-sand-300 bg-white text-ink-soft hover:border-success-300'
                      )}
                    >
                      {active && <Check className="mr-1 inline h-3 w-3" aria-hidden />}
                      {cert}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="mt-5">
              <p className="field-label">Search tags</p>
              {form.tags.length > 0 && (
                <ul className="mb-2.5 flex flex-wrap gap-1.5">
                  {form.tags.map((tag) => (
                    <li key={tag}>
                      <button
                        type="button"
                        onClick={() => setValue('tags')(form.tags.filter((t) => t !== tag))}
                        className="group inline-flex items-center gap-1.5 rounded-full bg-sand-200 py-1 pl-2.5 pr-1.5 text-xs font-medium text-ink-soft transition-colors hover:bg-danger-100 hover:text-danger-700"
                      >
                        {tag}
                        <X className="h-3 w-3 opacity-60 group-hover:opacity-100" aria-hidden />
                      </button>
                    </li>
                  ))}
                </ul>
              )}
              <div className="flex items-end gap-2">
                <Input
                  placeholder="shirting, breathable, summer…"
                  aria-label="Add a tag"
                  value={tagDraft}
                  onChange={(e) => setTagDraft(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ',') {
                      e.preventDefault();
                      addTag();
                    }
                  }}
                />
                <Button type="button" variant="secondary" onClick={addTag}>
                  Add
                </Button>
              </div>
              <p className="hint">Extra words buyers might search for. Press Enter after each.</p>
            </div>
          </section>
        </div>

        {/* ------------------------------------------------------ commercial side */}
        <aside className="space-y-5 lg:sticky lg:top-24 lg:self-start">
          <section className="rounded-xl border border-sand-200 bg-white p-5">
            <h2 className="mb-4 font-display text-base font-semibold">Pricing</h2>

            <div className="space-y-4">
              <div className="grid grid-cols-2 gap-3">
                <Input
                  label="Price"
                  required
                  type="number"
                  min={0}
                  step="0.01"
                  placeholder="212"
                  value={form.price}
                  onChange={set('price')}
                  error={fieldErrors.price}
                />
                <Select
                  label="Per"
                  options={meta.priceUnits}
                  value={form.priceUnit}
                  onChange={set('priceUnit')}
                />
              </div>

              <Input
                label="Was price"
                type="number"
                min={0}
                placeholder="245"
                value={form.compareAtPrice}
                onChange={set('compareAtPrice')}
                hint="Optional — shows a struck-through comparison."
              />
            </div>

            {/* Bulk tiers */}
            <div className="mt-5 border-t border-sand-200 pt-4">
              <div className="mb-2.5 flex items-center justify-between gap-2">
                <p className="field-label mb-0">Volume pricing</p>
                <Button
                  type="button"
                  variant="ghost"
                  size="xs"
                  icon={Plus}
                  disabled={form.bulkTiers.length >= 5}
                  onClick={() =>
                    setValue('bulkTiers')([...form.bulkTiers, { minQty: '', price: '' }])
                  }
                >
                  Add tier
                </Button>
              </div>

              {form.bulkTiers.length === 0 ? (
                <p className="text-xs text-ink-muted">
                  No volume breaks. Add one to reward larger orders.
                </p>
              ) : (
                <ul className="space-y-2">
                  {form.bulkTiers.map((tier, index) => (
                    <li key={index} className="flex items-center gap-2">
                      <input
                        type="number"
                        min={1}
                        placeholder="Qty"
                        aria-label={`Tier ${index + 1} minimum quantity`}
                        value={tier.minQty}
                        onChange={(e) => {
                          const next = [...form.bulkTiers];
                          next[index] = { ...tier, minQty: e.target.value };
                          setValue('bulkTiers')(next);
                        }}
                        className="h-9 min-w-0 flex-1 rounded-lg border border-sand-300 px-2.5 text-sm tabular-nums outline-none focus:border-brand-500"
                      />
                      <span className="shrink-0 text-xs text-ink-muted">+ at</span>
                      <input
                        type="number"
                        min={0}
                        placeholder="Rate"
                        aria-label={`Tier ${index + 1} price`}
                        value={tier.price}
                        onChange={(e) => {
                          const next = [...form.bulkTiers];
                          next[index] = { ...tier, price: e.target.value };
                          setValue('bulkTiers')(next);
                        }}
                        className="h-9 min-w-0 flex-1 rounded-lg border border-sand-300 px-2.5 text-sm tabular-nums outline-none focus:border-brand-500"
                      />
                      <button
                        type="button"
                        onClick={() =>
                          setValue('bulkTiers')(form.bulkTiers.filter((_, i) => i !== index))
                        }
                        aria-label={`Remove tier ${index + 1}`}
                        className="grid h-9 w-9 shrink-0 place-items-center rounded-lg text-ink-muted transition-colors hover:bg-danger-50 hover:text-danger-600"
                      >
                        <Trash2 className="h-3.5 w-3.5" aria-hidden />
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </section>

          {/* Stock */}
          <section className="rounded-xl border border-sand-200 bg-white p-5">
            <h2 className="mb-4 font-display text-base font-semibold">Stock & terms</h2>

            <div className="space-y-4">
              <Input
                label="Stock on hand"
                type="number"
                min={0}
                suffix={unitShort(form.priceUnit)}
                value={form.stock}
                onChange={set('stock')}
                error={fieldErrors.stock}
              />
              <Input
                label="Minimum order"
                type="number"
                min={1}
                suffix={unitShort(form.priceUnit)}
                value={form.moq}
                onChange={set('moq')}
                error={fieldErrors.moq}
              />
              <Input
                label="Low-stock alert at"
                type="number"
                min={0}
                suffix={unitShort(form.priceUnit)}
                value={form.lowStockThreshold}
                onChange={set('lowStockThreshold')}
                hint="You'll be alerted on your dashboard at or below this."
              />
              <Input
                label="Lead time"
                type="number"
                min={0}
                max={365}
                suffix="days"
                value={form.leadTimeDays}
                onChange={set('leadTimeDays')}
              />
            </div>
          </section>

          {/* Visibility */}
          <section className="rounded-xl border border-sand-200 bg-white p-5">
            <h2 className="mb-4 font-display text-base font-semibold">Visibility</h2>

            <Select
              label="Listing status"
              options={[
                { value: 'available', label: 'Available — buyable now' },
                { value: 'out_of_stock', label: 'Out of stock — visible, not buyable' },
                { value: 'draft', label: 'Draft — hidden from buyers' },
              ]}
              value={form.status}
              onChange={set('status')}
            />

            <Checkbox
              label="Highlight as featured"
              description="Featured fabrics appear on the marketplace home page."
              checked={form.featured}
              onChange={set('featured')}
              className="mt-4"
            />

            {/* Live preview of the commercial terms */}
            <dl className="mt-5 space-y-2 border-t border-sand-200 pt-4 text-xs">
              <div className="flex justify-between gap-3">
                <dt className="text-ink-muted">Buyers pay</dt>
                <dd className="font-semibold tabular-nums">
                  {form.price ? `${money(form.price)}/${unitShort(form.priceUnit)}` : '—'}
                </dd>
              </div>
              <div className="flex justify-between gap-3">
                <dt className="text-ink-muted">Smallest order</dt>
                <dd className="font-semibold tabular-nums">
                  {form.price && form.moq
                    ? money(Number(form.price) * Number(form.moq))
                    : '—'}
                </dd>
              </div>
              <div className="flex justify-between gap-3">
                <dt className="text-ink-muted">Stock value</dt>
                <dd className="font-semibold tabular-nums">
                  {form.price && form.stock
                    ? money(Number(form.price) * Number(form.stock))
                    : '—'}
                </dd>
              </div>
              {form.bulkTiers.filter((t) => t.minQty && t.price).length > 0 && (
                <div className="flex justify-between gap-3">
                  <dt className="text-ink-muted">Best rate</dt>
                  <dd className="font-semibold tabular-nums text-success-600">
                    {money(
                      Math.min(
                        ...form.bulkTiers.filter((t) => t.price).map((t) => Number(t.price))
                      )
                    )}
                  </dd>
                </div>
              )}
            </dl>
          </section>

          <div className="space-y-2.5">
            <Button
              type="submit"
              size="lg"
              icon={Save}
              loading={save.isPending}
              className="w-full"
            >
              {isEdit ? 'Save changes' : 'Publish fabric'}
            </Button>
            <Button
              type="button"
              variant="secondary"
              className="w-full"
              onClick={() => navigate('/supplier/products')}
              disabled={save.isPending}
            >
              Cancel
            </Button>
          </div>

          {form.status === 'draft' && (
            <Badge tone="neutral" className="w-full justify-center">
              Saved as draft — buyers won’t see this
            </Badge>
          )}
        </aside>
      </form>
    </Container>
  );
}
