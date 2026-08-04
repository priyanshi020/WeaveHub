import { useMemo } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { GitCompare, Search, Sparkles, X } from 'lucide-react';
import { endpoints } from '../lib/api';
import { Button } from '../components/ui/Button';
import { Container } from '../components/ui/Misc';
import { Alert, EmptyState, ErrorState, Spinner } from '../components/ui/Feedback';
import { ComparisonTable } from '../components/ai/ComparisonTable';
import { AssistantMessage } from '../components/ai/AssistantMessage';

/**
 * Side-by-side comparison of two to four fabrics.
 *
 * Ids live in the URL so a comparison is a shareable link — a sourcing decision
 * usually involves more than one person.
 */
export default function Compare() {
  const [searchParams, setSearchParams] = useSearchParams();

  const ids = useMemo(
    () => (searchParams.get('ids') ?? '').split(',').map((s) => s.trim()).filter(Boolean),
    [searchParams]
  );

  const { data, isLoading, isError, error, refetch } = useQuery({
    queryKey: ['compare', ids],
    queryFn: () => endpoints.ai.compare(ids),
    enabled: ids.length >= 2,
  });

  /* With a single id there is nothing to compare against — offer its category. */
  const single = useQuery({
    queryKey: ['product', ids[0]],
    queryFn: () => endpoints.products.one(ids[0]),
    enabled: ids.length === 1,
  });

  const removeId = (id) => {
    const next = ids.filter((v) => v !== id);
    if (!next.length) setSearchParams({}, { replace: true });
    else setSearchParams({ ids: next.join(',') }, { replace: true });
  };

  const comparison = data?.data?.comparison;
  const summary = data?.data?.summary;

  return (
    <Container className="py-8 lg:py-10">
      <div className="mb-7 flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="eyebrow mb-1.5">Side by side</p>
          <h1 className="font-display text-2xl font-semibold tracking-tight sm:text-3xl">
            Compare fabrics
          </h1>
          <p className="mt-2 max-w-2xl text-sm text-ink-muted">
            Specification, commercial terms and certifications lined up on the same axes, with the
            best value on each row marked.
          </p>
        </div>
        <Button variant="secondary" size="sm" icon={Search} to="/marketplace">
          Add more fabrics
        </Button>
      </div>

      {ids.length === 0 ? (
        <EmptyState
          icon={GitCompare}
          title="Nothing selected to compare"
          description="Pick two to four fabrics from the marketplace using the compare button on any product card."
          action="Browse the marketplace"
          actionTo="/marketplace"
        />
      ) : ids.length === 1 ? (
        <>
          <Alert tone="info" title="Add at least one more fabric" icon={GitCompare}>
            A comparison needs two or more listings. Add another from the marketplace, or open a
            fabric’s page and use “Similar fabrics” to find a close match.
          </Alert>

          {single.data?.data && (
            <div className="mt-6 flex flex-wrap items-center gap-4 rounded-xl border border-sand-200 bg-white p-4">
              <div className="min-w-0 flex-1">
                <p className="text-sm font-semibold">{single.data.data.name}</p>
                <p className="text-xs text-ink-muted">
                  {single.data.data.supplier?.businessName}
                </p>
              </div>
              <Button
                size="sm"
                variant="secondary"
                to={`/marketplace?category=${single.data.data.category}`}
              >
                Find alternatives
              </Button>
            </div>
          )}
        </>
      ) : isLoading ? (
        <div className="flex min-h-[40vh] flex-col items-center justify-center gap-3">
          <Spinner className="h-7 w-7" />
          <p className="text-sm text-ink-muted">Lining up {ids.length} fabrics…</p>
        </div>
      ) : isError ? (
        <ErrorState error={error} onRetry={refetch} title="Could not build the comparison" />
      ) : (
        <>
          {/* Assistant read-out of the comparison */}
          {summary && (
            <div className="mb-6 rounded-xl border border-brand-200 bg-brand-50/70 p-4">
              <div className="flex items-start gap-3.5">
                <span className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-brand-600 text-white">
                  <Sparkles className="h-4 w-4" aria-hidden />
                </span>
                <div className="min-w-0">
                  <p className="mb-1 text-sm font-semibold text-brand-900">
                    Which one fits which job
                  </p>
                  <div className="text-sm leading-relaxed text-brand-800">
                    <AssistantMessage content={summary} />
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* Chips to drop a fabric from the set */}
          <div className="mb-4 flex flex-wrap items-center gap-2">
            <span className="text-xs font-medium text-ink-muted">
              Comparing {comparison?.products?.length ?? ids.length}:
            </span>
            {comparison?.products?.map((product) => (
              <button
                key={product.id}
                type="button"
                onClick={() => removeId(product.id)}
                className="group inline-flex items-center gap-1.5 rounded-full border border-sand-300 bg-white py-1 pl-2.5 pr-1.5 text-xs font-medium text-ink-soft transition-colors hover:border-danger-300 hover:text-danger-600"
              >
                <span className="max-w-[12rem] truncate">{product.name}</span>
                <X className="h-3 w-3 shrink-0 opacity-60 group-hover:opacity-100" aria-hidden />
                <span className="sr-only">Remove from comparison</span>
              </button>
            ))}
          </div>

          <div className="overflow-hidden rounded-xl border border-sand-200 bg-white">
            <ComparisonTable comparison={comparison} />
          </div>

          <div className="mt-6 flex flex-wrap items-center justify-between gap-4 rounded-xl border border-sand-200 bg-sand-100/60 p-4">
            <p className="text-sm text-ink-soft">
              Ready to order? Open a fabric to pick a colour and quantity.
            </p>
            <div className="flex flex-wrap gap-2">
              {comparison?.products?.map((product) => (
                <Button
                  key={product.id}
                  size="sm"
                  variant="secondary"
                  to={`/product/${product.slug ?? product.id}`}
                >
                  {product.name.length > 22 ? `${product.name.slice(0, 22)}…` : product.name}
                </Button>
              ))}
            </div>
          </div>

          {data?.data?.generatedBy && (
            <p className="mt-4 text-center text-2xs text-ink-muted">
              Comparison computed from live inventory
              {data.data.generatedBy === 'huggingface' ? ' · narrated by the language model' : ''}
            </p>
          )}
        </>
      )}
    </Container>
  );
}
