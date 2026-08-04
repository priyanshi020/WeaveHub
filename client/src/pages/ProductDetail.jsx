import { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import {
  BadgeCheck,
  Boxes,
  ChevronRight,
  Clock,
  Factory,
  GitCompare,
  Mail,
  MapPin,
  MessageSquare,
  Phone,
  ShieldCheck,
  ShoppingCart,
  Sparkles,
  Truck,
} from 'lucide-react';
import { cn } from '../lib/cn';
import { endpoints } from '../lib/api';
import { money, number, unitShort } from '../lib/format';
import { useAuth } from '../context/AuthContext';
import { useCart } from '../context/CartContext';
import { useMeta } from '../context/MetaContext';
import { useAssistant } from '../context/AssistantContext';
import { Button } from '../components/ui/Button';
import { Badge } from '../components/ui/Badge';
import { Alert, ErrorState, PageLoader, Skeleton } from '../components/ui/Feedback';
import { Container, DetailRow, Monogram, Rating, SmartImage } from '../components/ui/Misc';
import { QuantityStepper } from '../components/ui/QuantityStepper';
import { ProductCard } from '../components/product/ProductCard';

const DAY_LABELS = {
  mon: 'Monday',
  tue: 'Tuesday',
  wed: 'Wednesday',
  thu: 'Thursday',
  fri: 'Friday',
  sat: 'Saturday',
  sun: 'Sunday',
};

/** Questions worth asking about a specific fabric, seeded from its own record. */
function suggestedQuestions(product) {
  const questions = ['What is this fabric best suited for?'];
  if (product.specs?.gsm) questions.push(`Is ${product.specs.gsm} GSM right for summer wear?`);
  if (product.certifications?.length) questions.push('What do these certifications cover?');
  questions.push('Show me cheaper alternatives');
  questions.push('How does it compare to similar fabrics?');
  return questions;
}

export default function ProductDetail() {
  const { key } = useParams();
  const navigate = useNavigate();
  const { isAuthenticated, isBuyer } = useAuth();
  const { addItem, isMutating, quantityOf } = useCart();
  const { categoryName } = useMeta();
  const { openWith, setProductContext } = useAssistant();

  const [activeImage, setActiveImage] = useState(0);
  const [selectedColor, setSelectedColor] = useState(null);
  const [quantity, setQuantity] = useState(null);

  const { data, isLoading, isError, error } = useQuery({
    queryKey: ['product', key],
    queryFn: () => endpoints.products.one(key),
  });

  const product = data?.data;

  const similar = useQuery({
    queryKey: ['product', key, 'similar'],
    queryFn: () => endpoints.products.similar(key, 6),
    enabled: Boolean(product),
  });

  /* Defaults follow the record: start at the MOQ, pick the first runnable colour. */
  useEffect(() => {
    if (!product) return;
    setQuantity(product.moq ?? 1);
    setSelectedColor(product.colors?.find((c) => c.inStock)?.name ?? null);
    setActiveImage(0);
  }, [product]);

  /* Tell the assistant which product is on screen so Q&A stays grounded. */
  useEffect(() => {
    if (!product) return undefined;
    setProductContext({ id: product.id ?? product._id, name: product.name });
    return () => setProductContext(null);
  }, [product, setProductContext]);

  const effectivePrice = useMemo(() => {
    if (!product) return 0;
    const tier = [...(product.bulkTiers ?? [])]
      .filter((t) => quantity >= t.minQty)
      .sort((a, b) => b.minQty - a.minQty)[0];
    return tier ? tier.price : product.price;
  }, [product, quantity]);

  if (isLoading) return <PageLoader label="Loading fabric" />;

  if (isError) {
    return (
      <Container className="py-16">
        <ErrorState
          error={error}
          title="That fabric isn’t available"
          onRetry={() => navigate('/marketplace')}
        />
        <div className="mt-6 text-center">
          <Button variant="secondary" to="/marketplace">
            Back to the marketplace
          </Button>
        </div>
      </Container>
    );
  }

  const {
    id,
    name,
    category,
    fabricType,
    description,
    shortDescription,
    images = [],
    colors = [],
    specs = {},
    certifications = [],
    tags = [],
    price,
    priceUnit,
    compareAtPrice,
    bulkTiers = [],
    moq,
    stock,
    leadTimeDays,
    rating,
    reviewsCount,
    sku,
    supplier,
    inStock,
    isLowStock,
    featured,
  } = product;

  const inCart = quantityOf(id ?? product._id);
  const lineTotal = effectivePrice * (quantity ?? 0);
  const savedPerUnit = price - effectivePrice;

  const handleAddToCart = async () => {
    if (!isAuthenticated) {
      navigate('/login', { state: { from: `/product/${key}` } });
      return;
    }
    if (!isBuyer) return;
    await addItem({ productId: id ?? product._id, quantity, color: selectedColor, name });
  };

  return (
    <>
      <Container className="py-6 lg:py-8">
        {/* Breadcrumb */}
        <nav aria-label="Breadcrumb" className="mb-6 flex flex-wrap items-center gap-1 text-xs text-ink-muted">
          <Link to="/marketplace" className="hover:text-brand-600">
            Marketplace
          </Link>
          <ChevronRight className="h-3 w-3" aria-hidden />
          <Link to={`/marketplace?category=${category}`} className="hover:text-brand-600">
            {categoryName(category)}
          </Link>
          {fabricType && (
            <>
              <ChevronRight className="h-3 w-3" aria-hidden />
              <Link to={`/marketplace?fabricType=${fabricType}`} className="hover:text-brand-600">
                {fabricType}
              </Link>
            </>
          )}
          <ChevronRight className="h-3 w-3" aria-hidden />
          <span className="truncate text-ink-soft">{name}</span>
        </nav>

        <div className="grid gap-8 lg:grid-cols-[minmax(0,1fr)_26rem] lg:gap-12">
          {/* ------------------------------------------------------- gallery */}
          <div>
            <div className="overflow-hidden rounded-2xl border border-sand-200 bg-white">
              <SmartImage
                src={images[activeImage]?.url}
                alt={images[activeImage]?.alt ?? name}
                ratio="aspect-[4/3]"
              />
            </div>

            {images.length > 1 && (
              <div className="mt-3 flex gap-2.5">
                {images.map((image, index) => (
                  <button
                    key={image.url}
                    type="button"
                    onClick={() => setActiveImage(index)}
                    aria-label={`View image ${index + 1}`}
                    aria-current={index === activeImage}
                    className={cn(
                      'overflow-hidden rounded-xl border-2 transition-colors',
                      index === activeImage
                        ? 'border-brand-600'
                        : 'border-transparent hover:border-sand-300'
                    )}
                  >
                    <SmartImage
                      src={image.url}
                      alt=""
                      ratio="aspect-square"
                      wrapperClassName="h-16 w-16 sm:h-20 sm:w-20"
                    />
                  </button>
                ))}
              </div>
            )}

            {/* ----------------------------------------------- assistant CTA */}
            <div className="mt-6 rounded-xl border border-brand-200 bg-brand-50/60 p-4">
              <div className="flex items-start gap-3">
                <span className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-brand-600 text-white">
                  <Sparkles className="h-4 w-4" aria-hidden />
                </span>
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-semibold text-brand-900">Questions about this fabric?</p>
                  <p className="mt-0.5 text-xs text-brand-700">
                    The assistant answers from this listing’s actual specification.
                  </p>
                  <div className="mt-3 flex flex-wrap gap-1.5">
                    {suggestedQuestions(product).map((question) => (
                      <button
                        key={question}
                        type="button"
                        onClick={() => openWith(question)}
                        className="rounded-full border border-brand-200 bg-white px-3 py-1.5 text-xs text-brand-700 transition-colors hover:border-brand-400 hover:bg-brand-100"
                      >
                        {question}
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            </div>

            {/* ------------------------------------------------ specification */}
            <section className="mt-8">
              <h2 className="font-display text-lg font-semibold">Specification</h2>
              <div className="mt-3 overflow-hidden rounded-xl border border-sand-200 bg-white">
                <dl className="divide-y divide-sand-200">
                  {[
                    ['Composition', specs.composition],
                    ['Weight', specs.gsm ? `${specs.gsm} GSM` : null],
                    ['Width', specs.width ? `${specs.width} inches` : null],
                    ['Weave', specs.weave],
                    ['Pattern', specs.pattern],
                    ['Finish', specs.finish],
                    ['Stretch', specs.stretch],
                    ['Shrinkage', specs.shrinkage],
                    ['Fabric type', fabricType],
                    ['Category', categoryName(category)],
                    ['SKU', sku],
                    ['Country of origin', specs.countryOfOrigin],
                  ]
                    .filter(([, value]) => value)
                    .map(([label, value]) => (
                      <div key={label} className="px-4">
                        <DetailRow label={label} value={value} />
                      </div>
                    ))}
                </dl>
              </div>

              {specs.careInstructions && (
                <div className="mt-3 rounded-xl border border-sand-200 bg-sand-100/60 p-4">
                  <p className="eyebrow mb-1.5">Care</p>
                  <p className="text-sm leading-relaxed text-ink-soft">{specs.careInstructions}</p>
                </div>
              )}
            </section>

            {/* ------------------------------------------------- description */}
            {description && (
              <section className="mt-8">
                <h2 className="font-display text-lg font-semibold">About this fabric</h2>
                <p className="mt-3 whitespace-pre-line text-sm leading-relaxed text-ink-soft">
                  {description}
                </p>

                {tags.length > 0 && (
                  <div className="mt-4 flex flex-wrap gap-1.5">
                    {tags.map((tag) => (
                      <Link
                        key={tag}
                        to={`/marketplace?q=${encodeURIComponent(tag)}`}
                        className="rounded-full bg-sand-200 px-2.5 py-1 text-xs text-ink-soft transition-colors hover:bg-sand-300"
                      >
                        {tag}
                      </Link>
                    ))}
                  </div>
                )}
              </section>
            )}

            {/* ---------------------------------------------------- supplier */}
            {supplier && (
              <section className="mt-8">
                <h2 className="font-display text-lg font-semibold">Supplied by</h2>
                <div className="mt-3 rounded-xl border border-sand-200 bg-white p-5">
                  <div className="flex flex-wrap items-start gap-4">
                    <Monogram name={supplier.businessName} src={supplier.logoUrl} size="lg" />

                    <div className="min-w-0 flex-1">
                      <p className="flex items-center gap-1.5 font-display text-base font-semibold">
                        <Link
                          to={`/suppliers/${supplier.slug ?? supplier._id}`}
                          className="hover:text-brand-700"
                        >
                          {supplier.businessName}
                        </Link>
                        {supplier.verified && (
                          <BadgeCheck className="h-4 w-4 shrink-0 text-brand-500" aria-label="Verified" />
                        )}
                      </p>

                      {supplier.rating > 0 && (
                        <Rating
                          value={supplier.rating}
                          count={supplier.reviewsCount}
                          className="mt-1.5"
                        />
                      )}

                      {supplier.description && (
                        <p className="mt-2.5 line-clamp-3 text-sm leading-relaxed text-ink-muted">
                          {supplier.description}
                        </p>
                      )}

                      <ul className="mt-3.5 grid gap-2 text-xs text-ink-soft sm:grid-cols-2">
                        {supplier.address?.city && (
                          <li className="flex items-center gap-1.5">
                            <MapPin className="h-3.5 w-3.5 shrink-0 text-ink-muted" aria-hidden />
                            {[supplier.address.city, supplier.address.state].filter(Boolean).join(', ')}
                          </li>
                        )}
                        {supplier.contact?.phone && (
                          <li className="flex items-center gap-1.5">
                            <Phone className="h-3.5 w-3.5 shrink-0 text-ink-muted" aria-hidden />
                            {supplier.contact.phone}
                          </li>
                        )}
                        {supplier.contact?.email && (
                          <li className="flex items-center gap-1.5">
                            <Mail className="h-3.5 w-3.5 shrink-0 text-ink-muted" aria-hidden />
                            <span className="truncate">{supplier.contact.email}</span>
                          </li>
                        )}
                        {supplier.leadTimeDays ? (
                          <li className="flex items-center gap-1.5">
                            <Clock className="h-3.5 w-3.5 shrink-0 text-ink-muted" aria-hidden />
                            {supplier.leadTimeDays}-day typical lead time
                          </li>
                        ) : null}
                      </ul>

                      {supplier.operatingHours?.length > 0 && (
                        <details className="mt-3.5 text-xs">
                          <summary className="cursor-pointer font-medium text-brand-600">
                            Operating hours
                          </summary>
                          <ul className="mt-2 grid gap-1 sm:grid-cols-2">
                            {supplier.operatingHours.map((hours) => (
                              <li key={hours.day} className="flex justify-between gap-3 text-ink-muted">
                                <span>{DAY_LABELS[hours.day] ?? hours.day}</span>
                                <span className={hours.closed ? 'text-danger-500' : ''}>
                                  {hours.closed ? 'Closed' : `${hours.open}–${hours.close}`}
                                </span>
                              </li>
                            ))}
                          </ul>
                        </details>
                      )}

                      <Button
                        variant="secondary"
                        size="sm"
                        icon={Factory}
                        to={`/suppliers/${supplier.slug ?? supplier._id}`}
                        className="mt-4"
                      >
                        View storefront
                      </Button>
                    </div>
                  </div>
                </div>
              </section>
            )}
          </div>

          {/* -------------------------------------------------- buy panel */}
          <div className="lg:sticky lg:top-24 lg:self-start">
            <div className="rounded-2xl border border-sand-200 bg-white p-5 shadow-card">
              <div className="mb-1.5 flex flex-wrap items-center gap-2">
                <Badge tone="brand" size="sm">
                  {categoryName(category)}
                </Badge>
                {fabricType && (
                  <Badge tone="outline" size="sm">
                    {fabricType}
                  </Badge>
                )}
                {featured && (
                  <Badge tone="dark" size="sm">
                    Featured
                  </Badge>
                )}
              </div>

              <h1 className="font-display text-2xl font-semibold leading-tight tracking-tight">
                {name}
              </h1>

              {shortDescription && (
                <p className="mt-2 text-sm leading-relaxed text-ink-muted">{shortDescription}</p>
              )}

              {rating > 0 && <Rating value={rating} count={reviewsCount} className="mt-3" />}

              {/* Price */}
              <div className="mt-5 border-t border-sand-200 pt-5">
                <div className="flex items-end gap-2.5">
                  <span className="font-display text-3xl font-semibold tabular-nums leading-none">
                    {money(effectivePrice)}
                  </span>
                  <span className="pb-0.5 text-sm text-ink-muted">per {unitShort(priceUnit)}</span>
                  {compareAtPrice > price && (
                    <span className="pb-0.5 text-sm text-ink-muted line-through">
                      {money(compareAtPrice)}
                    </span>
                  )}
                </div>

                {savedPerUnit > 0 && (
                  <p className="mt-1.5 text-xs font-medium text-success-600">
                    Bulk tier applied — saving {money(savedPerUnit)} per {unitShort(priceUnit)}
                  </p>
                )}

                {bulkTiers.length > 0 && (
                  <div className="mt-3.5 overflow-hidden rounded-lg border border-sand-200">
                    <table className="w-full text-xs">
                      <thead className="bg-sand-100">
                        <tr>
                          <th scope="col" className="px-3 py-1.5 text-left font-semibold text-ink-soft">
                            Volume
                          </th>
                          <th scope="col" className="px-3 py-1.5 text-right font-semibold text-ink-soft">
                            Rate
                          </th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-sand-200">
                        <tr className={quantity < (bulkTiers[0]?.minQty ?? Infinity) ? 'bg-brand-50' : ''}>
                          <td className="px-3 py-1.5">
                            {number(moq)}+ {unitShort(priceUnit)}
                          </td>
                          <td className="px-3 py-1.5 text-right font-medium tabular-nums">
                            {money(price)}
                          </td>
                        </tr>
                        {bulkTiers.map((tier, index) => {
                          const next = bulkTiers[index + 1];
                          const active =
                            quantity >= tier.minQty && (!next || quantity < next.minQty);
                          return (
                            <tr key={tier.minQty} className={active ? 'bg-brand-50' : ''}>
                              <td className="px-3 py-1.5">
                                {number(tier.minQty)}+ {unitShort(priceUnit)}
                              </td>
                              <td className="px-3 py-1.5 text-right font-medium tabular-nums">
                                {money(tier.price)}
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>

              {/* Stock, MOQ, lead time */}
              <dl className="mt-5 grid grid-cols-3 gap-3 border-t border-sand-200 pt-5">
                {[
                  {
                    icon: Boxes,
                    label: 'In stock',
                    value: `${number(stock)} ${unitShort(priceUnit)}`,
                    tone: inStock ? (isLowStock ? 'text-warning-600' : 'text-success-600') : 'text-danger-600',
                  },
                  { icon: ShoppingCart, label: 'MOQ', value: `${number(moq)} ${unitShort(priceUnit)}` },
                  { icon: Truck, label: 'Lead time', value: `${leadTimeDays} days` },
                ].map((item) => (
                  <div key={item.label}>
                    <dt className="flex items-center gap-1 text-2xs text-ink-muted">
                      <item.icon className="h-3 w-3" aria-hidden />
                      {item.label}
                    </dt>
                    <dd className={cn('mt-1 text-sm font-semibold tabular-nums', item.tone)}>
                      {item.value}
                    </dd>
                  </div>
                ))}
              </dl>

              {/* Colours */}
              {colors.length > 0 && (
                <div className="mt-5 border-t border-sand-200 pt-5">
                  <p className="field-label">
                    Colour
                    {selectedColor && <span className="ml-1 text-ink-muted">· {selectedColor}</span>}
                  </p>
                  <div className="flex flex-wrap gap-2">
                    {colors.map((color) => (
                      <button
                        key={color.name}
                        type="button"
                        disabled={!color.inStock}
                        onClick={() => setSelectedColor(color.name)}
                        title={color.inStock ? color.name : `${color.name} — unavailable`}
                        aria-pressed={selectedColor === color.name}
                        className={cn(
                          'flex items-center gap-2 rounded-lg border py-1.5 pl-1.5 pr-2.5 text-xs font-medium transition-all',
                          selectedColor === color.name
                            ? 'border-brand-600 bg-brand-50 text-brand-700'
                            : 'border-sand-300 bg-white text-ink-soft hover:border-brand-300',
                          !color.inStock && 'cursor-not-allowed opacity-40'
                        )}
                      >
                        <span
                          aria-hidden
                          className="h-4 w-4 rounded ring-1 ring-inset ring-ink/15"
                          style={{ backgroundColor: color.hex || '#ccc' }}
                        />
                        {color.name}
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {/* Quantity + total */}
              <div className="mt-5 border-t border-sand-200 pt-5">
                <p className="field-label">Quantity</p>
                <QuantityStepper
                  value={quantity ?? moq}
                  onChange={setQuantity}
                  min={moq}
                  max={stock > 0 ? stock : undefined}
                  unit={priceUnit}
                />

                <div className="mt-4 flex items-baseline justify-between gap-3 rounded-xl bg-sand-100 px-4 py-3">
                  <span className="text-sm text-ink-soft">Order value</span>
                  <span className="font-display text-xl font-semibold tabular-nums">
                    {money(lineTotal)}
                  </span>
                </div>
                <p className="mt-1.5 text-2xs text-ink-muted">
                  Excludes GST and freight, which are shown at checkout.
                </p>
              </div>

              {/* Actions */}
              <div className="mt-5 space-y-2.5">
                {!inStock ? (
                  <Alert tone="danger" title="Currently out of stock">
                    This supplier has no runnable stock. Ask the assistant for the nearest
                    alternatives.
                  </Alert>
                ) : (
                  <Button
                    size="lg"
                    icon={ShoppingCart}
                    className="w-full"
                    loading={isMutating}
                    onClick={handleAddToCart}
                    disabled={isAuthenticated && !isBuyer}
                  >
                    {!isAuthenticated ? 'Sign in to order' : 'Add to cart'}
                  </Button>
                )}

                {isAuthenticated && !isBuyer && (
                  <p className="text-center text-xs text-ink-muted">
                    You’re signed in as a supplier — ordering needs a buyer account.
                  </p>
                )}

                {inCart > 0 && (
                  <p className="text-center text-xs text-success-600">
                    {number(inCart)} {unitShort(priceUnit)} already in your{' '}
                    <Link to="/cart" className="font-semibold underline">
                      cart
                    </Link>
                  </p>
                )}

                <div className="grid grid-cols-2 gap-2.5">
                  <Button
                    variant="secondary"
                    icon={MessageSquare}
                    onClick={() => openWith(`Tell me about ${name}`)}
                  >
                    Ask AI
                  </Button>
                  <Button
                    variant="secondary"
                    icon={GitCompare}
                    to={`/compare?ids=${id ?? product._id}`}
                  >
                    Compare
                  </Button>
                </div>
              </div>

              {/* Certifications */}
              {certifications.length > 0 && (
                <div className="mt-5 border-t border-sand-200 pt-5">
                  <p className="field-label">Certifications</p>
                  <ul className="flex flex-wrap gap-1.5">
                    {certifications.map((cert) => (
                      <li key={cert}>
                        <Link to={`/marketplace?certification=${encodeURIComponent(cert)}`}>
                          <Badge tone="success" icon={ShieldCheck}>
                            {cert}
                          </Badge>
                        </Link>
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </div>
          </div>
        </div>
      </Container>

      {/* ------------------------------------------------------------ similar */}
      <Container className="pb-16">
        <div className="border-t border-sand-200 pt-10">
          <div className="mb-6 flex flex-wrap items-end justify-between gap-3">
            <div>
              <p className="eyebrow mb-1.5">More like this</p>
              <h2 className="font-display text-xl font-semibold tracking-tight sm:text-2xl">
                Similar fabrics
              </h2>
              <p className="mt-1.5 text-sm text-ink-muted">
                Scored on shared composition, weight, weave and price band.
              </p>
            </div>
            <Button variant="ghost" size="sm" to={`/marketplace?category=${category}`}>
              All {categoryName(category).toLowerCase()}
            </Button>
          </div>

          {similar.isLoading ? (
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              {Array.from({ length: 4 }).map((_, i) => (
                <Skeleton key={i} className="h-72" />
              ))}
            </div>
          ) : similar.data?.data?.length > 0 ? (
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              {similar.data.data.slice(0, 4).map((item) => (
                <ProductCard key={item.id ?? item._id} product={item} />
              ))}
            </div>
          ) : (
            <p className="text-sm text-ink-muted">
              Nothing closely comparable in the catalogue yet.
            </p>
          )}
        </div>
      </Container>
    </>
  );
}
