import { Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import {
  Area,
  AreaChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  AlertTriangle,
  ArrowRight,
  Boxes,
  Clock,
  IndianRupee,
  LayoutDashboard,
  Package,
  PackageCheck,
  Plus,
  ShoppingBag,
  Store,
  TrendingUp,
} from 'lucide-react';
import { cn } from '../../lib/cn';
import { endpoints } from '../../lib/api';
import { money, moneyCompact, number, relativeDate, unitShort } from '../../lib/format';
import { ORDER_STATUS, ORDER_STATUS_META } from '../../lib/constants';
import { useAuth } from '../../context/AuthContext';
import { Button } from '../../components/ui/Button';
import { Badge } from '../../components/ui/Badge';
import { EmptyState, ErrorState, Skeleton } from '../../components/ui/Feedback';
import { Monogram, Stat } from '../../components/ui/Misc';
import { OrderStatusBadge } from '../../components/ui/OrderStatus';
import { DashboardShell } from '../../components/layout/DashboardShell';

export const SUPPLIER_NAV = [
  { to: '/supplier', label: 'Overview', icon: LayoutDashboard, end: true },
  { to: '/supplier/products', label: 'Inventory', icon: Package },
  { to: '/supplier/orders', label: 'Orders', icon: ShoppingBag },
  { to: '/supplier/profile', label: 'Business profile', icon: Store },
];

export default function SupplierDashboard() {
  const { supplier, user } = useAuth();

  const { data, isLoading, isError, error, refetch } = useQuery({
    queryKey: ['supplier', 'dashboard'],
    queryFn: () => endpoints.supplier.dashboard(),
    refetchInterval: 60_000,
  });

  const dashboard = data?.data;

  if (isError) {
    return (
      <DashboardShell eyebrow="Supplier console" title="Dashboard" nav={SUPPLIER_NAV}>
        <ErrorState error={error} onRetry={refetch} />
      </DashboardShell>
    );
  }

  const products = dashboard?.products;
  const orders = dashboard?.orders;
  const alerts = dashboard?.inventoryAlerts ?? [];
  const trend = dashboard?.revenueTrend ?? [];

  return (
    <DashboardShell
      eyebrow="Supplier console"
      title={supplier?.businessName ?? 'Your business'}
      description={
        supplier?.onboardingCompleted
          ? `Signed in as ${user?.name}. Here's what's happening across your catalogue and orders.`
          : 'Finish your business profile so buyers can find you.'
      }
      nav={SUPPLIER_NAV}
      action={
        <>
          <Button variant="secondary" icon={Store} to={`/suppliers/${supplier?.slug ?? ''}`}>
            View storefront
          </Button>
          <Button icon={Plus} to="/supplier/products/new">
            Add fabric
          </Button>
        </>
      }
    >
      {/* Headline stats */}
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {isLoading ? (
          Array.from({ length: 4 }).map((_, i) => <Skeleton key={i} className="h-28" />)
        ) : (
          <>
            <Stat
              label="Total products"
              value={number(products.total)}
              icon={Package}
              tone="brand"
              hint={`${number(products.active)} active · ${number(products.drafts)} draft`}
            />
            <Stat
              label="Pending orders"
              value={number(orders.pending)}
              icon={Clock}
              tone={orders.pending > 0 ? 'warning' : 'neutral'}
              hint={
                orders.pending > 0 ? 'Waiting on your confirmation' : 'Nothing awaiting action'
              }
            />
            <Stat
              label="Revenue"
              value={moneyCompact(orders.revenue)}
              icon={IndianRupee}
              tone="success"
              hint={`${number(orders.total)} orders all time`}
            />
            <Stat
              label="Inventory value"
              value={moneyCompact(products.inventoryValue)}
              icon={Boxes}
              tone="accent"
              hint={`${number(products.totalStock)} units on hand`}
            />
          </>
        )}
      </div>

      {/* Order pipeline */}
      {!isLoading && (
        <section className="mt-8">
          <div className="mb-4 flex flex-wrap items-end justify-between gap-3">
            <div>
              <h2 className="font-display text-xl font-semibold tracking-tight">Order pipeline</h2>
              <p className="mt-1 text-sm text-ink-muted">
                {number(orders.inProgress)} order{orders.inProgress === 1 ? '' : 's'} in progress.
              </p>
            </div>
            <Button variant="ghost" size="sm" to="/supplier/orders" iconRight={ArrowRight}>
              Manage orders
            </Button>
          </div>

          <div className="grid gap-3 sm:grid-cols-3 lg:grid-cols-5">
            {[
              ORDER_STATUS.PENDING,
              ORDER_STATUS.ACCEPTED,
              ORDER_STATUS.PREPARING,
              ORDER_STATUS.READY,
              ORDER_STATUS.COMPLETED,
            ].map((status) => {
              const count = orders.byStatus?.[status] ?? 0;
              const meta = ORDER_STATUS_META[status];
              return (
                <Link
                  key={status}
                  to={`/supplier/orders?status=${status}`}
                  className={cn(
                    'rounded-xl border bg-white p-4 transition-all hover:-translate-y-0.5 hover:shadow-card',
                    count > 0 && status === ORDER_STATUS.PENDING
                      ? 'border-warning-200 bg-warning-50/50'
                      : 'border-sand-200'
                  )}
                >
                  <p className="font-display text-2xl font-semibold tabular-nums leading-none">
                    {number(count)}
                  </p>
                  <p className="mt-1.5 text-xs font-medium text-ink-soft">{meta.label}</p>
                  <p className="mt-0.5 text-2xs leading-snug text-ink-muted">{meta.description}</p>
                </Link>
              );
            })}
          </div>
        </section>
      )}

      <div className="mt-8 grid gap-8 lg:grid-cols-[1.4fr_1fr]">
        {/* -------------------------------------------------------- revenue chart */}
        <section className="min-w-0">
          <div className="mb-4">
            <h2 className="font-display text-xl font-semibold tracking-tight">Last 30 days</h2>
            <p className="mt-1 text-sm text-ink-muted">Order value received, excluding cancellations.</p>
          </div>

          <div className="rounded-xl border border-sand-200 bg-white p-4 sm:p-5">
            {isLoading ? (
              <Skeleton className="h-56" />
            ) : trend.length === 0 ? (
              <div className="flex h-56 flex-col items-center justify-center gap-2 text-center">
                <TrendingUp className="h-6 w-6 text-sand-400" aria-hidden />
                <p className="text-sm text-ink-muted">No orders in the last 30 days yet.</p>
              </div>
            ) : (
              <div className="h-56 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart data={trend} margin={{ top: 5, right: 5, bottom: 0, left: -12 }}>
                    <defs>
                      <linearGradient id="revenue" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="0%" stopColor="#2f4763" stopOpacity={0.28} />
                        <stop offset="100%" stopColor="#2f4763" stopOpacity={0.02} />
                      </linearGradient>
                    </defs>
                    <CartesianGrid strokeDasharray="3 3" stroke="#eae4d9" vertical={false} />
                    <XAxis
                      dataKey="date"
                      tick={{ fontSize: 11, fill: '#79716a' }}
                      tickFormatter={(value) =>
                        new Date(value).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' })
                      }
                      stroke="#d9d0c0"
                      tickLine={false}
                    />
                    <YAxis
                      tick={{ fontSize: 11, fill: '#79716a' }}
                      tickFormatter={(value) => moneyCompact(value)}
                      stroke="#d9d0c0"
                      tickLine={false}
                      axisLine={false}
                      width={62}
                    />
                    <Tooltip
                      contentStyle={{
                        borderRadius: 12,
                        border: '1px solid #eae4d9',
                        fontSize: 12,
                        boxShadow: '0 8px 24px -8px rgba(27,24,21,0.18)',
                      }}
                      formatter={(value, name) =>
                        name === 'revenue' ? [money(value), 'Revenue'] : [value, 'Orders']
                      }
                      labelFormatter={(value) =>
                        new Date(value).toLocaleDateString('en-IN', {
                          day: 'numeric',
                          month: 'long',
                          year: 'numeric',
                        })
                      }
                    />
                    <Area
                      type="monotone"
                      dataKey="revenue"
                      stroke="#2f4763"
                      strokeWidth={2}
                      fill="url(#revenue)"
                    />
                  </AreaChart>
                </ResponsiveContainer>
              </div>
            )}
          </div>

          {/* Recent orders */}
          <div className="mt-8">
            <div className="mb-4 flex items-end justify-between gap-3">
              <h2 className="font-display text-xl font-semibold tracking-tight">Recent orders</h2>
              <Button variant="ghost" size="sm" to="/supplier/orders" iconRight={ArrowRight}>
                All orders
              </Button>
            </div>

            {isLoading ? (
              <Skeleton className="h-64" />
            ) : dashboard.recentOrders?.length ? (
              <div className="overflow-hidden rounded-xl border border-sand-200 bg-white">
                <ul className="divide-y divide-sand-200">
                  {dashboard.recentOrders.map((order) => (
                    <li key={order._id}>
                      <Link
                        to={`/supplier/orders/${order._id}`}
                        className="flex flex-wrap items-center gap-3 p-4 transition-colors hover:bg-sand-50"
                      >
                        <Monogram
                          name={order.buyer?.buyerProfile?.companyName ?? order.buyer?.name ?? '?'}
                          size="sm"
                        />
                        <div className="min-w-0 flex-1">
                          <p className="font-mono text-sm font-semibold">{order.orderNumber}</p>
                          <p className="mt-0.5 truncate text-xs text-ink-muted">
                            {order.buyer?.buyerProfile?.companyName ?? order.buyer?.name} ·{' '}
                            {order.items.length} line{order.items.length === 1 ? '' : 's'} ·{' '}
                            {relativeDate(order.createdAt)}
                          </p>
                        </div>
                        <div className="flex shrink-0 items-center gap-3">
                          <OrderStatusBadge status={order.status} size="sm" withIcon={false} />
                          <p className="w-24 text-right text-sm font-semibold tabular-nums">
                            {money(order.total)}
                          </p>
                        </div>
                      </Link>
                    </li>
                  ))}
                </ul>
              </div>
            ) : (
              <EmptyState
                icon={ShoppingBag}
                title="No orders yet"
                description="Once buyers order from your catalogue, they'll appear here for you to confirm and fulfil."
              />
            )}
          </div>
        </section>

        {/* ------------------------------------------------------ inventory alerts */}
        <aside className="space-y-5">
          <section>
            <div className="mb-4 flex items-end justify-between gap-3">
              <div>
                <h2 className="font-display text-xl font-semibold tracking-tight">Inventory alerts</h2>
                <p className="mt-1 text-sm text-ink-muted">At or below your threshold.</p>
              </div>
              {alerts.length > 0 && (
                <Badge tone={alerts.some((a) => a.severity === 'critical') ? 'danger' : 'warning'}>
                  {alerts.length}
                </Badge>
              )}
            </div>

            {isLoading ? (
              <Skeleton className="h-64" />
            ) : alerts.length === 0 ? (
              <div className="flex flex-col items-center justify-center rounded-xl border border-success-100 bg-success-50/60 px-5 py-10 text-center">
                <PackageCheck className="mb-2.5 h-6 w-6 text-success-600" aria-hidden />
                <p className="text-sm font-semibold text-success-700">Stock levels look healthy</p>
                <p className="mt-1 text-xs text-success-700/80">
                  Nothing has fallen below its low-stock threshold.
                </p>
              </div>
            ) : (
              <div className="overflow-hidden rounded-xl border border-sand-200 bg-white">
                <ul className="divide-y divide-sand-200">
                  {alerts.map((alert) => (
                    <li key={alert.id} className="flex items-center gap-3 p-3.5">
                      <span
                        className={cn(
                          'grid h-9 w-9 shrink-0 place-items-center rounded-lg',
                          alert.severity === 'critical'
                            ? 'bg-danger-100 text-danger-600'
                            : 'bg-warning-100 text-warning-600'
                        )}
                      >
                        <AlertTriangle className="h-4 w-4" aria-hidden />
                      </span>

                      <div className="min-w-0 flex-1">
                        <Link
                          to={`/supplier/products/${alert.id}/edit`}
                          className="line-clamp-1 text-sm font-medium transition-colors hover:text-brand-700"
                        >
                          {alert.name}
                        </Link>
                        <p className="mt-0.5 text-xs text-ink-muted">
                          {alert.stock === 0
                            ? 'Out of stock'
                            : `${number(alert.stock)} ${unitShort(alert.priceUnit)} left`}
                          {' · threshold '}
                          {number(alert.lowStockThreshold)}
                        </p>
                      </div>

                      <Button variant="secondary" size="xs" to={`/supplier/products/${alert.id}/edit`}>
                        Restock
                      </Button>
                    </li>
                  ))}
                </ul>

                <div className="border-t border-sand-200 p-3">
                  <Button
                    variant="ghost"
                    size="sm"
                    to="/supplier/products?lowStock=true"
                    className="w-full"
                  >
                    Review all low stock
                  </Button>
                </div>
              </div>
            )}
          </section>

          {/* Catalogue breakdown */}
          {!isLoading && (
            <section className="card p-5">
              <h2 className="font-display text-base font-semibold">Catalogue</h2>
              <dl className="mt-3 space-y-2.5 text-sm">
                {[
                  { label: 'Active and buyable', value: products.active, tone: 'text-success-600' },
                  { label: 'Out of stock', value: products.outOfStock, tone: 'text-danger-600' },
                  { label: 'Drafts', value: products.drafts, tone: 'text-ink-muted' },
                ].map((row) => (
                  <div key={row.label} className="flex items-center justify-between gap-3">
                    <dt className="text-ink-muted">{row.label}</dt>
                    <dd className={cn('font-semibold tabular-nums', row.tone)}>
                      {number(row.value)}
                    </dd>
                  </div>
                ))}
              </dl>

              <div className="mt-4 flex gap-2 border-t border-sand-200 pt-4">
                <Button variant="secondary" size="sm" to="/supplier/products" className="flex-1">
                  Manage
                </Button>
                <Button size="sm" icon={Plus} to="/supplier/products/new" className="flex-1">
                  Add
                </Button>
              </div>
            </section>
          )}
        </aside>
      </div>
    </DashboardShell>
  );
}
