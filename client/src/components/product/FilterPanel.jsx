import { useState } from 'react';
import { ChevronDown, RotateCcw, ShieldCheck, X } from 'lucide-react';
import { cn } from '../../lib/cn';
import { money, number } from '../../lib/format';
import { GSM_BANDS, PRICE_BANDS } from '../../lib/constants';
import { useMeta } from '../../context/MetaContext';
import { Button } from '../ui/Button';
import { Checkbox, Input } from '../ui/Input';

/** Collapsible filter group. Sections a buyer uses most start open. */
function Group({ title, children, defaultOpen = true, count }) {
  const [open, setOpen] = useState(defaultOpen);

  return (
    <div className="border-b border-sand-200 py-4 first:pt-0 last:border-0">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
        className="flex w-full items-center justify-between gap-2 text-left"
      >
        <span className="flex items-center gap-2 text-sm font-semibold text-ink">
          {title}
          {count > 0 && (
            <span className="grid h-5 min-w-5 place-items-center rounded-full bg-brand-600 px-1 text-2xs font-bold text-white">
              {count}
            </span>
          )}
        </span>
        <ChevronDown
          className={cn('h-4 w-4 shrink-0 text-ink-muted transition-transform', open && 'rotate-180')}
          aria-hidden
        />
      </button>
      {open && <div className="mt-3.5">{children}</div>}
    </div>
  );
}

/** Toggles a value inside a comma-list filter. */
const toggle = (list = [], value) =>
  list.includes(value) ? list.filter((v) => v !== value) : [...list, value];

/**
 * Marketplace filters.
 *
 * Facet counts come from the API and are computed against the *other* active
 * filters, so a buyer can always see how many results widening a choice would
 * return rather than clicking into an empty grid.
 */
