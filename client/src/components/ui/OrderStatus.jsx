/** Order status rendering — badge, progress tracker and timeline. */

import { Check, CircleDashed, Clock, PackageCheck, Truck, X } from 'lucide-react';
import { cn } from '../../lib/cn';
import { formatDateTime, relativeDate } from '../../lib/format';
import { ORDER_FLOW, ORDER_STATUS, ORDER_STATUS_META } from '../../lib/constants';
import { Badge } from './Badge';

const ICONS = {
  [ORDER_STATUS.PENDING]: Clock,
  [ORDER_STATUS.ACCEPTED]: Check,
  [ORDER_STATUS.PREPARING]: CircleDashed,
  [ORDER_STATUS.READY]: PackageCheck,
  [ORDER_STATUS.COMPLETED]: Truck,
  [ORDER_STATUS.CANCELLED]: X,
};

export function OrderStatusBadge({ status, size = 'md', withIcon = true, className }) {
  const meta = ORDER_STATUS_META[status] ?? { label: status, tone: 'neutral' };
  return (
    <Badge tone={meta.tone} size={size} icon={withIcon ? ICONS[status] : undefined} className={className}>
      {meta.label}
    </Badge>
  );
}

/**
 * Horizontal fulfilment tracker.
 * A cancelled order has no position on the flow, so it renders as its own state.
 */
export function OrderProgress({ status, className, compact = false }) {
  if (status === ORDER_STATUS.CANCELLED) {
    return (
      <div
        className={cn(
          'flex items-center gap-2.5 rounded-xl border border-danger-100 bg-danger-50 px-4 py-3',
          className
        )}
      >
        <X className="h-4 w-4 shrink-0 text-danger-500" aria-hidden />
        <div>
          <p className="text-sm font-semibold text-danger-700">Order cancelled</p>
          <p className="text-xs text-danger-600">
            {ORDER_STATUS_META[ORDER_STATUS.CANCELLED].description}
          </p>
        </div>
      </div>
    );
  }

  const currentIndex = ORDER_FLOW.indexOf(status);

  return (
    <ol className={cn('flex items-start', className)} aria-label="Order progress">
      {ORDER_FLOW.map((step, index) => {
        const meta = ORDER_STATUS_META[step];
        const Icon = ICONS[step];
        const done = index < currentIndex;
        const active = index === currentIndex;
        const isLast = index === ORDER_FLOW.length - 1;

        return (
          <li key={step} className={cn('flex min-w-0 flex-1', isLast && 'flex-none')}>
            <div className="flex min-w-0 flex-1 flex-col items-center">
              <div className="flex w-full items-center">
                {/* Left connector — hidden on the first step. */}
                <span
                  className={cn(
                    'h-0.5 flex-1',
                    index === 0 ? 'invisible' : done || active ? 'bg-brand-500' : 'bg-sand-300'
                  )}
                />
                <span
                  className={cn(
                    'grid h-8 w-8 shrink-0 place-items-center rounded-full border-2 transition-colors',
                    done && 'border-brand-500 bg-brand-500 text-white',
                    active && 'border-brand-500 bg-white text-brand-600 ring-4 ring-brand-100',
                    !done && !active && 'border-sand-300 bg-white text-sand-400'
                  )}
                >
                  {done ? (
                    <Check className="h-4 w-4" aria-hidden />
                  ) : (
                    <Icon className="h-3.5 w-3.5" aria-hidden />
                  )}
                </span>
                <span
                  className={cn('h-0.5 flex-1', isLast ? 'invisible' : done ? 'bg-brand-500' : 'bg-sand-300')}
                />
              </div>

              {!compact && (
                <span
                  className={cn(
                    'mt-2 max-w-[7rem] text-center text-2xs font-medium leading-tight sm:text-xs',
                    active ? 'text-brand-700' : done ? 'text-ink-soft' : 'text-ink-muted'
                  )}
                >
                  {meta.label}
                </span>
              )}
            </div>
          </li>
        );
      })}
    </ol>
  );
}

/** Vertical event log built from the order's timeline array. */
export function OrderTimeline({ timeline = [], className }) {
  if (!timeline.length) return null;

  const entries = [...timeline].sort((a, b) => new Date(b.at) - new Date(a.at));

  return (
    <ol className={cn('space-y-0', className)}>
      {entries.map((entry, index) => {
        const meta = ORDER_STATUS_META[entry.status] ?? { label: entry.status, tone: 'neutral' };
        const Icon = ICONS[entry.status] ?? CircleDashed;
        const isLatest = index === 0;
        const isLast = index === entries.length - 1;

        return (
          <li key={`${entry.status}-${entry.at}-${index}`} className="flex gap-3.5">
            <div className="flex flex-col items-center">
              <span
                className={cn(
                  'grid h-8 w-8 shrink-0 place-items-center rounded-full',
                  isLatest
                    ? entry.status === ORDER_STATUS.CANCELLED
                      ? 'bg-danger-100 text-danger-600'
                      : 'bg-brand-100 text-brand-600'
                    : 'bg-sand-200 text-ink-muted'
                )}
              >
                <Icon className="h-4 w-4" aria-hidden />
              </span>
              {!isLast && <span className="my-1 w-0.5 flex-1 bg-sand-200" />}
            </div>

            <div className={cn('min-w-0 flex-1', isLast ? 'pb-0' : 'pb-5')}>
              <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
                <p className="text-sm font-semibold text-ink">{meta.label}</p>
                <span className="text-xs text-ink-muted">{relativeDate(entry.at)}</span>
              </div>
              {entry.note && <p className="mt-0.5 text-sm text-ink-soft">{entry.note}</p>}
              <p className="mt-1 text-2xs text-ink-muted">
                {formatDateTime(entry.at)}
                {entry.by && ` · by ${entry.by}`}
              </p>
            </div>
          </li>
        );
      })}
    </ol>
  );
}

export default OrderStatusBadge;
