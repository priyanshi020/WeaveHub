import { useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  ArrowLeft,
  Ban,
  Building2,
  FileText,
  Mail,
  MapPin,
  Phone,
  Printer,
  User,
} from 'lucide-react';
import toast from 'react-hot-toast';
import { endpoints } from '../../lib/api';
import { formatDate, formatDateTime, money, number, unitShort } from '../../lib/format';
import { ORDER_STATUS, ORDER_STATUS_META } from '../../lib/constants';
import { Button } from '../../components/ui/Button';
import { Alert, ErrorState, PageLoader } from '../../components/ui/Feedback';
import { Container, DetailRow, Monogram, SmartImage } from '../../components/ui/Misc';
import { Modal } from '../../components/ui/Modal';
import { Textarea } from '../../components/ui/Input';
import { OrderProgress, OrderStatusBadge, OrderTimeline } from '../../components/ui/OrderStatus';

export default function SupplierOrderDetail() {
  const { id } = useParams();
  const queryClient = useQueryClient();

  /** The transition being confirmed, plus an optional note for the buyer. */
  const [pending, setPending] = useState(null);
  const [note, setNote] = useState('');

  const { data, isLoading, isError, error, refetch } = useQuery({
    queryKey: ['supplier', 'order', id],
    queryFn: () => endpoints.supplier.order(id),
  });

  const order = data?.data;

  const update = useMutation({
    mutationFn: ({ status, note: message }) =>
      endpoints.supplier.updateOrderStatus(id, { status, note: message }),
    onSuccess: (res) => {
      toast.success(res.message ?? 'Order updated');
      setPending(null);
      setNote('');
      queryClient.invalidateQueries({ queryKey: ['supplier', 'order', id] });
      queryClient.invalidateQueries({ queryKey: ['supplier', 'orders'] });
      queryClient.invalidateQueries({ queryKey: ['supplier', 'dashboard'] });
    },
    onError: (err) => toast.error(err.message),
  });

  if (isLoading) return <PageLoader label="Loading order" />;

  if (isError || !order) {
    return (
      <Container className="py-16">
        <ErrorState error={error} title="Order not found" onRetry={refetch} />
        <div className="mt-6 text-center">
          <Button variant="secondary" to="/supplier/orders">
            All orders
          </Button>
        </div>
      </Container>
    );
  }

  const nextStatuses = order.allowedNextStatuses ?? [];
  const forward = nextStatuses.filter((s) => s !== ORDER_STATUS.CANCELLED);
  const canCancel = nextStatuses.includes(ORDER_STATUS.CANCELLED);
  const buyerName = order.buyer?.buyerProfile?.companyName ?? order.buyer?.name ?? 'Buyer';

  return (
    <Container className="py-8 lg:py-10">
      <Link
        to="/supplier/orders"
        className="mb-5 inline-flex items-center gap-1.5 text-sm text-ink-muted transition-colors hover:text-brand-600"
      >
        <ArrowLeft className="h-3.5 w-3.5" aria-hidden />
        All orders
      </Link>

      <header className="mb-7 flex flex-wrap items-start justify-between gap-4">
        <div className="min-w-0">
          <p className="eyebrow mb-1.5">Order</p>
          <h1 className="font-mono text-2xl font-semibold tracking-tight">{order.orderNumber}</h1>
          <p className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-ink-muted">
            <span>From {buyerName}</span>
            <span aria-hidden>·</span>
            <span>Placed {formatDateTime(order.placedAt ?? order.createdAt)}</span>
          </p>
        </div>

        <div className="flex flex-col items-end gap-3">
          <OrderStatusBadge status={order.status} />
          <p className="font-display text-2xl font-semibold tabular-nums">{money(order.total)}</p>
          <Button variant="ghost" size="sm" icon={Printer} onClick={() => window.print()}>
            Print
          </Button>
        </div>
      </header>

      {/* Progress + workflow actions */}
      <div className="mb-8 rounded-xl border border-sand-200 bg-white p-5">
        <OrderProgress status={order.status} />

        {(forward.length > 0 || canCancel) && (
          <div className="mt-5 flex flex-wrap items-center justify-between gap-3 border-t border-sand-200 pt-4">
            <p className="text-sm text-ink-muted">
              {ORDER_STATUS_META[order.status]?.description}
            </p>
            <div className="flex flex-wrap gap-2">
              {canCancel && (
                <Button
                  variant="danger-ghost"
                  size="sm"
                  icon={Ban}
                  onClick={() => setPending(ORDER_STATUS.CANCELLED)}
                >
                  Cancel order
                </Button>
              )}
              {forward.map((status) => (
                <Button key={status} size="sm" onClick={() => setPending(status)}>
                  Mark {ORDER_STATUS_META[status]?.label.toLowerCase()}
                </Button>
              ))}
            </div>
          </div>
        )}

        {forward.length === 0 && !canCancel && (
          <p className="mt-5 border-t border-sand-200 pt-4 text-center text-sm text-ink-muted">
            This order is {ORDER_STATUS_META[order.status]?.label.toLowerCase()} and can no longer
            change.
          </p>
        )}
      </div>

      <div className="grid gap-8 lg:grid-cols-[1.6fr_1fr]">
        <div className="min-w-0 space-y-6">
          {/* Items to pick */}
          <section className="overflow-hidden rounded-xl border border-sand-200 bg-white">
            <header className="flex items-center justify-between gap-3 border-b border-sand-200 bg-sand-50 px-4 py-3">
              <h2 className="font-display text-base font-semibold">Items to fulfil</h2>
              <p className="text-xs text-ink-muted">
                {number(order.itemCount ?? 0)} units · {order.items.length} line
                {order.items.length === 1 ? '' : 's'}
              </p>
            </header>

            <ul className="divide-y divide-sand-200">
              {order.items.map((item, index) => (
                <li key={`${item.sku ?? item.name}-${index}`} className="flex gap-4 p-4">
                  <SmartImage
                    src={item.image}
                    alt=""
                    ratio="aspect-square"
                    wrapperClassName="h-16 w-16 shrink-0 rounded-lg"
                  />

                  <div className="min-w-0 flex-1">
                    <Link
                      to={`/supplier/products/${item.product}/edit`}
                      className="line-clamp-2 text-sm font-semibold transition-colors hover:text-brand-700"
                    >
                      {item.name}
                    </Link>
                    <p className="mt-1 flex flex-wrap items-center gap-x-2 text-xs text-ink-muted">
                      {item.sku && <span className="font-mono">{item.sku}</span>}
                      {item.color && (
                        <>
                          <span aria-hidden>·</span>
                          <span className="font-medium text-ink-soft">{item.color}</span>
                        </>
                      )}
                    </p>
                    <p className="mt-2 text-sm">
                      <span className="font-semibold tabular-nums">
                        {number(item.quantity)} {unitShort(item.priceUnit)}
                      </span>
                      <span className="text-ink-muted"> at {money(item.unitPrice)}</span>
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
                <dt className="text-ink-muted">Goods value</dt>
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
                <dt>Order total</dt>
                <dd className="font-display text-lg tabular-nums">{money(order.total)}</dd>
              </div>
            </dl>
          </section>

          <section className="rounded-xl border border-sand-200 bg-white p-5">
            <h2 className="mb-4 font-display text-base font-semibold">Status history</h2>
            <OrderTimeline timeline={order.timeline} />
          </section>
        </div>

        <aside className="space-y-5">
          {/* Buyer */}
          <section className="card p-5">
            <h2 className="mb-3.5 font-display text-base font-semibold">Buyer</h2>
            <div className="flex items-start gap-3">
              <Monogram name={buyerName} size="md" />
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-semibold">{buyerName}</p>
                <ul className="mt-2 space-y-1.5 text-xs text-ink-muted">
                  {order.buyer?.name && (
                    <li className="flex items-center gap-1.5">
                      <User className="h-3 w-3 shrink-0" aria-hidden />
                      {order.buyer.name}
                    </li>
                  )}
                  {order.buyer?.email && (
                    <li className="flex items-center gap-1.5">
                      <Mail className="h-3 w-3 shrink-0" aria-hidden />
                      <a
                        href={`mailto:${order.buyer.email}`}
                        className="truncate hover:text-brand-600"
                      >
                        {order.buyer.email}
                      </a>
                    </li>
                  )}
                  {(order.buyer?.phone || order.shippingInfo?.phone) && (
                    <li className="flex items-center gap-1.5">
                      <Phone className="h-3 w-3 shrink-0" aria-hidden />
                      <a
                        href={`tel:${order.buyer?.phone ?? order.shippingInfo.phone}`}
                        className="hover:text-brand-600"
                      >
                        {order.buyer?.phone ?? order.shippingInfo.phone}
                      </a>
                    </li>
                  )}
                  {order.buyer?.buyerProfile?.businessType && (
                    <li className="flex items-center gap-1.5">
                      <Building2 className="h-3 w-3 shrink-0" aria-hidden />
                      {order.buyer.buyerProfile.businessType}
                    </li>
                  )}
                </ul>
              </div>
            </div>

            {order.buyer?.buyerProfile?.gstin && (
              <dl className="mt-3.5 divide-y divide-sand-200 border-t border-sand-200 pt-2">
                <DetailRow label="GSTIN" value={order.buyer.buyerProfile.gstin} />
              </dl>
            )}
          </section>

          {/* Despatch address */}
          <section className="card p-5">
            <h2 className="mb-3 flex items-center gap-2 font-display text-base font-semibold">
              <MapPin className="h-4 w-4 text-ink-muted" aria-hidden />
              Despatch to
            </h2>
            <address className="text-sm not-italic leading-relaxed text-ink-soft">
              <span className="font-medium text-ink">{order.shippingInfo.fullName}</span>
              {order.shippingInfo.company && (
                <>
                  <br />
                  {order.shippingInfo.company}
                </>
              )}
              <br />
              {order.shippingInfo.line1}
              {order.shippingInfo.line2 && <>, {order.shippingInfo.line2}</>}
              <br />
              {order.shippingInfo.city}, {order.shippingInfo.state} {order.shippingInfo.pincode}
              <br />
              {order.shippingInfo.country}
              <br />
              <span className="text-ink-muted">{order.shippingInfo.phone}</span>
            </address>

            {order.shippingInfo.deliveryNotes && (
              <div className="mt-3.5 rounded-lg border border-warning-200 bg-warning-50 px-3 py-2.5">
                <p className="mb-1 flex items-center gap-1.5 text-2xs font-semibold uppercase tracking-label text-warning-700">
                  <FileText className="h-3 w-3" aria-hidden />
                  Buyer instructions
                </p>
                <p className="text-xs leading-relaxed text-warning-700">
                  {order.shippingInfo.deliveryNotes}
                </p>
              </div>
            )}

            <dl className="mt-3.5 divide-y divide-sand-200 border-t border-sand-200 pt-2">
              {order.expectedDeliveryDate && (
                <DetailRow label="Expected by" value={formatDate(order.expectedDeliveryDate)} />
              )}
              <DetailRow label="Terms" value="Invoice" />
            </dl>
          </section>

          {order.status === ORDER_STATUS.PENDING && (
            <Alert tone="warning" title="Awaiting your confirmation">
              The buyer is waiting. Accepting the order confirms you can supply the quantities listed
              at the stated price.
            </Alert>
          )}
        </aside>
      </div>

      {/* Status change confirmation, with an optional note the buyer will see */}
      <Modal
        open={Boolean(pending)}
        onClose={() => {
          setPending(null);
          setNote('');
        }}
        title={
          pending === ORDER_STATUS.CANCELLED
            ? 'Cancel this order?'
            : `Mark as ${ORDER_STATUS_META[pending]?.label.toLowerCase()}?`
        }
        description={
          pending === ORDER_STATUS.CANCELLED
            ? 'The buyer will be notified and the reserved stock returned to your inventory.'
            : 'The buyer sees this change, and your note, on their order timeline.'
        }
        size="sm"
        footer={
          <>
            <Button
              variant="secondary"
              size="sm"
              onClick={() => {
                setPending(null);
                setNote('');
              }}
              disabled={update.isPending}
            >
              Never mind
            </Button>
            <Button
              variant={pending === ORDER_STATUS.CANCELLED ? 'danger' : 'primary'}
              size="sm"
              loading={update.isPending}
              onClick={() => update.mutate({ status: pending, note: note.trim() })}
            >
              {pending === ORDER_STATUS.CANCELLED ? 'Cancel order' : 'Confirm'}
            </Button>
          </>
        }
      >
        <Textarea
          label="Note for the buyer"
          rows={3}
          placeholder={
            pending === ORDER_STATUS.CANCELLED
              ? 'Why the order can’t be fulfilled…'
              : 'e.g. Weaving complete, dyeing scheduled for Thursday'
          }
          value={note}
          onChange={(e) => setNote(e.target.value)}
          hint="Optional, but a specific note saves a phone call."
          data-autofocus
        />
      </Modal>
    </Container>
  );
}