export function FilterPanel({ filters, facets, onChange, onReset, activeCount, className }) {
  const { categories, fabricTypes, certifications } = useMeta();

  const categoryCounts = new Map((facets?.categories ?? []).map((c) => [c.value, c.count]));
  const fabricCounts = new Map((facets?.fabricTypes ?? []).map((f) => [f.value, f.count]));
  const facetColors = facets?.colors ?? [];

  const set = (patch) => onChange({ ...patch, page: 1 });

  const priceActive = (band) =>
    (band.minPrice ?? '') === (filters.minPrice ?? '') &&
    (band.maxPrice ?? '') === (filters.maxPrice ?? '');

  const gsmActive = (band) =>
    (band.minGsm ?? '') === (filters.minGsm ?? '') && (band.maxGsm ?? '') === (filters.maxGsm ?? '');

  return (
    <div className={cn('flex flex-col', className)}>
      <div className="flex items-center justify-between gap-2 pb-4">
        <h2 className="font-display text-lg font-semibold">Filters</h2>
        {activeCount > 0 && (
          <Button variant="link" size="xs" icon={RotateCcw} onClick={onReset}>
            Clear all
          </Button>
        )}
      </div>

      <Group title="Availability">
        <div className="space-y-2.5">
          <Checkbox
            label="In stock now"
            description="Hide fabrics awaiting production"
            checked={filters.inStock === 'true'}
            onChange={(e) => set({ inStock: e.target.checked ? 'true' : undefined })}
          />
          <Checkbox
            label="Featured only"
            checked={filters.featured === 'true'}
            onChange={(e) => set({ featured: e.target.checked ? 'true' : undefined })}
          />
        </div>
      </Group>

      <Group title="Category" count={filters.category?.length}>
        <ul className="space-y-2">
          {categories.map((category) => {
            const count = categoryCounts.get(category.slug);
            const checked = filters.category?.includes(category.slug) ?? false;
            return (
              <li key={category.slug} className="flex items-center justify-between gap-2">
                <Checkbox
                  label={category.name}
                  checked={checked}
                  onChange={() => set({ category: toggle(filters.category, category.slug) })}
                />
                {count !== undefined && (
                  <span className="shrink-0 text-2xs tabular-nums text-ink-muted">{number(count)}</span>
                )}
              </li>
            );
          })}
        </ul>
      </Group>

      <Group title="Price per unit" count={filters.minPrice || filters.maxPrice ? 1 : 0}>
        <div className="flex flex-wrap gap-1.5">
          {PRICE_BANDS.map((band) => (
            <button
              key={band.label}
              type="button"
              onClick={() =>
                set(
                  priceActive(band)
                    ? { minPrice: undefined, maxPrice: undefined }
                    : { minPrice: band.minPrice, maxPrice: band.maxPrice }
                )
              }
              className={cn(
                'rounded-lg border px-2.5 py-1.5 text-xs font-medium transition-colors',
                priceActive(band)
                  ? 'border-brand-600 bg-brand-600 text-white'
                  : 'border-sand-300 bg-white text-ink-soft hover:border-brand-300 hover:text-brand-700'
              )}
            >
              {band.label}
            </button>
          ))}
        </div>

        <div className="mt-3 flex items-center gap-2">
          <Input
            type="number"
            min={0}
            placeholder="Min"
            aria-label="Minimum price"
            value={filters.minPrice ?? ''}
            onChange={(e) => set({ minPrice: e.target.value || undefined })}
            className="h-9 text-xs"
          />
          <span className="text-xs text-ink-muted">to</span>
          <Input
            type="number"
            min={0}
            placeholder="Max"
            aria-label="Maximum price"
            value={filters.maxPrice ?? ''}
            onChange={(e) => set({ maxPrice: e.target.value || undefined })}
            className="h-9 text-xs"
          />
        </div>

        {facets?.priceRange && (
          <p className="hint">
            Catalogue range {money(facets.priceRange.min)} – {money(facets.priceRange.max)}
          </p>
        )}
      </Group>

      <Group title="Fabric weight (GSM)" count={filters.minGsm || filters.maxGsm ? 1 : 0}>
        <div className="space-y-1.5">
          {GSM_BANDS.map((band) => (
            <button
              key={band.label}
              type="button"
              onClick={() =>
                set(
                  gsmActive(band)
                    ? { minGsm: undefined, maxGsm: undefined }
                    : { minGsm: band.minGsm, maxGsm: band.maxGsm }
                )
              }
              className={cn(
                'block w-full rounded-lg border px-3 py-2 text-left text-xs font-medium transition-colors',
                gsmActive(band)
                  ? 'border-brand-600 bg-brand-50 text-brand-700'
                  : 'border-sand-300 bg-white text-ink-soft hover:border-brand-300'
              )}
            >
              {band.label}
            </button>
          ))}
        </div>
      </Group>

      <Group title="Fabric type" count={filters.fabricType?.length} defaultOpen={false}>
        <ul className="max-h-56 space-y-2 overflow-y-auto pr-1 scroll-slim">
          {fabricTypes.map((type) => {
            const count = fabricCounts.get(type);
            return (
              <li key={type} className="flex items-center justify-between gap-2">
                <Checkbox
                  label={type}
                  checked={filters.fabricType?.includes(type) ?? false}
                  onChange={() => set({ fabricType: toggle(filters.fabricType, type) })}
                />
                {count !== undefined && (
                  <span className="shrink-0 text-2xs tabular-nums text-ink-muted">{number(count)}</span>
                )}
              </li>
            );
          })}
        </ul>
      </Group>

      {facetColors.length > 0 && (
        <Group title="Colour" count={filters.color?.length} defaultOpen={false}>
          <div className="flex flex-wrap gap-1.5">
            {facetColors.map((color) => {
              const active = filters.color?.includes(color.value) ?? false;
              return (
                <button
                  key={color.value}
                  type="button"
                  onClick={() => set({ color: toggle(filters.color, color.value) })}
                  title={`${color.value} (${color.count})`}
                  aria-pressed={active}
                  className={cn(
                    'flex items-center gap-1.5 rounded-lg border py-1 pl-1 pr-2 text-xs transition-colors',
                    active
                      ? 'border-brand-600 bg-brand-50 text-brand-700'
                      : 'border-sand-300 bg-white text-ink-soft hover:border-brand-300'
                  )}
                >
                  <span
                    aria-hidden
                    className="h-4 w-4 rounded ring-1 ring-inset ring-ink/15"
                    style={{ backgroundColor: color.hex || '#ccc' }}
                  />
                  <span className="max-w-[6.5rem] truncate">{color.value}</span>
                </button>
              );
            })}
          </div>
        </Group>
      )}

      <Group title="Certification" count={filters.certification?.length} defaultOpen={false}>
        <ul className="space-y-2">
          {certifications.map((cert) => (
            <li key={cert}>
              <Checkbox
                label={cert}
                checked={filters.certification?.includes(cert) ?? false}
                onChange={() => set({ certification: toggle(filters.certification, cert) })}
              />
            </li>
          ))}
        </ul>
      </Group>

      <Group title="Minimum order" count={filters.maxMoq ? 1 : 0} defaultOpen={false}>
        <p className="mb-2.5 text-xs text-ink-muted">
          Show only fabrics whose MOQ is at or below your order size.
        </p>
        <div className="flex flex-wrap gap-1.5">
          {[50, 100, 200, 500].map((value) => (
            <button
              key={value}
              type="button"
              onClick={() => set({ maxMoq: Number(filters.maxMoq) === value ? undefined : value })}
              className={cn(
                'rounded-lg border px-2.5 py-1.5 text-xs font-medium transition-colors',
                Number(filters.maxMoq) === value
                  ? 'border-brand-600 bg-brand-600 text-white'
                  : 'border-sand-300 bg-white text-ink-soft hover:border-brand-300'
              )}
            >
              ≤ {value}
            </button>
          ))}
        </div>
      </Group>
    </div>
  );
}

