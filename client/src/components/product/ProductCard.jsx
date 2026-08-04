import { Link } from 'react-router-dom';
import { BadgeCheck, GitCompare, Layers, ShieldCheck, Zap } from 'lucide-react';
import { cn } from '../../lib/cn';
import { money, number, pricePerUnit, unitShort } from '../../lib/format';
import { useMeta } from '../../context/MetaContext';
import { Badge } from '../ui/Badge';
import { Rating, SmartImage } from '../ui/Misc';
import { Skeleton } from '../ui/Feedback';

/** Colour chips, capped so a 24-shade product doesn't overflow its card. */
function ColorStrip({ colors = [], max = 5 }) {
  if (!colors.length) return null;
  const shown = colors.slice(0, max);
  const extra = colors.length - shown.length;

  return (
    <span className="flex items-center gap-1" title={colors.map((c) => c.name).join(', ')}>
      {shown.map((color) => (
        <span
          key={color.name}
          aria-hidden
          className={cn(
            'h-3 w-3 rounded-full ring-1 ring-inset ring-ink/15',
            !color.inStock && 'opacity-35'
          )}
          style={{ backgroundColor: color.hex || '#ccc' }}
        />
      ))}
      {extra > 0 && <span className="text-2xs font-medium text-ink-muted">+{extra}</span>}
      <span className="sr-only">
        Available in {colors.length} colour{colors.length === 1 ? '' : 's'}
      </span>
    </span>
  );
}

/**
 * Marketplace product card.
 *
 * The information shown is what a sourcing buyer actually decides on: price per
 * unit, MOQ, fabric weight, lead time and stock position — not just a name and
 * a photo.
 */
export function ProductCard({
  product,
  onCompare,
  isComparing = false,
  showSupplier = true,
  className,
}) {
  const { categoryName } = useMeta();

  const {
    id,
    slug,
    name,
    price,
    priceUnit,
    compareAtPrice,
    category,
    fabricType,
    specs,
    colors,
    certifications = [],
    moq,
    stock,
    leadTimeDays,
    rating,
    reviewsCount,
    supplier,
    inStock,
    isLowStock,
    featured,
    primaryImage,
    bulkTiers = [],
  } = product;

  const discount =
    compareAtPrice > price ? Math.round(((compareAtPrice - price) / compareAtPrice) * 100) : 0;

  return (
    <article
      className={cn(
        'group relative flex flex-col overflow-hidden rounded-xl border border-sand-200 bg-white transition-all duration-200',
        'hover:-translate-y-0.5 hover:border-sand-300 hover:shadow-lift',
        className
      )}
    >
      <Link to={`/product/${slug ?? id}`} className="relative block" tabIndex={-1} aria-hidden>
        <SmartImage
          src={primaryImage}
          alt={name}
          ratio="aspect-[4/3]"
          className="transition-transform duration-500 group-hover:scale-[1.04]"
        />

        <div className="absolute left-2.5 top-2.5 flex flex-col items-start gap-1.5">
          {featured && (
            <Badge tone="dark" size="sm" icon={Zap}>
              Featured
            </Badge>
          )}
          {discount > 0 && (
            <Badge tone="accent" size="sm">
              {discount}% off
            </Badge>
          )}
        </div>

        {/* Stock position matters more than anything else on a sourcing card. */}
        <div className="absolute bottom-2.5 left-2.5">
          {!inStock ? (
            <Badge tone="danger" size="sm">
              Out of stock
            </Badge>
          ) : isLowStock ? (
            <Badge tone="warning" size="sm">
              Only {number(stock)} {unitShort(priceUnit)} left
            </Badge>
          ) : (
            <Badge tone="success" size="sm">
              {number(stock)} {unitShort(priceUnit)} in stock
            </Badge>
          )}
        </div>
      </Link>

      {onCompare && (
        <button
          type="button"
          onClick={() => onCompare(product)}
          aria-pressed={isComparing}
          aria-label={isComparing ? `Remove ${name} from comparison` : `Add ${name} to comparison`}
          title={isComparing ? 'Remove from comparison' : 'Add to comparison'}
          className={cn(
            'absolute right-2.5 top-2.5 grid h-8 w-8 place-items-center rounded-lg border transition-all',
            isComparing
              ? 'border-brand-600 bg-brand-600 text-white'
              : 'border-sand-200 bg-white/95 text-ink-soft opacity-0 backdrop-blur hover:border-brand-400 hover:text-brand-600 focus-visible:opacity-100 group-hover:opacity-100'
          )}
        >
          <GitCompare className="h-4 w-4" aria-hidden />
        </button>
      )}

      <div className="flex min-w-0 flex-1 flex-col p-3.5">
        <p className="mb-1 flex items-center gap-1.5 text-2xs font-medium uppercase tracking-label text-ink-muted">
          <span className="truncate">{categoryName(category)}</span>
          {fabricType && (
            <>
              <span aria-hidden>·</span>
              <span className="truncate">{fabricType}</span>
            </>
          )}
        </p>

        <h3 className="text-[0.9375rem] font-semibold leading-snug">
          <Link
            to={`/product/${slug ?? id}`}
            className="line-clamp-2 transition-colors hover:text-brand-700"
          >
            {name}
          </Link>
        </h3>

        {showSupplier && supplier && (
          <Link
            to={`/suppliers/${supplier.slug ?? supplier.id ?? supplier._id}`}
            className="mt-1.5 inline-flex w-fit max-w-full items-center gap-1 text-xs text-ink-muted transition-colors hover:text-brand-600"
          >
            <span className="truncate">{supplier.businessName}</span>
            {supplier.verified && (
              <BadgeCheck className="h-3.5 w-3.5 shrink-0 text-brand-500" aria-label="Verified supplier" />
            )}
          </Link>
        )}

        {/* Specs a buyer scans: weight, width, certification count. */}
        <div className="mt-2.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-ink-soft">
          {specs?.gsm ? (
            <span className="inline-flex items-center gap-1">
              <Layers className="h-3 w-3 text-ink-muted" aria-hidden />
              {specs.gsm} GSM
            </span>
          ) : null}
          {specs?.width ? <span>{specs.width}″ wide</span> : null}
          {certifications.length > 0 && (
            <span
              className="inline-flex items-center gap-1 text-success-600"
              title={certifications.join(', ')}
            >
              <ShieldCheck className="h-3 w-3" aria-hidden />
              {certifications.length === 1 ? certifications[0] : `${certifications.length} certs`}
            </span>
          )}
        </div>

        <div className="mt-3 flex items-center justify-between gap-2">
          {colors?.length > 0 ? <ColorStrip colors={colors} /> : <span />}
          {rating > 0 && <Rating value={rating} count={reviewsCount} showValue={false} />}
        </div>

        {/* Price block pinned to the bottom so cards in a row align. */}
        <div className="mt-auto pt-3.5">
          <div className="flex items-end justify-between gap-2 border-t border-sand-200 pt-3">
            <div className="min-w-0">
              <p className="flex items-baseline gap-1.5">
                <span className="font-display text-lg font-semibold leading-none tabular-nums">
                  {money(price)}
                </span>
                <span className="text-xs text-ink-muted">/{unitShort(priceUnit)}</span>
              </p>
              {compareAtPrice > price && (
                <p className="mt-1 text-2xs text-ink-muted line-through">{money(compareAtPrice)}</p>
              )}
              {bulkTiers.length > 0 && (
                <p className="mt-1 text-2xs font-medium text-success-600">
                  {pricePerUnit(bulkTiers[bulkTiers.length - 1].price, priceUnit)} at{' '}
                  {number(bulkTiers[bulkTiers.length - 1].minQty)}+
                </p>
              )}
            </div>

            <div className="shrink-0 text-right">
              <p className="text-2xs text-ink-muted">
                MOQ {number(moq)} {unitShort(priceUnit)}
              </p>
              {leadTimeDays ? (
                <p className="mt-0.5 text-2xs text-ink-muted">{leadTimeDays}d lead</p>
              ) : null}
            </div>
          </div>
        </div>
      </div>
    </article>
  );
}

