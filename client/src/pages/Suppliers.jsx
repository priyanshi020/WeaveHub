import { useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { BadgeCheck, Clock, Factory, MapPin, Package, Search, ShieldCheck } from 'lucide-react';
import { cn } from '../lib/cn';
import { endpoints } from '../lib/api';
import { number, unitShort } from '../lib/format';
import { useMeta } from '../context/MetaContext';
import { Badge } from '../components/ui/Badge';
import { Button } from '../components/ui/Button';
import { Input } from '../components/ui/Input';
import { Container, Monogram, Rating, SmartImage } from '../components/ui/Misc';
import { EmptyState, ErrorState, Skeleton } from '../components/ui/Feedback';

export default function Suppliers() {
  const [searchParams, setSearchParams] = useSearchParams();
  const { categories, categoryName } = useMeta();

  const activeCategory = searchParams.get('category') ?? '';
  const [term, setTerm] = useState('');

  const { data, isLoading, isError, error, refetch } = useQuery({
    queryKey: ['suppliers', activeCategory],
    queryFn: () => endpoints.meta.suppliers({ limit: 60, category: activeCategory || undefined }),
  });

  const suppliers = (data?.data ?? []).filter((supplier) => {
    if (!term.trim()) return true;
    const haystack = [
      supplier.businessName,
      supplier.businessType,
      supplier.address?.city,
      supplier.address?.state,
      ...(supplier.fabricTypes ?? []),
    ]
      .filter(Boolean)
      .join(' ')
      .toLowerCase();
    return haystack.includes(term.trim().toLowerCase());
  });

  const setCategory = (slug) => {
    const next = new URLSearchParams(searchParams);
    if (slug) next.set('category', slug);
    else next.delete('category');
    setSearchParams(next, { replace: true });
  };

  return (
    <Container className="py-8 lg:py-10">
      <div className="mb-7">
        <p className="eyebrow mb-1.5">The supply side</p>
        <h1 className="font-display text-2xl font-semibold tracking-tight sm:text-3xl">
          Mills, export houses and wholesalers
        </h1>
        <p className="mt-2 max-w-2xl text-sm leading-relaxed text-ink-muted">
          Every supplier on WeaveHub lists real inventory with live stock levels. Verified accounts
          have had their registration, capacity and certifications checked.
        </p>
      </div>

      {/* Controls */}
      <div className="mb-6 flex flex-col gap-4 lg:flex-row lg:items-center">
        <div className="w-full max-w-sm">
          <Input
            icon={Search}
            placeholder="Search by name, city or fabric"
            aria-label="Search suppliers"
            value={term}
            onChange={(e) => setTerm(e.target.value)}
            className="h-10"
          />
        </div>

        <div className="flex gap-1.5 overflow-x-auto pb-1 scroll-slim lg:pb-0">
          <button
            type="button"
            onClick={() => setCategory('')}
            className={cn(
              'shrink-0 rounded-lg border px-3 py-1.5 text-xs font-medium transition-colors',
              !activeCategory
                ? 'border-brand-600 bg-brand-600 text-white'
                : 'border-sand-300 bg-white text-ink-soft hover:border-brand-300'
            )}
          >
            All materials
          </button>
          {categories.map((category) => (
            <button
              key={category.slug}
              type="button"
              onClick={() => setCategory(category.slug)}
              className={cn(
                'shrink-0 rounded-lg border px-3 py-1.5 text-xs font-medium transition-colors',
                activeCategory === category.slug
                  ? 'border-brand-600 bg-brand-600 text-white'
                  : 'border-sand-300 bg-white text-ink-soft hover:border-brand-300'
              )}
            >
              {category.name}
            </button>
          ))}
        </div>
      </div>

      {isError ? (
        <ErrorState error={error} onRetry={refetch} />
      ) : isLoading ? (
        <div className="grid gap-5 md:grid-cols-2">
          {Array.from({ length: 6 }).map((_, i) => (
            <Skeleton key={i} className="h-56" />
          ))}
        </div>
      ) : suppliers.length === 0 ? (
        <EmptyState
          icon={Factory}
          title="No suppliers match that"
          description={
            activeCategory
              ? `Nobody is listed under ${categoryName(activeCategory)} yet. Try another material.`
              : 'Try a different search term.'
          }
          action={activeCategory ? 'Show all suppliers' : undefined}
          onAction={activeCategory ? () => setCategory('') : undefined}
        />
      ) : (
        <>
          <p className="mb-4 text-sm text-ink-muted">
            {number(suppliers.length)} supplier{suppliers.length === 1 ? '' : 's'}
            {activeCategory && ` in ${categoryName(activeCategory)}`}
          </p>

          <div className="grid gap-5 md:grid-cols-2">
            {suppliers.map((supplier) => (
              <article
                key={supplier.id}
                className="group overflow-hidden rounded-xl border border-sand-200 bg-white transition-all hover:-translate-y-0.5 hover:shadow-lift"
              >
                <Link to={`/suppliers/${supplier.slug}`} className="block" tabIndex={-1} aria-hidden>
                  <SmartImage
                    src={supplier.coverUrl}
                    alt=""
                    ratio="aspect-[16/5]"
                    className="transition-transform duration-700 group-hover:scale-105"
                  />
                </Link>

                <div className="p-5">
                  <div className="flex items-start gap-3.5">
                    <Monogram
                      name={supplier.businessName}
                      src={supplier.logoUrl}
                      size="lg"
                      className="-mt-10 ring-4 ring-white"
                    />

                    <div className="min-w-0 flex-1">
                      <h2 className="flex items-center gap-1.5 font-display text-base font-semibold leading-tight">
                        <Link to={`/suppliers/${supplier.slug}`} className="truncate hover:text-brand-700">
                          {supplier.businessName}
                        </Link>
                        {supplier.verified && (
                          <BadgeCheck className="h-4 w-4 shrink-0 text-brand-500" aria-label="Verified" />
                        )}
                      </h2>

                      <p className="mt-0.5 flex flex-wrap items-center gap-x-2 text-xs text-ink-muted">
                        {supplier.businessType && <span>{supplier.businessType}</span>}
                        {supplier.address?.city && (
                          <span className="inline-flex items-center gap-1">
                            <MapPin className="h-3 w-3" aria-hidden />
                            {supplier.address.city}, {supplier.address.state}
                          </span>
                        )}
                        {supplier.establishedYear && <span>Est. {supplier.establishedYear}</span>}
                      </p>

                      {supplier.rating > 0 && (
                        <Rating value={supplier.rating} count={supplier.reviewsCount} className="mt-2" />
                      )}
                    </div>
                  </div>

                  {supplier.tagline && (
                    <p className="mt-3.5 line-clamp-2 text-sm leading-relaxed text-ink-soft">
                      {supplier.tagline}
                    </p>
                  )}

                  {supplier.categories?.length > 0 && (
                    <div className="mt-3.5 flex flex-wrap gap-1.5">
                      {supplier.categories.slice(0, 4).map((slug) => (
                        <Badge key={slug} tone="outline" size="sm">
                          {categoryName(slug)}
                        </Badge>
                      ))}
                    </div>
                  )}

                  <dl className="mt-4 grid grid-cols-3 gap-3 border-t border-sand-200 pt-4">
                    <div>
                      <dt className="flex items-center gap-1 text-2xs text-ink-muted">
                        <Package className="h-3 w-3" aria-hidden />
                        Fabrics
                      </dt>
                      <dd className="mt-0.5 text-sm font-semibold tabular-nums">
                        {number(supplier.productCount)}
                      </dd>
                    </div>
                    <div>
                      <dt className="flex items-center gap-1 text-2xs text-ink-muted">
                        <Factory className="h-3 w-3" aria-hidden />
                        MOQ
                      </dt>
                      <dd className="mt-0.5 text-sm font-semibold tabular-nums">
                        {number(supplier.moq)} {unitShort(supplier.moqUnit)}
                      </dd>
                    </div>
                    <div>
                      <dt className="flex items-center gap-1 text-2xs text-ink-muted">
                        <Clock className="h-3 w-3" aria-hidden />
                        Lead
                      </dt>
                      <dd className="mt-0.5 text-sm font-semibold tabular-nums">
                        {supplier.leadTimeDays}d
                      </dd>
                    </div>
                  </dl>

                  {supplier.certifications?.length > 0 && (
                    <p className="mt-3 flex items-center gap-1.5 text-xs text-success-600">
                      <ShieldCheck className="h-3.5 w-3.5 shrink-0" aria-hidden />
                      <span className="truncate">{supplier.certifications.join(' · ')}</span>
                    </p>
                  )}

                  <Button
                    variant="secondary"
                    size="sm"
                    to={`/suppliers/${supplier.slug}`}
                    className="mt-4 w-full"
                  >
                    View storefront
                  </Button>
                </div>
              </article>
            ))}
          </div>
        </>
      )}
    </Container>
  );
}