/**
 * Removable summary of what's currently filtered. Sits above the grid so the
 * active state is visible even when the sidebar is collapsed on mobile.
 */
export function ActiveFilterChips({ filters, onChange, onReset, className }) {
  const { categoryName } = useMeta();
  const chips = [];

  const drop = (key, value) => () =>
    onChange({
      [key]: Array.isArray(filters[key]) ? filters[key].filter((v) => v !== value) : undefined,
      page: 1,
    });

  filters.category?.forEach((c) =>
    chips.push({ key: `cat-${c}`, label: categoryName(c), onRemove: drop('category', c) })
  );
  filters.fabricType?.forEach((f) =>
    chips.push({ key: `fab-${f}`, label: f, onRemove: drop('fabricType', f) })
  );
  filters.color?.forEach((c) =>
    chips.push({ key: `col-${c}`, label: c, onRemove: drop('color', c) })
  );
  filters.certification?.forEach((c) =>
    chips.push({ key: `cert-${c}`, label: c, icon: ShieldCheck, onRemove: drop('certification', c) })
  );

  if (filters.minPrice || filters.maxPrice) {
    chips.push({
      key: 'price',
      label: `${filters.minPrice ? money(filters.minPrice) : 'Any'} – ${
        filters.maxPrice ? money(filters.maxPrice) : 'Any'
      }`,
      onRemove: () => onChange({ minPrice: undefined, maxPrice: undefined, page: 1 }),
    });
  }

  if (filters.minGsm || filters.maxGsm) {
    chips.push({
      key: 'gsm',
      label: `${filters.minGsm ?? 0}–${filters.maxGsm ?? '∞'} GSM`,
      onRemove: () => onChange({ minGsm: undefined, maxGsm: undefined, page: 1 }),
    });
  }

  if (filters.maxMoq) {
    chips.push({
      key: 'moq',
      label: `MOQ ≤ ${number(filters.maxMoq)}`,
      onRemove: () => onChange({ maxMoq: undefined, page: 1 }),
    });
  }

  if (filters.inStock === 'true') {
    chips.push({
      key: 'stock',
      label: 'In stock',
      onRemove: () => onChange({ inStock: undefined, page: 1 }),
    });
  }

  if (filters.featured === 'true') {
    chips.push({
      key: 'featured',
      label: 'Featured',
      onRemove: () => onChange({ featured: undefined, page: 1 }),
    });
  }

  if (filters.q) {
    chips.push({
      key: 'q',
      label: `“${filters.q}”`,
      onRemove: () => onChange({ q: undefined, page: 1 }),
    });
  }

  if (!chips.length) return null;

  return (
    <div className={cn('flex flex-wrap items-center gap-2', className)}>
      {chips.map((chip) => (
        <button
          key={chip.key}
          type="button"
          onClick={chip.onRemove}
          className="group inline-flex items-center gap-1.5 rounded-full border border-sand-300 bg-white py-1 pl-2.5 pr-1.5 text-xs font-medium text-ink-soft transition-colors hover:border-danger-300 hover:text-danger-600"
        >
          {chip.icon && <chip.icon className="h-3 w-3" aria-hidden />}
          <span className="max-w-[10rem] truncate">{chip.label}</span>
          <X className="h-3 w-3 shrink-0 opacity-60 group-hover:opacity-100" aria-hidden />
          <span className="sr-only">Remove filter</span>
        </button>
      ))}
      {chips.length > 1 && (
        <button
          type="button"
          onClick={onReset}
          className="text-xs font-medium text-brand-600 underline-offset-4 hover:underline"
        >
          Clear all
        </button>
      )}
    </div>
  );
}

/** The "n filters applied" count used by the mobile filter trigger. */
export function countActiveFilters(filters = {}) {
  let count = 0;
  ['category', 'fabricType', 'color', 'certification', 'supplier'].forEach((key) => {
    count += filters[key]?.length ?? 0;
  });
  if (filters.minPrice || filters.maxPrice) count += 1;
  if (filters.minGsm || filters.maxGsm) count += 1;
  if (filters.maxMoq) count += 1;
  if (filters.inStock === 'true') count += 1;
  if (filters.featured === 'true') count += 1;
  return count;
}

export default FilterPanel;