/** Matches the card's shape so the grid doesn't reflow when data lands. */
export function ProductCardSkeleton() {
  return (
    <div className="flex flex-col overflow-hidden rounded-xl border border-sand-200 bg-white">
      <Skeleton className="aspect-[4/3] rounded-none" />
      <div className="flex flex-1 flex-col gap-2.5 p-3.5">
        <Skeleton className="h-2.5 w-24" />
        <Skeleton className="h-4 w-full" />
        <Skeleton className="h-4 w-2/3" />
        <Skeleton className="h-3 w-32" />
        <div className="mt-auto flex items-end justify-between gap-2 border-t border-sand-200 pt-3">
          <Skeleton className="h-6 w-20" />
          <Skeleton className="h-3 w-16" />
        </div>
      </div>
    </div>
  );
}

/** Compact horizontal card — used in the cart, order lines and AI results. */
export function ProductRow({ product, className, trailing }) {
  const { categoryName } = useMeta();

  return (
    <div className={cn('flex items-center gap-3', className)}>
      <Link to={`/product/${product.slug ?? product.id}`} className="shrink-0">
        <SmartImage
          src={product.primaryImage ?? product.image}
          alt={product.name}
          ratio="aspect-square"
          wrapperClassName="h-14 w-14 rounded-lg"
        />
      </Link>
      <div className="min-w-0 flex-1">
        <Link
          to={`/product/${product.slug ?? product.id}`}
          className="line-clamp-1 text-sm font-semibold transition-colors hover:text-brand-700"
        >
          {product.name}
        </Link>
        <p className="mt-0.5 truncate text-xs text-ink-muted">
          {[product.supplier?.businessName, categoryName(product.category)].filter(Boolean).join(' · ')}
        </p>
        <p className="mt-1 text-sm font-semibold tabular-nums">
          {pricePerUnit(product.price, product.priceUnit)}
        </p>
      </div>
      {trailing}
    </div>
  );
}

export default ProductCard;
