import { useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  ArrowLeft,
  Ban,
  Building2,
  Clock,
  FileText,
  Mail,
  MapPin,
  Phone,
  Repeat,
  Truck,
} from 'lucide-react';
import toast from 'react-hot-toast';
import { endpoints } from '../../lib/api';
import { formatDate, formatDateTime, money, number, unitShort } from '../../lib/format';
import { ORDER_STATUS } from '../../lib/constants';
import { useCart } from '../../context/CartContext';
import { Button } from '../../components/ui/Button';
import { Alert, ErrorState, PageLoader } from '../../components/ui/Feedback';
import { Container, DetailRow, Monogram, SmartImage } from '../../components/ui/Misc';
import { ConfirmDialog } from '../../components/ui/Modal';
import { OrderProgress, OrderStatusBadge, OrderTimeline } from '../../components/ui/OrderStatus';

export default function BuyerOrderDetail() {
  const { id } = useParams();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { addItem } = useCart();

  const [confirmCancel, setConfirmCancel] = useState(false);
  const [reordering, setReordering] = useState(false);

  const { data, isLoading, isError, error, refetch } = useQuery({
    queryKey: ['order', id],
    queryFn: () => endpoints.orders.one(id),
  });

  const order = data?.data;

  const cancel = useMutation({
    mutationFn: () => endpoints.orders.cancel(id, 'Cancelled by buyer'),
    onSuccess: () => {
      toast.success('Order cancelled');
      setConfirmCancel(false);
      queryClient.invalidateQueries({ queryKey: ['order', id] });
      queryClient.invalidateQueries({ queryKey: ['orders'] });
    },
    onError: (err) => {
      toast.error(err.message);
      setConfirmCancel(false);
    },
  });

  if (isLoading) return <PageLoader label="Loading order" />;

  if (isError || !order) {
    return (
      <Container className="py-16">
        <ErrorState error={error} title="Order not found" onRetry={refetch} />
        <div className="mt-6 text-center">
          <Button variant="secondary" to="/dashboard/orders">
            All orders
          </Button>
        </div>
      </Container>
    );
  }

  const canCancel = [ORDER_STATUS.PENDING, ORDER_STATUS.ACCEPTED].includes(order.status);

  /** Re-adds every line from this order to the cart, respecting current stock. */
  const reorder = async () => {
    setReordering(true);
    let added = 0;
    const failed = [];

    for (const item of order.items) {
      try {
        await addItem({
          productId: item.product,
          quantity: item.quantity,
          color: item.color,
          name: item.name,
        });
        added += 1;
      } catch {
        failed.push(item.name);
      }
    }

    setReordering(false);

    if (added > 0) {
      if (failed.length) {
        toast.error(`${failed.length} line(s) unavailable and skipped`);
      }
      navigate('/cart');
    } else {
      toast.error('None of these fabrics are currently available to reorder');
    }
  };

  return (
    <Container className="py-8 lg:py-10">
      <Link
        to="/dashboard/orders"
        className="mb-5 inline-flex items-center gap-1.5 text-sm text-ink-muted transition-colors hover:text-brand-600"
      >
        <ArrowLeft className="h-3.5 w-3.5" aria-hidden />
        All orders
      </Link>

      {/* Header */}
      <header className="mb-7 flex flex-wrap items-start justify-between gap-4">
        <div className="min-w-0">
          <p className="eyebrow mb-1.5">Order</p>
          <h1 className="font-mono text-2xl font-semibold tracking-tight">{order.orderNumber}</h1>
          <p className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-ink-muted">
            <span>Placed {formatDateTime(order.placedAt ?? order.createdAt)}</span>
            <span aria-hidden>·</span>
            <span>
              {order.items.length} line{order.items.length === 1 ? '' : 's'}
            </span>
            <span aria-hidden>·</span>
            <span>{number(order.itemCount ?? 0)} units</span>
          </p>
        </div>

        <div className="flex flex-col items-end gap-3">
          <OrderStatusBadge status={order.status} />
          <p className="font-display text-2xl font-semibold tabular-nums">{money(order.total)}</p>
          <div className="flex flex-wrap justify-end gap-2">
            <Button variant="secondary" size="sm" icon={Repeat} loading={reordering} onClick={reorder}>
              Reorder
            </Button>
            {canCancel && (
              <Button
                variant="danger-ghost"
                size="sm"
                icon={Ban}
                onClick={() => setConfirmCancel(true)}
              >
                Cancel
              </Button>
            )}
          </div>
        </div>
      </header>

      {/* Progress */}
      <div className="mb-8 rounded-xl border border-sand-200 bg-white p-5">
        <OrderProgress status={order.status} />
        {order.expectedDeliveryDate && order.status !== ORDER_STATUS.CANCELLED && (
          <p className="mt-5 flex items-center justify-center gap-2 border-t border-sand-200 pt-4 text-sm text-ink-soft">
            <Truck className="h-4 w-4 shrink-0 text-ink-muted" aria-hidden />
            {order.status === ORDER_STATUS.COMPLETED ? 'Delivered' : 'Expected'} by{' '}
            <span className="font-semibold">{formatDate(order.expectedDeliveryDate)}</span>
          </p>
        )}
      </div>

      <div className="grid gap-8 lg:grid-cols-[1.6fr_1fr]">
        <div className="min-w-0 space-y-6">
          {/* Lines */}
          <section className="overflow-hidden rounded-xl border border-sand-200 bg-white">
            <header className="border-b border-sand-200 bg-sand-50 px-4 py-3">
              <h2 className="font-display text-base font-semibold">Items ordered</h2>
            </header>

            <ul className="divide-y divide-sand-200">
              {order.items.map((item, index) => (
                <li key={`${item.sku ?? item.name}-${index}`} className="flex gap-4 p-4">
                  <Link to={`/product/${item.product}`} className="shrink-0">
                    <SmartImage
                      src={item.image}
                      alt=""
                      ratio="aspect-square"
                      wrapperClassName="h-16 w-16 rounded-lg sm:h-20 sm:w-20"
                    />
                  </Link>

                  <div className="min-w-0 flex-1">
                    <Link
                      to={`/product/${item.product}`}
                      className="line-clamp-2 text-sm font-semibold transition-colors hover:text-brand-700"
                    >
                      {item.name}
                    </Link>
                    <p className="mt-1 flex flex-wrap items-center gap-x-2 text-xs text-ink-muted">
                      {item.sku && <span className="font-mono">{item.sku}</span>}
                      {item.color && (
                        <>
                          <span aria-hidden>·</span>
                          <span>{item.color}</span>
                        </>
                      )}
                    </p>
                    <p className="mt-2 text-xs text-ink-soft">
                      {number(item.quantity)} {unitShort(item.priceUnit)} × {money(item.unitPrice)}
                    </p>
                  </div>

                  <p className="shrink-0 font-display text-base font-semibold tabular-nums">
                    {money(item.lineTotal)}
                  </p>
                </li>
              ))}
            </ul>

            <dl className="space-y-2 border-t border-sand-200 bg-sand-50/60 px-4 py-4 text-sm">
              <div className="flex justify-between gap-3">
                <dt className="text-ink-muted">Subtotal</dt>
                <dd className="tabular-nums">{money(order.subtotal)}</dd>
              </div>
              <div className="flex justify-between gap-3">
                <dt className="text-ink-muted">Freight</dt>
                <dd className="tabular-nums">{money(order.shippingFee)}</dd>
              </div>
              <div className="flex justify-between gap-3">
                <dt className="text-ink-muted">GST</dt>
                <dd className="tabular-nums">{money(order.tax)}</dd>
              </div>
              <div className="flex justify-between gap-3 border-t border-sand-200 pt-2 font-semibold">
                <dt>Total</dt>
                <dd className="font-display text-lg tabular-nums">{money(order.total)}</dd>
              </div>
            </dl>
          </section>

          {/* Timeline */}
          <section className="rounded-xl border border-sand-200 bg-white p-5">
            <h2 className="mb-4 font-display text-base font-semibold">Order timeline</h2>
            <OrderTimeline timeline={order.timeline} />
          </section>
        </div>

        {/* Aside */}
        <aside className="space-y-5">
          {/* Supplier */}
          {order.supplier && (
            <section className="card p-5">
              <h2 className="mb-3.5 font-display text-base font-semibold">Supplier</h2>
              <div className="flex items-start gap-3">
                <Monogram name={order.supplier.businessName} src={order.supplier.logoUrl} size="md" />
                <div className="min-w-0 flex-1">
                  <Link
                    to={`/suppliers/${order.supplier.slug ?? order.supplier._id}`}
                    className="block truncate text-sm font-semibold transition-colors hover:text-brand-700"
                  >
                    {order.supplier.businessName}
                  </Link>
                  <ul className="mt-2 space-y-1.5 text-xs text-ink-muted">
                    {order.supplier.contact?.phone && (
                      <li className="flex items-center gap-1.5">
                        <Phone className="h-3 w-3 shrink-0" aria-hidden />
                        {order.supplier.contact.phone}
                      </li>
                    )}
                    {order.supplier.contact?.email && (
                      <li className="flex items-center gap-1.5">
                        <Mail className="h-3 w-3 shrink-0" aria-hidden />
                        <span className="truncate">{order.supplier.contact.email}</span>
                      </li>
                    )}
                    {order.supplier.address?.city && (
                      <li className="flex items-center gap-1.5">
                        <MapPin className="h-3 w-3 shrink-0" aria-hidden />
                        {[order.supplier.address.city, order.supplier.address.state]
                          .filter(Boolean)
                          .join(', ')}
                      </li>
                    )}
                    {order.supplier.leadTimeDays ? (
                      <li className="flex items-center gap-1.5">
                        <Clock className="h-3 w-3 shrink-0" aria-hidden />
                        {order.supplier.leadTimeDays}-day lead time
                      </li>
                    ) : null}
                  </ul>
                </div>
              </div>
            </section>
          )}

          {/* Delivery */}
          <section className="card p-5">
            <h2 className="mb-3 font-display text-base font-semibold">Delivery address</h2>
            <address className="text-sm not-italic leading-relaxed text-ink-soft">
              <span className="font-medium text-ink">{order.shippingInfo.fullName}</span>
              {order.shippingInfo.company && (
                <>
                  <br />
                  <span className="inline-flex items-center gap-1.5">
                    <Building2 className="h-3 w-3" aria-hidden />
                    {order.shippingInfo.company}
                  </span>
                </>
              )}
              <br />
              {order.shippingInfo.line1}
              {order.shippingInfo.line2 && <>, {order.shippingInfo.line2}</>}
              <br />
              {order.shippingInfo.city}, {order.shippingInfo.state} {order.shippingInfo.pincode}
              <br />
              {order.shippingInfo.country}
            </address>

            <dl className="mt-3.5 divide-y divide-sand-200 border-t border-sand-200 pt-2">
              <DetailRow label="Phone" value={order.shippingInfo.phone} />
              {order.shippingInfo.email && (
                <DetailRow label="Email" value={order.shippingInfo.email} />
              )}
              <DetailRow label="Terms" value="Invoice" />
            </dl>

            {order.shippingInfo.deliveryNotes && (
              <p className="mt-3 flex items-start gap-2 rounded-lg bg-sand-100 px-3 py-2 text-xs text-ink-soft">
                <FileText className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden />
                {order.shippingInfo.deliveryNotes}
              </p>
            )}
          </section>

          {canCancel && (
            <Alert tone="info" title="Changes still possible">
              This order hasn’t entered production yet, so you can still cancel it. Once the supplier
              marks it as preparing, contact them directly.
            </Alert>
          )}
        </aside>
      </div>

      <ConfirmDialog
        open={confirmCancel}
        onClose={() => setConfirmCancel(false)}
        onConfirm={() => cancel.mutate()}
        loading={cancel.isPending}
        title="Cancel this order?"
        message={`Order ${order.orderNumber} will be cancelled and the reserved stock returned to ${order.supplier?.businessName ?? 'the supplier'}. This cannot be undone.`}
        confirmLabel="Yes, cancel order"
        cancelLabel="Keep order"
      />
    </Container>
  );
}
