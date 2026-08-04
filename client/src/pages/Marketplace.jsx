import { useCallback, useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import {
  GitCompare,
  LayoutGrid,
  List,
  PackageSearch,
  SlidersHorizontal,
  Sparkles,
  X,
} from 'lucide-react';
import { cn } from '../lib/cn';
import { endpoints } from '../lib/api';
import { number, pluralise } from '../lib/format';
import { SORT_OPTIONS } from '../lib/constants';
import { useMeta } from '../context/MetaContext';
import { Button } from '../components/ui/Button';
import { Badge } from '../components/ui/Badge';
import { Select } from '../components/ui/Input';
import { Container, Pagination } from '../components/ui/Misc';
import { EmptyState, ErrorState } from '../components/ui/Feedback';
import { Modal } from '../components/ui/Modal';
import { ProductCard, ProductCardSkeleton } from '../components/product/ProductCard';
import { SearchBar } from '../components/product/SearchBar';
import {
  ActiveFilterChips,
  FilterPanel,
  countActiveFilters,
} from '../components/product/FilterPanel';
import { CompareTray } from '../components/product/CompareTray';

/** Filter keys that hold comma-separated lists in the URL. */
const LIST_KEYS = ['category', 'fabricType', 'color', 'certification', 'supplier'];
const SCALAR_KEYS = [
  'q',
  'ask',
  'minPrice',
  'maxPrice',
  'minGsm',
  'maxGsm',
  'maxMoq',
  'inStock',
  'featured',
  'sort',
  'page',
  'limit',
];

/** URL search params are the single source of truth, so any view is shareable. */
function parseFilters(params) {
  const filters = {};
  LIST_KEYS.forEach((key) => {
    const raw = params.get(key);
    if (raw) filters[key] = raw.split(',').filter(Boolean);
  });
  SCALAR_KEYS.forEach((key) => {
    const raw = params.get(key);
    if (raw) filters[key] = raw;
  });
  return filters;
}

function toParams(filters) {
  const params = new URLSearchParams();
  Object.entries(filters).forEach(([key, value]) => {
    if (value === undefined || value === null || value === '') return;
    if (Array.isArray(value)) {
      if (value.length) params.set(key, value.join(','));
    } else {
      params.set(key, String(value));
    }
  });
  return params;
}

export default function Marketplace() {
  const [searchParams, setSearchParams] = useSearchParams();
  const { categoryName } = useMeta();

  const filters = useMemo(() => parseFilters(searchParams), [searchParams]);
  const page = Number(filters.page) || 1;
  const activeCount = countActiveFilters(filters);

  const [mobileFiltersOpen, setMobileFiltersOpen] = useState(false);
  const [layout, setLayout] = useState('grid');
  const [compareList, setCompareList] = useState([]);

  /** The natural-language phrase, present only when arriving via "Ask". */
  const askQuery = filters.ask;

  /* ---------------------------------------------------------------- queries */

  /**
   * Natural-language search runs when the buyer asked a question. It returns both
   * products and the structured filters it inferred, which are then offered as
   * normal, editable filters — the assistant seeds the grid, it never replaces it.
   */
  const aiSearch = useQuery({
    queryKey: ['ai', 'search', askQuery],
    queryFn: () => endpoints.ai.search({ query: askQuery, limit: 24 }),
    enabled: Boolean(askQuery),
    staleTime: 2 * 60_000,
  });

  const listQuery = useQuery({
    queryKey: ['products', filters],
    queryFn: () =>
      endpoints.products.list({
        q: filters.q,
        category: filters.category,
        fabricType: filters.fabricType,
        color: filters.color,
        certification: filters.certification,
        supplier: filters.supplier,
        minPrice: filters.minPrice,
        maxPrice: filters.maxPrice,
        minGsm: filters.minGsm,
        maxGsm: filters.maxGsm,
        maxMoq: filters.maxMoq,
        inStock: filters.inStock,
        featured: filters.featured,
        sort: filters.sort,
        page,
        limit: filters.limit ?? 12,
      }),
    /* Keeping the previous page visible while the next loads avoids a
       full-grid skeleton flash on every pagination click. */
    placeholderData: (previous) => previous,
  });

  /* ---------------------------------------------------------------- actions */

  const update = useCallback(
    (patch) => {
      const next = { ...filters, ...patch };
      // Touching a filter means the buyer has taken over from the assistant.
      if (Object.keys(patch).some((k) => k !== 'page') && next.ask) delete next.ask;
      Object.keys(next).forEach((key) => {
        const value = next[key];
        if (value === undefined || value === '' || (Array.isArray(value) && !value.length)) {
          delete next[key];
        }
      });
      setSearchParams(toParams(next), { replace: true });
    },
    [filters, setSearchParams]
  );

  const reset = useCallback(() => {
    const preserved = filters.q ? { q: filters.q } : {};
    setSearchParams(toParams(preserved), { replace: true });
  }, [filters.q, setSearchParams]);

  /** Turns the constraints the assistant inferred into editable filters. */
  const applyAiFilters = useCallback(() => {
    const inferred = aiSearch.data?.data?.filters ?? {};
    const patch = { ask: undefined, page: 1 };
    ['category', 'fabricType', 'color', 'certification'].forEach((key) => {
      if (inferred[key]?.length) patch[key] = inferred[key];
    });
    ['minPrice', 'maxPrice', 'minGsm', 'maxGsm'].forEach((key) => {
      if (inferred[key] !== undefined && inferred[key] !== null) patch[key] = inferred[key];
    });
    if (inferred.inStock) patch.inStock = 'true';
    update(patch);
  }, [aiSearch.data, update]);

  const toggleCompare = useCallback((product) => {
    setCompareList((prev) => {
      const id = product.id ?? product._id;
      if (prev.some((p) => (p.id ?? p._id) === id)) {
        return prev.filter((p) => (p.id ?? p._id) !== id);
      }
      if (prev.length >= 4) return prev; // the compare API caps at four
      return [...prev, product];
    });
  }, []);

  /* Close the mobile sheet whenever the result set changes underneath it. */
  useEffect(() => {
    setMobileFiltersOpen(false);
  }, [searchParams]);

  /* ---------------------------------------------------------------- derived */

  const showingAi = Boolean(askQuery) && aiSearch.isSuccess;
  const aiData = aiSearch.data?.data;

  const products = showingAi ? (aiData?.products ?? []) : (listQuery.data?.data ?? []);
  const pagination = listQuery.data?.pagination;
  const facets = listQuery.data?.facets;
  const isLoading = showingAi ? aiSearch.isLoading : listQuery.isLoading;

  const heading = useMemo(() => {
    if (askQuery) return 'Assistant results';
    if (filters.q) return `Results for “${filters.q}”`;
    if (filters.category?.length === 1) return categoryName(filters.category[0]);
    if (filters.featured === 'true') return 'Featured fabrics';
    return 'All fabrics';
  }, [askQuery, filters.q, filters.category, filters.featured, categoryName]);

  const total = showingAi ? products.length : (pagination?.total ?? 0);

  return (
    <Container className="py-8 lg:py-10">
      {/* ------------------------------------------------------------- header */}
      <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
        <div className="min-w-0">
          <p className="eyebrow mb-1.5">Marketplace</p>
          <h1 className="font-display text-2xl font-semibold tracking-tight sm:text-3xl">{heading}</h1>
          <p className="mt-1.5 text-sm text-ink-muted">
            {isLoading ? 'Searching the catalogue…' : pluralise(total, 'fabric')} from verified suppliers
          </p>
        </div>

        <div className="w-full max-w-md lg:w-auto lg:min-w-[22rem]">
          <SearchBar />
        </div>
      </div>

      {/* -------------------------------------------------- AI answer banner */}
      {askQuery && (
        <div className="mb-6 overflow-hidden rounded-xl border border-brand-200 bg-brand-50/70">
          <div className="flex items-start gap-3.5 p-4">
            <span className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-brand-600 text-white">
              <Sparkles className="h-4 w-4" aria-hidden />
            </span>

            <div className="min-w-0 flex-1">
              <p className="text-sm font-semibold text-brand-900">You asked: “{askQuery}”</p>

              {aiSearch.isLoading && (
                <p className="mt-1 text-sm text-brand-700">Reading your requirements…</p>
              )}

              {aiSearch.isError && (
                <p className="mt-1 text-sm text-danger-600">
                  The assistant is unavailable — showing catalogue results instead.
                </p>
              )}

              {aiData && (
                <>
                  <p className="mt-1.5 whitespace-pre-line text-sm leading-relaxed text-brand-800">
                    {aiData.summary}
                  </p>

                  {aiData.understood?.length > 0 && (
                    <div className="mt-3 flex flex-wrap items-center gap-1.5">
                      <span className="text-2xs font-semibold uppercase tracking-label text-brand-600">
                        Understood as
                      </span>
                      {aiData.understood.map((bit) => (
                        <Badge key={bit} tone="outline" size="sm">
                          {bit}
                        </Badge>
                      ))}
                    </div>
                  )}

                  <div className="mt-3.5 flex flex-wrap gap-2">
                    <Button
                      size="xs"
                      variant="secondary"
                      icon={SlidersHorizontal}
                      onClick={applyAiFilters}
                    >
                      Edit as filters
                    </Button>
                    <Button
                      size="xs"
                      variant="ghost"
                      onClick={() => update({ ask: undefined, q: askQuery, page: 1 })}
                    >
                      Keyword search instead
                    </Button>
                  </div>
                </>
              )}
            </div>

            <button
              type="button"
              onClick={() => update({ ask: undefined, page: 1 })}
              aria-label="Dismiss assistant results"
              className="grid h-8 w-8 shrink-0 place-items-center rounded-lg text-brand-500 transition-colors hover:bg-brand-100"
            >
              <X className="h-4 w-4" aria-hidden />
            </button>
          </div>
        </div>
      )}

      <div className="flex gap-8">
        {/* -------------------------------------------------- desktop filters */}
        <aside className="hidden w-64 shrink-0 lg:block">
          <div className="sticky top-24 max-h-[calc(100vh-8rem)] overflow-y-auto pr-1 scroll-slim">
            <FilterPanel
              filters={filters}
              facets={facets}
              onChange={update}
              onReset={reset}
              activeCount={activeCount}
            />
          </div>
        </aside>

        {/* ------------------------------------------------------------- grid */}
        <div className="min-w-0 flex-1">
          <div className="mb-4 flex flex-wrap items-center gap-3">
            <Button
              variant="secondary"
              size="sm"
              icon={SlidersHorizontal}
              onClick={() => setMobileFiltersOpen(true)}
              className="lg:hidden"
            >
              Filters
              {activeCount > 0 && (
                <span className="ml-1 grid h-5 min-w-5 place-items-center rounded-full bg-brand-600 px-1 text-2xs font-bold text-white">
                  {activeCount}
                </span>
              )}
            </Button>

            {compareList.length > 0 && (
              <Badge tone="brand" icon={GitCompare}>
                {compareList.length} to compare
              </Badge>
            )}

            <div className="ml-auto flex items-center gap-2">
              <div className="hidden items-center rounded-lg border border-sand-300 bg-white p-0.5 sm:flex">
                {[
                  { value: 'grid', icon: LayoutGrid, label: 'Grid view' },
                  { value: 'list', icon: List, label: 'List view' },
                ].map((option) => (
                  <button
                    key={option.value}
                    type="button"
                    onClick={() => setLayout(option.value)}
                    aria-label={option.label}
                    aria-pressed={layout === option.value}
                    className={cn(
                      'grid h-8 w-8 place-items-center rounded-md transition-colors',
                      layout === option.value
                        ? 'bg-brand-600 text-white'
                        : 'text-ink-muted hover:bg-sand-100'
                    )}
                  >
                    <option.icon className="h-4 w-4" aria-hidden />
                  </button>
                ))}
              </div>

              <Select
                aria-label="Sort results"
                value={filters.sort ?? 'relevance'}
                onChange={(e) => update({ sort: e.target.value, page: 1 })}
                options={SORT_OPTIONS}
                className="h-9 w-auto min-w-[11rem] text-xs"
                containerClassName="w-auto"
                disabled={showingAi}
              />
            </div>
          </div>

          <ActiveFilterChips filters={filters} onChange={update} onReset={reset} className="mb-5" />

          {listQuery.isError && !showingAi ? (
            <ErrorState error={listQuery.error} onRetry={listQuery.refetch} />
          ) : isLoading ? (
            <div
              className={cn(
                'grid gap-4',
                layout === 'grid' ? 'sm:grid-cols-2 xl:grid-cols-3' : 'grid-cols-1'
              )}
            >
              {Array.from({ length: 9 }).map((_, i) => (
                <ProductCardSkeleton key={i} />
              ))}
            </div>
          ) : products.length === 0 ? (
            <EmptyState
              icon={PackageSearch}
              title="No fabrics match those constraints"
              description="Try widening the price or weight range, or clear a filter or two. The assistant can also suggest the nearest alternatives."
              action={activeCount > 0 ? 'Clear all filters' : undefined}
              onAction={activeCount > 0 ? reset : undefined}
            />
          ) : (
            <>
              <div
                className={cn(
                  'grid gap-4',
                  layout === 'grid' ? 'sm:grid-cols-2 xl:grid-cols-3' : 'grid-cols-1'
                )}
              >
                {products.map((product) => (
                  <ProductCard
                    key={product.id ?? product._id}
                    product={product}
                    onCompare={toggleCompare}
                    isComparing={compareList.some(
                      (p) => (p.id ?? p._id) === (product.id ?? product._id)
                    )}
                  />
                ))}
              </div>

              {!showingAi && pagination?.totalPages > 1 && (
                <>
                  <Pagination
                    page={page}
                    totalPages={pagination.totalPages}
                    onChange={(next) => update({ page: next })}
                    className="mt-10"
                  />
                  <p className="mt-3 text-center text-xs text-ink-muted">
                    Page {page} of {pagination.totalPages} · {number(pagination.total)} fabrics
                  </p>
                </>
              )}

              {showingAi && (
                <div className="mt-8 rounded-xl border border-dashed border-sand-300 bg-sand-100/60 p-5 text-center">
                  <p className="text-sm text-ink-soft">
                    These are the assistant’s picks. Want the full catalogue?
                  </p>
                  <Button
                    variant="secondary"
                    size="sm"
                    className="mt-3"
                    icon={SlidersHorizontal}
                    onClick={applyAiFilters}
                  >
                    Browse with these filters applied
                  </Button>
                </div>
              )}
            </>
          )}
        </div>
      </div>

      {/* ---------------------------------------------------- mobile filters */}
      <Modal
        open={mobileFiltersOpen}
        onClose={() => setMobileFiltersOpen(false)}
        title="Filters"
        size="md"
        footer={
          <>
            <Button variant="secondary" size="sm" onClick={reset}>
              Clear all
            </Button>
            <Button size="sm" onClick={() => setMobileFiltersOpen(false)}>
              Show {isLoading ? '' : number(total)} results
            </Button>
          </>
        }
      >
        <FilterPanel
          filters={filters}
          facets={facets}
          onChange={update}
          onReset={reset}
          activeCount={activeCount}
        />
      </Modal>

      <CompareTray products={compareList} onRemove={toggleCompare} onClear={() => setCompareList([])} />
    </Container>
  );
}
