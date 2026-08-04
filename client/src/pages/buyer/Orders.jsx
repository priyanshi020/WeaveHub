import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { ArrowRight, LayoutDashboard, Package, Search, Truck, User } from 'lucide-react';
import { cn } from '../../lib/cn';
import { endpoints } from '../../lib/api';
import { formatDate, money, number, relativeDate, unitShort } from '../../lib/format';
import { Button } from '../../components/ui/Button';
import { EmptyState, ErrorState, Skeleton } from '../../components/ui/Feedback';
import { Monogram, Pagination, SmartImage } from '../../components/ui/Misc';
import { OrderProgress, OrderStatusBadge } from '../../components/ui/OrderStatus';
import { DashboardShell } from '../../components/layout/DashboardShell';

const NAV = [
  { to: '/dashboard', label: 'Overview', icon: LayoutDashboard, end: true },
  { to: '/dashboard/orders', label: 'Orders', icon: Package },
  { to: '/dashboard/profile', label: 'Profile', icon: User },
];

const SCOPES = [
  { value: '', label: 'All orders' },
  { value: 'active', label: 'In progress' },
  { value: 'past', label: 'Completed & cancelled' },
];

export default function BuyerOrders() {
  const [scope, setScope] = useState('');
  const [page, setPage] = useState(1);

  const { data, isLoading, isError, error, refetch } = useQuery({
    queryKey: ['orders', { scope, page }],
    queryFn: () => endpoints.orders.list({ scope: scope || undefined, page, limit: 8 }),
    placeholderData: (previous) => previous,
  });

  const orders = data?.data ?? [];
  const pagination = data?.pagination;

  return (
    <DashboardShell
      eyebrow="Buyer dashboard"
      title="My orders"
      description="Every order you've placed, grouped by supplier, with live fulfilment status."
      nav={NAV}
      action={
        <Button icon={Search} to="/marketplace">
          Browse fabrics
        </Button>
      }
    >
      {/* Scope filter */}
      <div className="mb-6 flex gap-1.5 overflow-x-auto pb-1 scroll-slim">
        {SCOPES.map((option) => (
          <button
            key={option.value}
            type="button"
            onClick={() => {
              setScope(option.value);
              setPage(1);
            }}
            className={cn(
              'shrink-0 rounded-lg border px-3.5 py-2 text-sm font-medium transition-colors',
              scope === option.value
                ? 'border-brand-600 bg-brand-600 text-white'
                : 'border-sand-300 bg-white text-ink-soft hover:border-brand-300'
            )}
          >
            {option.label}
          </button>
        ))}
      </div>

      {isError ? (
        <ErrorState error={error} onRetry={refetch} />
      ) : isLoading ? (
        <div className="space-y-4">
          {Array.from({ length: 3 }).map((_, i) => (
            <Skeleton key={i} className="h-48" />
          ))}
        </div>
      ) : orders.length === 0 ? (
        <EmptyState
          icon={Package}
          title={scope ? 'Nothing in this view' : 'No orders yet'}
          description={
            scope
              ? 'Try a different filter to see your other orders.'
              : 'Once you place an order it will appear here with live status from the supplier.'
          }
          action={scope ? 'Show all orders' : 'Browse the marketplace'}
          onAction={scope ? () => setScope('') : undefined}
          actionTo={scope ? undefined : '/marketplace'}
        />
      ) : (
        <>
          <p className="mb-4 text-sm text-ink-muted">
            {number(pagination?.total ?? orders.length)} order
            {(pagination?.total ?? orders.length) === 1 ? '' : 's'}
          </p>

          <div className="space-y-4">
            {orders.map((order) => (
              <article
                key={order._id}
                className="overflow-hidden rounded-xl border border-sand-200 bg-white transition-shadow hover:shadow-card"
              >
                <header className="flex flex-wrap items-start justify-between gap-3 border-b border-sand-200 bg-sand-50 px-4 py-3">
                  <div className="flex min-w-0 items-center gap-3">
                    <Monogram name={order.supplier?.businessName ?? '?'} size="sm" />
                    <div className="min-w-0">
                      <Link
                        to={`/dashboard/orders/${order._id}`}
                        className="font-mono text-sm font-semibold transition-colors hover:text-brand-700"
                      >
                        {order.orderNumber}
                      </Link>
                      <p className="mt-0.5 flex flex-wrap items-center gap-x-2 text-xs text-ink-muted">
                        <span className="truncate">{order.supplier?.businessName}</span>
                        <span aria-hidden>·</span>
                        <span>{formatDate(order.placedAt ?? order.createdAt)}</span>
                      </p>
                    </div>
                  </div>

                  <div className="flex shrink-0 items-center gap-3">
                    <OrderStatusBadge status={order.status} />
                    <p className="font-display text-lg font-semibold tabular-nums">
                      {money(order.total)}
                    </p>
                  </div>
                </header>

                {/* Line thumbnails */}
                <ul className="flex flex-wrap gap-3 px-4 py-3.5">
                  {order.items.slice(0, 4).map((item, index) => (
                    <li key={`${item.sku ?? item.name}-${index}`} className="flex items-center gap-2.5">
                      <SmartImage
                        src={item.image}
                        alt=""
                        ratio="aspect-square"
                        wrapperClassName="h-11 w-11 shrink-0 rounded-lg"
                      />
                      <span className="min-w-0">
                        <span className="block max-w-[11rem] truncate text-xs font-medium">
                          {item.name}
                        </span>
                        <span className="block text-2xs text-ink-muted">
                          {number(item.quantity)} {unitShort(item.priceUnit)}
                          {item.color && ` · ${item.color}`}
                        </span>
                      </span>
                    </li>
                  ))}
                  {order.items.length > 4 && (
                    <li className="grid h-11 w-11 shrink-0 place-items-center rounded-lg bg-sand-200 text-2xs font-semibold text-ink-soft">
                      +{order.items.length - 4}
                    </li>
                  )}
                </ul>

                <div className="border-t border-sand-200 px-4 py-3.5">
                  <OrderProgress status={order.status} compact />
                </div>

                <footer className="flex flex-wrap items-center justify-between gap-3 border-t border-sand-200 px-4 py-3">
                  <p className="flex items-center gap-1.5 text-xs text-ink-muted">
                    <Truck className="h-3.5 w-3.5 shrink-0" aria-hidden />
                    {order.status === 'completed'
                      ? `Delivered ${relativeDate(order.updatedAt)}`
                      : order.status === 'cancelled'
                        ? 'Cancelled'
                        : order.expectedDeliveryDate
                          ? `Expected ${formatDate(order.expectedDeliveryDate)}`
                          : 'Awaiting supplier confirmation'}
                  </p>
                  <Button
                    variant="secondary"
                    size="xs"
                    to={`/dashboard/orders/${order._id}`}
                    iconRight={ArrowRight}
                  >
                    Order details
                  </Button>
                </footer>
              </article>
            ))}
          </div>

          {pagination?.totalPages > 1 && (
            <Pagination
              page={page}
              totalPages={pagination.totalPages}
              onChange={setPage}
              className="mt-8"
            />
          )}
        </>
      )}
    </DashboardShell>
  );
}
