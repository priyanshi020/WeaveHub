import { Link } from 'react-router-dom';
import {
  AlertTriangle,
  ArrowRight,
  BadgeCheck,
  Clock,
  ShoppingBag,
  Sparkles,
  Trash2,
  Truck,
} from 'lucide-react';
import { cn } from '../lib/cn';
import { money, number, pluralise, unitShort } from '../lib/format';
import { useCart } from '../context/CartContext';
import { useAssistant } from '../context/AssistantContext';
import { Button } from '../components/ui/Button';
import { Badge } from '../components/ui/Badge';
import { Alert, EmptyState, PageLoader } from '../components/ui/Feedback';
import { Container, Monogram, SmartImage } from '../components/ui/Misc';
import { QuantityStepper } from '../components/ui/QuantityStepper';

export default function Cart() {
  const { cart, isLoading, isMutating, updateItem, removeItem, clearCart } = useCart();
  const { openWith } = useAssistant();

  if (isLoading) return <PageLoader label="Loading your cart" />;

  if (!cart.items.length) {
    return (
      <Container className="py-16">
        <EmptyState
          icon={ShoppingBag}
          title="Your cart is empty"
          description="Browse the marketplace, or tell the assistant what you need and it will pull matching fabrics from live inventory."
          action="Browse fabrics"
          actionTo="/marketplace"
        >
          <Button
            variant="ghost"
            size="sm"
            icon={Sparkles}
            className="mt-3"
            onClick={() => openWith('What fabrics do you recommend for me?')}
          >
            Ask the assistant instead
          </Button>
        </EmptyState>
      </Container>
    );
  }

  return (
    <Container className="py-8 lg:py-10">
      <div className="mb-7 flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="eyebrow mb-1.5">Your cart</p>
          <h1 className="font-display text-2xl font-semibold tracking-tight sm:text-3xl">
            {pluralise(cart.lineCount, 'line')} · {number(cart.itemCount)} units
          </h1>
          <p className="mt-1.5 text-sm text-ink-muted">
            Orders are placed per supplier, so this cart will become{' '}
            {pluralise(cart.groups.length, 'order')} at checkout.
          </p>
        </div>

        <Button variant="ghost" size="sm" icon={Trash2} onClick={clearCart} disabled={isMutating}>
          Clear cart
        </Button>
      </div>

      {cart.hasIssues && (
        <Alert tone="warning" title="Some lines need attention" className="mb-6">
          Stock, pricing or minimum order quantities have changed since you added these. Fix the
          highlighted lines before checking out.
        </Alert>
      )}

      <div className="grid gap-8 lg:grid-cols-[1fr_21rem]">
        {/* --------------------------------------------------- lines by supplier */}
        <div className="min-w-0 space-y-5">
          {cart.groups.map((group) => (
            <section
              key={group.supplier?.id ?? 'unknown'}
              className="overflow-hidden rounded-xl border border-sand-200 bg-white"
            >
              <header className="flex flex-wrap items-center gap-3 border-b border-sand-200 bg-sand-50 px-4 py-3">
                <Monogram
                  name={group.supplier?.businessName ?? 'Supplier'}
                  src={group.supplier?.logoUrl}
                  size="sm"
                />
                <div className="min-w-0 flex-1">
                  <p className="flex items-center gap-1.5 truncate text-sm font-semibold">
                    {group.supplier ? (
                      <Link
                        to={`/suppliers/${group.supplier.slug ?? group.supplier.id}`}
                        className="truncate hover:text-brand-700"
                      >
                        {group.supplier.businessName}
                      </Link>
                    ) : (
                      'Unknown supplier'
                    )}
                    <BadgeCheck className="h-3.5 w-3.5 shrink-0 text-brand-500" aria-hidden />
                  </p>
                  {group.supplier?.leadTimeDays ? (
                    <p className="flex items-center gap-1 text-xs text-ink-muted">
                      <Clock className="h-3 w-3" aria-hidden />
                      {group.supplier.leadTimeDays}-day lead time
                    </p>
                  ) : null}
                </div>
                <p className="shrink-0 text-right">
                  <span className="block text-2xs text-ink-muted">Subtotal</span>
                  <span className="block text-sm font-semibold tabular-nums">
                    {money(group.subtotal)}
                  </span>
                </p>
              </header>

              <ul className="divide-y divide-sand-200">
                {group.items.map((item) => (
                  <li key={item.id} className="p-4">
                    <div className="flex gap-4">
                      <Link to={`/product/${item.slug ?? item.productId}`} className="shrink-0">
                        <SmartImage
                          src={item.image}
                          alt={item.name}
                          ratio="aspect-square"
                          wrapperClassName="h-20 w-20 rounded-lg sm:h-24 sm:w-24"
                        />
                      </Link>

                      <div className="min-w-0 flex-1">
                        <div className="flex items-start justify-between gap-3">
                          <div className="min-w-0">
                            <Link
                              to={`/product/${item.slug ?? item.productId}`}
                              className="line-clamp-2 text-sm font-semibold transition-colors hover:text-brand-700"
                            >
                              {item.name}
                            </Link>
                            <p className="mt-1 flex flex-wrap items-center gap-x-2 text-xs text-ink-muted">
                              {item.fabricType && <span>{item.fabricType}</span>}
                              {item.color && (
                                <>
                                  <span aria-hidden>·</span>
                                  <span>{item.color}</span>
                                </>
                              )}
                            </p>
                          </div>

                          <button
                            type="button"
                            onClick={() => removeItem(item.id)}
                            disabled={isMutating}
                            aria-label={`Remove ${item.name}`}
                            className="grid h-8 w-8 shrink-0 place-items-center rounded-lg text-ink-muted transition-colors hover:bg-danger-50 hover:text-danger-600 disabled:opacity-50"
                          >
                            <Trash2 className="h-4 w-4" aria-hidden />
                          </button>
                        </div>

                        <div className="mt-3 flex flex-wrap items-end justify-between gap-3">
                          <QuantityStepper
                            value={item.quantity}
                            onChange={(quantity) => updateItem(item.id, { quantity })}
                            min={item.moq}
                            max={item.stock > 0 ? item.stock : undefined}
                            unit={item.priceUnit}
                            size="sm"
                            disabled={isMutating}
                          />

                          <div className="text-right">
                            <p className="text-xs text-ink-muted">
                              {money(item.unitPrice)}/{unitShort(item.priceUnit)}
                            </p>
                            <p className="font-display text-lg font-semibold tabular-nums">
                              {money(item.lineTotal)}
                            </p>
                          </div>
                        </div>

                        {item.issues?.length > 0 && (
                          <ul className="mt-3 space-y-1">
                            {item.issues.map((issue) => (
                              <li
                                key={issue}
                                className="flex items-start gap-1.5 text-xs text-warning-700"
                              >
                                <AlertTriangle className="mt-0.5 h-3 w-3 shrink-0" aria-hidden />
                                {issue}
                              </li>
                            ))}
                          </ul>
                        )}
                      </div>
                    </div>
                  </li>
                ))}
              </ul>
            </section>
          ))}

          <div className="flex flex-wrap gap-3">
            <Button variant="secondary" size="sm" to="/marketplace">
              Continue shopping
            </Button>
            <Button
              variant="ghost"
              size="sm"
              icon={Sparkles}
              onClick={() => openWith('Anything cheaper than what I have in my cart?')}
            >
              Ask for cheaper alternatives
            </Button>
          </div>
        </div>

        {/* ---------------------------------------------------------- summary */}
        <aside className="lg:sticky lg:top-24 lg:self-start">
          <div className="rounded-xl border border-sand-200 bg-white p-5 shadow-card">
            <h2 className="font-display text-lg font-semibold">Order summary</h2>

            <dl className="mt-4 space-y-2.5 border-b border-sand-200 pb-4 text-sm">
              <div className="flex justify-between gap-3">
                <dt className="text-ink-muted">Subtotal</dt>
                <dd className="font-medium tabular-nums">{money(cart.subtotal)}</dd>
              </div>
              <div className="flex justify-between gap-3">
                <dt className="flex items-center gap-1.5 text-ink-muted">
                  <Truck className="h-3.5 w-3.5" aria-hidden />
                  Freight
                  <span className="text-2xs">({cart.groups.length} × ₹500)</span>
                </dt>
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

            <Button
              size="lg"
              to="/checkout"
              iconRight={ArrowRight}
              className="w-full"
              disabled={cart.hasIssues}
            >
              Proceed to checkout
            </Button>

            {cart.hasIssues && (
              <p className="mt-2.5 text-center text-xs text-warning-700">
                Resolve the flagged lines to continue.
              </p>
            )}

            <ul className="mt-5 space-y-2 border-t border-sand-200 pt-4 text-xs text-ink-muted">
              <li className="flex items-start gap-2">
                <Badge tone="neutral" size="sm" className="shrink-0">
                  1
                </Badge>
                Payments are out of scope in this prototype — orders are placed on invoice terms.
              </li>
              <li className="flex items-start gap-2">
                <Badge tone="neutral" size="sm" className="shrink-0">
                  2
                </Badge>
                Each supplier receives and fulfils their own order independently.
              </li>
            </ul>
          </div>

          {/* Per-supplier split preview */}
          <div className={cn('mt-5 rounded-xl border border-sand-200 bg-sand-100/60 p-4')}>
            <p className="eyebrow mb-2.5">Will become</p>
            <ul className="space-y-2">
              {cart.groups.map((group, index) => (
                <li
                  key={group.supplier?.id ?? index}
                  className="flex items-center justify-between gap-3 text-xs"
                >
                  <span className="min-w-0 truncate text-ink-soft">
                    Order {index + 1} · {group.supplier?.businessName ?? 'Unknown'}
                  </span>
                  <span className="shrink-0 font-semibold tabular-nums">
                    {money(group.subtotal)}
                  </span>
                </li>
              ))}
            </ul>
          </div>
        </aside>
      </div>
    </Container>
  );
}
