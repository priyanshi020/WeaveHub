import { Link, Navigate, useLocation } from 'react-router-dom';
import { ArrowRight, Check, Clock, FileText, MapPin, Package, Truck } from 'lucide-react';
import { formatDate, money, number, unitShort } from '../lib/format';
import { Button } from '../components/ui/Button';
import { Alert } from '../components/ui/Feedback';
import { Container, SmartImage } from '../components/ui/Misc';
import { OrderStatusBadge } from '../components/ui/OrderStatus';

/**
 * Post-checkout confirmation.
 *
 * Orders arrive via router state from the checkout call rather than being
 * re-fetched — the response already carries everything, and a page refresh
 * correctly falls back to the orders list rather than re-showing a stale success
 * screen.
 */
export default function OrderConfirmation() {
  const location = useLocation();
  const orders = location.state?.orders;

  if (!orders?.length) return <Navigate to="/dashboard/orders" replace />;

  const grandTotal = orders.reduce((sum, order) => sum + (order.total ?? 0), 0);
  const totalUnits = orders.reduce(
    (sum, order) => sum + order.items.reduce((s, i) => s + i.quantity, 0),
    0
  );

  return (
    <Container size="narrow" className="py-10 lg:py-14">
      {/* Success */}
      <div className="mb-8 text-center">
        <span className="mx-auto mb-5 grid h-14 w-14 animate-scale-in place-items-center rounded-full bg-success-500 text-white shadow-lift">
          <Check className="h-7 w-7" aria-hidden strokeWidth={2.5} />
        </span>

        <h1 className="font-display text-2xl font-semibold tracking-tight sm:text-3xl">
          {orders.length > 1 ? `${orders.length} orders placed` : 'Order placed'}
        </h1>
        <p className="mx-auto mt-2.5 max-w-lg text-sm leading-relaxed text-ink-muted">
          {orders.length > 1
            ? 'Your cart spanned several suppliers, so it was split into one order each. Every supplier confirms and fulfils independently.'
            : 'The supplier has been notified and will confirm shortly. You can track progress from your dashboard.'}
        </p>
      </div>

      {/* Totals */}
      <dl className="mb-7 grid grid-cols-3 gap-4 rounded-xl border border-sand-200 bg-white p-5">
        {[
          { label: 'Orders raised', value: number(orders.length) },
          { label: 'Total units', value: number(totalUnits) },
          { label: 'Order value', value: money(grandTotal) },
        ].map((stat) => (
          <div key={stat.label} className="text-center">
            <dt className="text-2xs text-ink-muted">{stat.label}</dt>
            <dd className="mt-1 font-display text-xl font-semibold tabular-nums sm:text-2xl">
              {stat.value}
            </dd>
          </div>
        ))}
      </dl>

      {/* Orders */}
      <div className="space-y-5">
        {orders.map((order) => (
          <section
            key={order._id ?? order.id}
            className="overflow-hidden rounded-xl border border-sand-200 bg-white"
          >
            <header className="flex flex-wrap items-center justify-between gap-3 border-b border-sand-200 bg-sand-50 px-4 py-3">
              <div className="min-w-0">
                <p className="font-mono text-sm font-semibold">{order.orderNumber}</p>
                <p className="mt-0.5 truncate text-xs text-ink-muted">
                  {order.supplier?.businessName}
                </p>
              </div>
              <OrderStatusBadge status={order.status} />
            </header>

            <ul className="divide-y divide-sand-200">
              {order.items.map((item, index) => (
                <li key={`${item.sku ?? item.name}-${index}`} className="flex items-center gap-3.5 px-4 py-3">
                  <SmartImage
                    src={item.image}
                    alt=""
                    ratio="aspect-square"
                    wrapperClassName="h-12 w-12 shrink-0 rounded-lg"
                  />
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-medium">{item.name}</p>
                    <p className="text-xs text-ink-muted">
                      {number(item.quantity)} {unitShort(item.priceUnit)} × {money(item.unitPrice)}
                      {item.color && ` · ${item.color}`}
                    </p>
                  </div>
                  <p className="shrink-0 text-sm font-semibold tabular-nums">
                    {money(item.lineTotal)}
                  </p>
                </li>
              ))}
            </ul>

            <div className="grid gap-4 border-t border-sand-200 px-4 py-3.5 sm:grid-cols-2">
              <ul className="space-y-1.5 text-xs text-ink-muted">
                {order.expectedDeliveryDate && (
                  <li className="flex items-center gap-1.5">
                    <Truck className="h-3.5 w-3.5 shrink-0" aria-hidden />
                    Expected by {formatDate(order.expectedDeliveryDate)}
                  </li>
                )}
                {order.supplier?.leadTimeDays ? (
                  <li className="flex items-center gap-1.5">
                    <Clock className="h-3.5 w-3.5 shrink-0" aria-hidden />
                    {order.supplier.leadTimeDays}-day lead time
                  </li>
                ) : null}
                {order.shippingInfo?.city && (
                  <li className="flex items-center gap-1.5">
                    <MapPin className="h-3.5 w-3.5 shrink-0" aria-hidden />
                    {order.shippingInfo.city}, {order.shippingInfo.state}
                  </li>
                )}
              </ul>

              <dl className="space-y-1 text-xs sm:text-right">
                <div className="flex justify-between gap-3 sm:justify-end">
                  <dt className="text-ink-muted">Subtotal</dt>
                  <dd className="tabular-nums sm:w-24">{money(order.subtotal)}</dd>
                </div>
                <div className="flex justify-between gap-3 sm:justify-end">
                  <dt className="text-ink-muted">Freight + GST</dt>
                  <dd className="tabular-nums sm:w-24">
                    {money((order.shippingFee ?? 0) + (order.tax ?? 0))}
                  </dd>
                </div>
                <div className="flex justify-between gap-3 border-t border-sand-200 pt-1 font-semibold sm:justify-end">
                  <dt>Total</dt>
                  <dd className="tabular-nums sm:w-24">{money(order.total)}</dd>
                </div>
              </dl>
            </div>

            <footer className="border-t border-sand-200 px-4 py-3">
              <Button
                variant="secondary"
                size="sm"
                to={`/dashboard/orders/${order._id ?? order.id}`}
                iconRight={ArrowRight}
              >
                Track this order
              </Button>
            </footer>
          </section>
        ))}
      </div>

      <Alert tone="info" title="What happens next" icon={FileText} className="mt-7">
        Each supplier reviews and accepts the order, then moves it through preparing and ready for
        dispatch. You’ll see every status change on the order timeline. Payments and logistics are
        outside the scope of this prototype.
      </Alert>

      <div className="mt-7 flex flex-wrap justify-center gap-3">
        <Button to="/dashboard/orders" icon={Package}>
          View all my orders
        </Button>
        <Button variant="secondary" to="/marketplace">
          Continue sourcing
        </Button>
      </div>

      <p className="mt-6 text-center text-xs text-ink-muted">
        A copy of each order is available any time from{' '}
        <Link to="/dashboard" className="font-medium text-brand-600 hover:underline">
          your dashboard
        </Link>
        .
      </p>
    </Container>
  );
}
