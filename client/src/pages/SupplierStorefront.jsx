import { useMemo, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import {
  BadgeCheck,
  Boxes,
  Calendar,
  ChevronRight,
  Clock,
  Globe,
  Mail,
  MapPin,
  Package,
  Phone,
  ShieldCheck,
} from 'lucide-react';
import { cn } from '../lib/cn';
import { endpoints } from '../lib/api';
import { number, unitShort } from '../lib/format';
import { useMeta } from '../context/MetaContext';
import { Badge } from '../components/ui/Badge';
import { Button } from '../components/ui/Button';
import { Container, DetailRow, Monogram, Rating, SmartImage } from '../components/ui/Misc';
import { EmptyState, ErrorState, PageLoader } from '../components/ui/Feedback';
import { ProductCard } from '../components/product/ProductCard';

const DAY_LABELS = {
  mon: 'Mon',
  tue: 'Tue',
  wed: 'Wed',
  thu: 'Thu',
  fri: 'Fri',
  sat: 'Sat',
  sun: 'Sun',
};

export default function SupplierStorefront() {
  const { key } = useParams();
  const { categoryName } = useMeta();
  const [activeCategory, setActiveCategory] = useState('');

  const { data, isLoading, isError, error, refetch } = useQuery({
    queryKey: ['storefront', key],
    queryFn: () => endpoints.meta.storefront(key),
  });

  const supplier = data?.data?.supplier;
  const products = data?.data?.products ?? [];

  /** Category tabs are derived from what this supplier actually lists. */
  const listedCategories = useMemo(() => {
    const counts = new Map();
    products.forEach((p) => counts.set(p.category, (counts.get(p.category) ?? 0) + 1));
    return [...counts.entries()].sort((a, b) => b[1] - a[1]);
  }, [products]);

  const visible = activeCategory
    ? products.filter((p) => p.category === activeCategory)
    : products;

  if (isLoading) return <PageLoader label="Loading storefront" />;

  if (isError || !supplier) {
    return (
      <Container className="py-16">
        <ErrorState error={error} title="Supplier not found" onRetry={refetch} />
        <div className="mt-6 text-center">
          <Button variant="secondary" to="/suppliers">
            All suppliers
          </Button>
        </div>
      </Container>
    );
  }

  const inStockCount = products.filter((p) => p.inStock).length;

  return (
    <>
      {/* Cover */}
      <div className="relative">
        <SmartImage
          src={supplier.coverUrl}
          alt=""
          ratio="aspect-[16/6] sm:aspect-[16/4]"
          wrapperClassName="bg-brand-800"
        />
        <div
          className="absolute inset-0 bg-gradient-to-t from-ink/80 via-ink/30 to-transparent"
          aria-hidden
        />
      </div>

      <Container className="pb-16">
        {/* Identity */}
        <div className="relative -mt-14 sm:-mt-16">
          <div className="rounded-2xl border border-sand-200 bg-white p-5 shadow-card sm:p-6">
            <div className="flex flex-wrap items-start gap-5">
              <Monogram
                name={supplier.businessName}
                src={supplier.logoUrl}
                size="xl"
                className="ring-4 ring-white"
              />

              <div className="min-w-0 flex-1">
                <nav
                  aria-label="Breadcrumb"
                  className="mb-1.5 flex items-center gap-1 text-xs text-ink-muted"
                >
                  <Link to="/suppliers" className="hover:text-brand-600">
                    Suppliers
                  </Link>
                  <ChevronRight className="h-3 w-3" aria-hidden />
                  <span className="truncate">{supplier.businessName}</span>
                </nav>

                <h1 className="flex flex-wrap items-center gap-2 font-display text-2xl font-semibold tracking-tight sm:text-3xl">
                  {supplier.businessName}
                  {supplier.verified && (
                    <Badge tone="brand" icon={BadgeCheck}>
                      Verified
                    </Badge>
                  )}
                </h1>

                {supplier.tagline && (
                  <p className="mt-2 max-w-2xl text-sm leading-relaxed text-ink-soft">
                    {supplier.tagline}
                  </p>
                )}

                <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1.5 text-xs text-ink-muted">
                  {supplier.businessType && <span>{supplier.businessType}</span>}
                  {supplier.address?.city && (
                    <span className="inline-flex items-center gap-1">
                      <MapPin className="h-3 w-3" aria-hidden />
                      {[supplier.address.city, supplier.address.state].filter(Boolean).join(', ')}
                    </span>
                  )}
                  {supplier.establishedYear && (
                    <span className="inline-flex items-center gap-1">
                      <Calendar className="h-3 w-3" aria-hidden />
                      Established {supplier.establishedYear}
                    </span>
                  )}
                  {supplier.rating > 0 && (
                    <Rating value={supplier.rating} count={supplier.reviewsCount} />
                  )}
                </div>
              </div>
            </div>

            {/* Key numbers */}
            <dl className="mt-6 grid grid-cols-2 gap-4 border-t border-sand-200 pt-5 sm:grid-cols-4">
              {[
                { icon: Package, label: 'Fabrics listed', value: number(products.length) },
                { icon: Boxes, label: 'Ready stock', value: number(inStockCount) },
                {
                  icon: Package,
                  label: 'Minimum order',
                  value: `${number(supplier.moq)} ${unitShort(supplier.moqUnit)}`,
                },
                { icon: Clock, label: 'Typical lead time', value: `${supplier.leadTimeDays} days` },
              ].map((item) => (
                <div key={item.label}>
                  <dt className="flex items-center gap-1.5 text-2xs text-ink-muted">
                    <item.icon className="h-3 w-3" aria-hidden />
                    {item.label}
                  </dt>
                  <dd className="mt-1 font-display text-xl font-semibold tabular-nums">{item.value}</dd>
                </div>
              ))}
            </dl>
          </div>
        </div>

        <div className="mt-8 grid gap-8 lg:grid-cols-[1fr_19rem]">
          {/* -------------------------------------------------------- catalogue */}
          <div className="min-w-0">
            <div className="mb-5 flex flex-wrap items-end justify-between gap-3">
              <div>
                <p className="eyebrow mb-1.5">Catalogue</p>
                <h2 className="font-display text-xl font-semibold tracking-tight">
                  Fabrics from this supplier
                </h2>
              </div>
              <Button
                variant="ghost"
                size="sm"
                to={`/marketplace?supplier=${supplier.id ?? supplier._id}`}
              >
                Open in marketplace
              </Button>
            </div>

            {listedCategories.length > 1 && (
              <div className="mb-5 flex gap-1.5 overflow-x-auto pb-1 scroll-slim">
                <button
                  type="button"
                  onClick={() => setActiveCategory('')}
                  className={cn(
                    'shrink-0 rounded-lg border px-3 py-1.5 text-xs font-medium transition-colors',
                    !activeCategory
                      ? 'border-brand-600 bg-brand-600 text-white'
                      : 'border-sand-300 bg-white text-ink-soft hover:border-brand-300'
                  )}
                >
                  All ({products.length})
                </button>
                {listedCategories.map(([slug, count]) => (
                  <button
                    key={slug}
                    type="button"
                    onClick={() => setActiveCategory(slug)}
                    className={cn(
                      'shrink-0 rounded-lg border px-3 py-1.5 text-xs font-medium transition-colors',
                      activeCategory === slug
                        ? 'border-brand-600 bg-brand-600 text-white'
                        : 'border-sand-300 bg-white text-ink-soft hover:border-brand-300'
                    )}
                  >
                    {categoryName(slug)} ({count})
                  </button>
                ))}
              </div>
            )}

            {visible.length === 0 ? (
              <EmptyState
                icon={Package}
                title="Nothing listed here yet"
                description="This supplier has no fabrics in that category."
              />
            ) : (
              <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
                {visible.map((product) => (
                  <ProductCard
                    key={product.id ?? product._id}
                    product={product}
                    showSupplier={false}
                  />
                ))}
              </div>
            )}
          </div>

          {/* ------------------------------------------------------------ aside */}
          <aside className="space-y-5 lg:sticky lg:top-24 lg:self-start">
            {supplier.description && (
              <section className="card p-5">
                <h3 className="font-display text-base font-semibold">About</h3>
                <p className="mt-2.5 whitespace-pre-line text-sm leading-relaxed text-ink-soft">
                  {supplier.description}
                </p>
              </section>
            )}

            <section className="card p-5">
              <h3 className="font-display text-base font-semibold">Contact</h3>
              <ul className="mt-3 space-y-2.5 text-sm">
                {supplier.contact?.phone && (
                  <li className="flex items-start gap-2.5">
                    <Phone className="mt-0.5 h-4 w-4 shrink-0 text-ink-muted" aria-hidden />
                    <a href={`tel:${supplier.contact.phone}`} className="hover:text-brand-600">
                      {supplier.contact.phone}
                    </a>
                  </li>
                )}
                {supplier.contact?.email && (
                  <li className="flex items-start gap-2.5">
                    <Mail className="mt-0.5 h-4 w-4 shrink-0 text-ink-muted" aria-hidden />
                    <a
                      href={`mailto:${supplier.contact.email}`}
                      className="min-w-0 break-all hover:text-brand-600"
                    >
                      {supplier.contact.email}
                    </a>
                  </li>
                )}
                {supplier.contact?.website && (
                  <li className="flex items-start gap-2.5">
                    <Globe className="mt-0.5 h-4 w-4 shrink-0 text-ink-muted" aria-hidden />
                    <a
                      href={supplier.contact.website}
                      target="_blank"
                      rel="noreferrer noopener"
                      className="min-w-0 break-all hover:text-brand-600"
                    >
                      {supplier.contact.website.replace(/^https?:\/\//, '')}
                    </a>
                  </li>
                )}
                {supplier.fullAddress && (
                  <li className="flex items-start gap-2.5">
                    <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-ink-muted" aria-hidden />
                    <span className="text-ink-soft">{supplier.fullAddress}</span>
                  </li>
                )}
              </ul>
            </section>

            {supplier.operatingHours?.length > 0 && (
              <section className="card p-5">
                <h3 className="font-display text-base font-semibold">Operating hours</h3>
                <dl className="mt-3 divide-y divide-sand-200">
                  {supplier.operatingHours.map((hours) => (
                    <div key={hours.day} className="flex justify-between gap-3 py-1.5 text-sm">
                      <dt className="text-ink-muted">{DAY_LABELS[hours.day] ?? hours.day}</dt>
                      <dd
                        className={cn(
                          'font-medium tabular-nums',
                          hours.closed ? 'text-danger-500' : 'text-ink'
                        )}
                      >
                        {hours.closed ? 'Closed' : `${hours.open} – ${hours.close}`}
                      </dd>
                    </div>
                  ))}
                </dl>
              </section>
            )}

            {(supplier.certifications?.length > 0 || supplier.fabricTypes?.length > 0) && (
              <section className="card p-5">
                <h3 className="font-display text-base font-semibold">Capabilities</h3>

                {supplier.certifications?.length > 0 && (
                  <div className="mt-3">
                    <p className="eyebrow mb-2">Certifications</p>
                    <ul className="flex flex-wrap gap-1.5">
                      {supplier.certifications.map((cert) => (
                        <li key={cert}>
                          <Badge tone="success" size="sm" icon={ShieldCheck}>
                            {cert}
                          </Badge>
                        </li>
                      ))}
                    </ul>
                  </div>
                )}

                {supplier.fabricTypes?.length > 0 && (
                  <div className="mt-4">
                    <p className="eyebrow mb-2">Fabric types</p>
                    <ul className="flex flex-wrap gap-1.5">
                      {supplier.fabricTypes.map((type) => (
                        <li key={type}>
                          <Link to={`/marketplace?fabricType=${encodeURIComponent(type)}`}>
                            <Badge tone="outline" size="sm">
                              {type}
                            </Badge>
                          </Link>
                        </li>
                      ))}
                    </ul>
                  </div>
                )}
              </section>
            )}

            <section className="card p-5">
              <h3 className="font-display text-base font-semibold">At a glance</h3>
              <dl className="mt-2 divide-y divide-sand-200">
                <DetailRow label="Business type" value={supplier.businessType} />
                <DetailRow
                  label="Minimum order"
                  value={`${number(supplier.moq)} ${unitShort(supplier.moqUnit)}`}
                />
                <DetailRow label="Lead time" value={`${supplier.leadTimeDays} days`} />
                {supplier.establishedYear && (
                  <DetailRow label="Established" value={supplier.establishedYear} />
                )}
                <DetailRow label="Fabrics listed" value={number(products.length)} />
              </dl>
            </section>
          </aside>
        </div>
      </Container>
    </>
  );
}
