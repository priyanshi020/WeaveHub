import { Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import {
  ArrowRight,
  Building2,
  IndianRupee,
  LayoutDashboard,
  Package,
  ShoppingBag,
  Sparkles,
  Truck,
  User,
} from 'lucide-react';
import { endpoints } from '../../lib/api';
import { formatDate, money, moneyCompact, number, relativeDate } from '../../lib/format';
import { useAuth } from '../../context/AuthContext';
import { useCart } from '../../context/CartContext';
import { useMeta } from '../../context/MetaContext';
import { useAssistant } from '../../context/AssistantContext';
import { Button } from '../../components/ui/Button';
import { Badge } from '../../components/ui/Badge';
import { EmptyState, Skeleton } from '../../components/ui/Feedback';
import { Monogram, Stat } from '../../components/ui/Misc';
import { OrderStatusBadge, OrderProgress } from '../../components/ui/OrderStatus';
import { DashboardShell } from '../../components/layout/DashboardShell';
import { ProductCard } from '../../components/product/ProductCard';

const NAV = [
  { to: '/dashboard', label: 'Overview', icon: LayoutDashboard, end: true },
  { to: '/dashboard/orders', label: 'Orders', icon: Package },
  { to: '/dashboard/profile', label: 'Profile', icon: User },
];

export default function BuyerDashboard() {
  const { user } = useAuth();
  const { cart } = useCart();
  const { categoryName } = useMeta();
  const { openWith } = useAssistant();

  const stats = useQuery({
    queryKey: ['orders', 'stats'],
    queryFn: () => endpoints.orders.stats(),
  });

  const activeOrders = useQuery({
    queryKey: ['orders', { scope: 'active' }],
    queryFn: () => endpoints.orders.list({ scope: 'active', limit: 3 }),
  });

  const recommended = useQuery({
    queryKey: ['ai', 'recommendations', 'dashboard'],
    queryFn: () => endpoints.ai.recommendations(4),
  });

  const data = stats.data?.data;
  const profile = user?.buyerProfile ?? {};

  return (
    <DashboardShell
      eyebrow="Buyer dashboard"
      title={`Hello, ${user?.name?.split(' ')[0] ?? 'there'}`}
      description={
        profile.companyName
          ? `Sourcing for ${profile.companyName}${profile.industry ? ` · ${profile.industry}` : ''}`
          : 'Your sourcing activity at a glance.'
      }
      nav={NAV}
      action={
        <>
          <Button variant="secondary" icon={ShoppingBag} to="/cart">
            Cart {cart.lineCount > 0 && `(${cart.lineCount})`}
          </Button>
          <Button icon={ArrowRight} to="/marketplace">
            Browse fabrics
          </Button>
        </>
      }
    >
      {/* Stats */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {stats.isLoading ? (
          Array.from({ length: 4 }).map((_, i) => <Skeleton key={i} className="h-28" />)
        ) : (
          <>
            <Stat
              label="Total orders"
              value={number(data?.totalOrders ?? 0)}
              icon={Package}
              tone="brand"
              hint={`${number(data?.completedOrders ?? 0)} completed`}
            />
            <Stat
              label="Active orders"
              value={number(data?.activeOrders ?? 0)}
              icon={Truck}
              tone="accent"
              hint="In progress with suppliers"
            />
            <Stat
              label="Total spend"
              value={moneyCompact(data?.totalSpend ?? 0)}
              icon={IndianRupee}
              tone="success"
              hint="Across all orders placed"
            />
            <Stat
              label="In cart"
              value={number(cart.lineCount)}
              icon={ShoppingBag}
              tone="warning"
              hint={cart.lineCount ? money(cart.total) : 'Nothing pending'}
            />
          </>
        )}
      </div>

      <div className="mt-8 grid gap-8 lg:grid-cols-[1.5fr_1fr]">
        {/* -------------------------------------------------------- active orders */}
        <section className="min-w-0">
          <div className="mb-4 flex items-end justify-between gap-3">
            <div>
              <h2 className="font-display text-xl font-semibold tracking-tight">Orders in progress</h2>
              <p className="mt-1 text-sm text-ink-muted">Live status from each supplier.</p>
            </div>
            <Button variant="ghost" size="sm" to="/dashboard/orders" iconRight={ArrowRight}>
              All orders
            </Button>
          </div>

          {activeOrders.isLoading ? (
            <div className="space-y-4">
              {Array.from({ length: 2 }).map((_, i) => (
                <Skeleton key={i} className="h-44" />
              ))}
            </div>
          ) : activeOrders.data?.data?.length ? (
            <div className="space-y-4">
              {activeOrders.data.data.map((order) => (
                <article key={order._id} className="rounded-xl border border-sand-200 bg-white p-5">
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div className="min-w-0">
                      <Link
                        to={`/dashboard/orders/${order._id}`}
                        className="font-mono text-sm font-semibold transition-colors hover:text-brand-700"
                      >
                        {order.orderNumber}
                      </Link>
                      <p className="mt-1 flex flex-wrap items-center gap-x-2 text-xs text-ink-muted">
                        <span>{order.supplier?.businessName}</span>
                        <span aria-hidden>·</span>
                        <span>Placed {relativeDate(order.placedAt ?? order.createdAt)}</span>
                      </p>
                    </div>
                    <div className="text-right">
                      <OrderStatusBadge status={order.status} />
                      <p className="mt-1.5 font-display text-lg font-semibold tabular-nums">
                        {money(order.total)}
                      </p>
                    </div>
                  </div>

                  <OrderProgress status={order.status} className="mt-5" compact />

                  <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-sand-200 pt-3.5">
                    <p className="text-xs text-ink-muted">
                      {order.items.length} line{order.items.length === 1 ? '' : 's'}
                      {order.expectedDeliveryDate &&
                        ` · expected ${formatDate(order.expectedDeliveryDate)}`}
                    </p>
                    <Button variant="ghost" size="xs" to={`/dashboard/orders/${order._id}`}>
                      View details
                    </Button>
                  </div>
                </article>
              ))}
            </div>
          ) : (
            <EmptyState
              icon={Package}
              title="No orders in progress"
              description="Everything you've ordered has been completed. Browse the marketplace to place a new order."
              action="Browse fabrics"
              actionTo="/marketplace"
            />
          )}
        </section>

        {/* ---------------------------------------------------------------- aside */}
        <aside className="space-y-5">
          {/* Profile summary */}
          <section className="card p-5">
            <div className="flex items-start gap-3.5">
              <Monogram name={user?.name ?? ''} size="md" />
              <div className="min-w-0 flex-1">
                <p className="truncate font-semibold">{user?.name}</p>
                <p className="truncate text-xs text-ink-muted">{user?.email}</p>
                {profile.companyName && (
                  <p className="mt-1.5 flex items-center gap-1.5 truncate text-xs text-ink-soft">
                    <Building2 className="h-3 w-3 shrink-0" aria-hidden />
                    {profile.companyName}
                  </p>
                )}
              </div>
            </div>

            {(profile.categories?.length > 0 || profile.budgetBand) && (
              <dl className="mt-4 space-y-3 border-t border-sand-200 pt-4 text-xs">
                {profile.categories?.length > 0 && (
                  <div>
                    <dt className="mb-1.5 text-ink-muted">Categories of interest</dt>
                    <dd className="flex flex-wrap gap-1.5">
                      {profile.categories.map((slug) => (
                        <Link key={slug} to={`/marketplace?category=${slug}`}>
                          <Badge tone="outline" size="sm">
                            {categoryName(slug)}
                          </Badge>
                        </Link>
                      ))}
                    </dd>
                  </div>
                )}
                {profile.businessType && (
                  <div className="flex justify-between gap-3">
                    <dt className="text-ink-muted">Business type</dt>
                    <dd className="font-medium">{profile.businessType}</dd>
                  </div>
                )}
                {profile.orderQuantityBand && (
                  <div className="flex justify-between gap-3">
                    <dt className="text-ink-muted">Typical order</dt>
                    <dd className="font-medium capitalize">{profile.orderQuantityBand}</dd>
                  </div>
                )}
              </dl>
            )}

            <Button variant="secondary" size="sm" to="/dashboard/profile" className="mt-4 w-full">
              Edit profile & preferences
            </Button>
          </section>

          {/* Assistant nudge */}
          <section className="rounded-xl border border-brand-200 bg-brand-50/70 p-5">
            <div className="flex items-start gap-3">
              <span className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-brand-600 text-white">
                <Sparkles className="h-4 w-4" aria-hidden />
              </span>
              <div className="min-w-0">
                <p className="text-sm font-semibold text-brand-900">Sourcing something new?</p>
                <p className="mt-1 text-xs leading-relaxed text-brand-700">
                  Describe the fabric and the assistant will search live inventory across all
                  suppliers.
                </p>
                <div className="mt-3 flex flex-wrap gap-1.5">
                  {[
                    'What should I reorder?',
                    'New arrivals in my categories',
                    'Anything cheaper than last time?',
                  ].map((prompt) => (
                    <button
                      key={prompt}
                      type="button"
                      onClick={() => openWith(prompt)}
                      className="rounded-full border border-brand-200 bg-white px-2.5 py-1 text-2xs font-medium text-brand-700 transition-colors hover:border-brand-400"
                    >
                      {prompt}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          </section>

          {/* Recent history */}
          {data?.recentOrders?.length > 0 && (
            <section className="card p-5">
              <h2 className="font-display text-base font-semibold">Recent activity</h2>
              <ul className="mt-3 divide-y divide-sand-200">
                {data.recentOrders.slice(0, 5).map((order) => (
                  <li key={order._id} className="py-2.5 first:pt-0 last:pb-0">
                    <Link to={`/dashboard/orders/${order._id}`} className="group flex items-center gap-3">
                      <Monogram name={order.supplier?.businessName ?? '?'} size="xs" />
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-xs font-medium transition-colors group-hover:text-brand-700">
                          {order.orderNumber}
                        </span>
                        <span className="block truncate text-2xs text-ink-muted">
                          {order.supplier?.businessName} · {relativeDate(order.createdAt)}
                        </span>
                      </span>
                      <span className="shrink-0 text-xs font-semibold tabular-nums">
                        {money(order.total)}
                      </span>
                    </Link>
                  </li>
                ))}
              </ul>
            </section>
          )}
        </aside>
      </div>

      {/* ------------------------------------------------------- recommendations */}
      {recommended.data?.data?.products?.length > 0 && (
        <section className="mt-10 border-t border-sand-200 pt-8">
          <div className="mb-5 flex flex-wrap items-end justify-between gap-3">
            <div>
              <p className="eyebrow mb-1.5">Recommended</p>
              <h2 className="font-display text-xl font-semibold tracking-tight">
                Matched to your preferences
              </h2>
              <p className="mt-1.5 text-sm text-ink-muted">{recommended.data.data.reason}</p>
            </div>
            <Button variant="ghost" size="sm" to="/marketplace" iconRight={ArrowRight}>
              See all
            </Button>
          </div>

          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {recommended.data.data.products.slice(0, 4).map((product) => (
              <ProductCard key={product.id ?? product._id} product={product} />
            ))}
          </div>
        </section>
      )}
    </DashboardShell>
  );
}
