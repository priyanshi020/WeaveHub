import { useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { ArrowRight, Building2, Mail, Phone, ShoppingBag } from 'lucide-react';
import toast from 'react-hot-toast';
import { cn } from '../../lib/cn';
import { endpoints } from '../../lib/api';
import { formatDate, money, number, relativeDate, unitShort } from '../../lib/format';
import { ORDER_STATUS_META } from '../../lib/constants';
import { Button } from '../../components/ui/Button';
import { EmptyState, ErrorState, Skeleton } from '../../components/ui/Feedback';
import { Monogram, Pagination, SmartImage } from '../../components/ui/Misc';
import { OrderStatusBadge } from '../../components/ui/OrderStatus';
import { DashboardShell } from '../../components/layout/DashboardShell';
import { SUPPLIER_NAV } from './Dashboard';

const SCOPES = [
  { value: 'open', label: 'Needs action' },
  { value: '', label: 'All orders' },
  { value: 'pending', label: 'Pending', isStatus: true },
  { value: 'accepted', label: 'Accepted', isStatus: true },
  { value: 'preparing', label: 'Preparing', isStatus: true },
  { value: 'ready_for_dispatch', label: 'Ready', isStatus: true },
  { value: 'completed', label: 'Completed', isStatus: true },
];

/**
 * Incoming order queue.
 *
 * The next allowed status comes from the API (`allowedNextStatuses`) rather than
 * being re-derived here, so the buttons on a row can never offer a transition the
 * server would reject.
 */
export default function SupplierOrders() {
  const [searchParams, setSearchParams] = useSearchParams();
  const queryClient = useQueryClient();

  const statusParam = searchParams.get('status') ?? '';
  const [filter, setFilter] = useState(statusParam || 'open');
  const [page, setPage] = useState(1);

  const scope = filter === 'open' ? 'open' : undefined;
  const status = SCOPES.find((s) => s.value === filter)?.isStatus ? filter : undefined;

  const { data, isLoading, isError, error, refetch } = useQuery({
    queryKey: ['supplier', 'orders', { scope, status, page }],
    queryFn: () => endpoints.supplier.orders({ scope, status, page, limit: 10 }),
    placeholderData: (previous) => previous,
    refetchInterval: 60_000,
  });

  const advance = useMutation({
    mutationFn: ({ id, next }) => endpoints.supplier.updateOrderStatus(id, { status: next }),
    onSuccess: (res) => {
      toast.success(res.message ?? 'Order updated');
      queryClient.invalidateQueries({ queryKey: ['supplier', 'orders'] });
      queryClient.invalidateQueries({ queryKey: ['supplier', 'dashboard'] });
    },
    onError: (err) => toast.error(err.message),
  });

  const select = (value) => {
    setFilter(value);
    setPage(1);
    const next = new URLSearchParams();
    if (value && value !== 'open') next.set('status', value);
    setSearchParams(next, { replace: true });
  };

  const orders = data?.data ?? [];
  const pagination = data?.pagination;

  return (
    <DashboardShell
      eyebrow="Supplier console"
      title="Incoming orders"
      description="Confirm, prepare and dispatch. Buyers see every status change on their order timeline."
      nav={SUPPLIER_NAV}
    >
      {/* Status filter */}
      <div className="mb-5 flex gap-1.5 overflow-x-auto pb-1 scroll-slim">
        {SCOPES.map((option) => (
          <button
            key={option.value || 'all'}
            type="button"
            onClick={() => select(option.value)}
            className={cn(
              'shrink-0 rounded-lg border px-3.5 py-2 text-sm font-medium transition-colors',
              filter === option.value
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
            <Skeleton key={i} className="h-52" />
          ))}
        </div>
      ) : orders.length === 0 ? (
        <EmptyState
          icon={ShoppingBag}
          title={filter === 'open' ? 'Nothing needs your action' : 'No orders in this view'}
          description={
            filter === 'open'
              ? 'Every order has been moved along. New orders will appear here as buyers place them.'
              : 'Try a different status filter.'
          }
          action={filter !== '' ? 'Show all orders' : undefined}
          onAction={filter !== '' ? () => select('') : undefined}
        />
      ) : (
        <>
          <p className="mb-4 text-sm text-ink-muted">
            {number(pagination?.total ?? orders.length)} order
            {(pagination?.total ?? orders.length) === 1 ? '' : 's'}
          </p>

          <div className="space-y-4">
            {orders.map((order) => {
              const nextStatuses = order.allowedNextStatuses ?? [];
              const forward = nextStatuses.find((s) => s !== 'cancelled');
              const buyerName =
                order.buyer?.buyerProfile?.companyName ?? order.buyer?.name ?? 'Buyer';

              return (
                <article
                  key={order._id}
                  className={cn(
                    'overflow-hidden rounded-xl border bg-white transition-shadow hover:shadow-card',
                    order.status === 'pending' ? 'border-warning-300' : 'border-sand-200'
                  )}
                >
                  <header className="flex flex-wrap items-start justify-between gap-3 border-b border-sand-200 bg-sand-50 px-4 py-3">
                    <div className="flex min-w-0 items-center gap-3">
                      <Monogram name={buyerName} size="sm" />
                      <div className="min-w-0">
                        <Link
                          to={`/supplier/orders/${order._id}`}
                          className="font-mono text-sm font-semibold transition-colors hover:text-brand-700"
                        >
                          {order.orderNumber}
                        </Link>
                        <p className="mt-0.5 flex flex-wrap items-center gap-x-2 text-xs text-ink-muted">
                          <span className="inline-flex items-center gap-1 truncate">
                            <Building2 className="h-3 w-3 shrink-0" aria-hidden />
                            {buyerName}
                          </span>
                          <span aria-hidden>·</span>
                          <span>{relativeDate(order.placedAt ?? order.createdAt)}</span>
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

                  {/* Lines */}
                  <ul className="divide-y divide-sand-200">
                    {order.items.map((item, index) => (
                      <li
                        key={`${item.sku ?? item.name}-${index}`}
                        className="flex items-center gap-3.5 px-4 py-3"
                      >
                        <SmartImage
                          src={item.image}
                          alt=""
                          ratio="aspect-square"
                          wrapperClassName="h-11 w-11 shrink-0 rounded-lg"
                        />
                        <div className="min-w-0 flex-1">
                          <p className="truncate text-sm font-medium">{item.name}</p>
                          <p className="text-xs text-ink-muted">
                            {number(item.quantity)} {unitShort(item.priceUnit)} ×{' '}
                            {money(item.unitPrice)}
                            {item.color && ` · ${item.color}`}
                          </p>
                        </div>
                        <p className="shrink-0 text-sm font-semibold tabular-nums">
                          {money(item.lineTotal)}
                        </p>
                      </li>
                    ))}
                  </ul>

                  {/* Actions */}
                  <footer className="flex flex-wrap items-center justify-between gap-3 border-t border-sand-200 px-4 py-3">
                    <div className="min-w-0 text-xs text-ink-muted">
                      <p className="flex flex-wrap items-center gap-x-3 gap-y-1">
                        <span>
                          Ship to {order.shippingInfo?.city}, {order.shippingInfo?.state}
                        </span>
                        {order.shippingInfo?.phone && (
                          <span className="inline-flex items-center gap-1">
                            <Phone className="h-3 w-3" aria-hidden />
                            {order.shippingInfo.phone}
                          </span>
                        )}
                        {order.buyer?.email && (
                          <span className="inline-flex items-center gap-1">
                            <Mail className="h-3 w-3" aria-hidden />
                            <span className="truncate">{order.buyer.email}</span>
                          </span>
                        )}
                      </p>
                      {order.expectedDeliveryDate && (
                        <p className="mt-1">
                          Buyer expects by {formatDate(order.expectedDeliveryDate)}
                        </p>
                      )}
                    </div>

                    <div className="flex shrink-0 flex-wrap items-center gap-2">
                      <Button
                        variant="ghost"
                        size="sm"
                        to={`/supplier/orders/${order._id}`}
                        iconRight={ArrowRight}
                      >
                        Details
                      </Button>

                      {forward && (
                        <Button
                          size="sm"
                          loading={advance.isPending && advance.variables?.id === order._id}
                          onClick={() => advance.mutate({ id: order._id, next: forward })}
                        >
                          Mark {ORDER_STATUS_META[forward]?.label.toLowerCase()}
                        </Button>
                      )}
                    </div>
                  </footer>
                </article>
              );
            })}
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
