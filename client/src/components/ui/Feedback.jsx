/** Loading, empty and error states — the three screens every list needs. */

import { AlertTriangle, Loader2, RefreshCw } from 'lucide-react';
import { cn } from '../../lib/cn';
import { Button } from './Button';

export function Spinner({ className, label = 'Loading' }) {
  return (
    <span role="status" aria-label={label}>
      <Loader2 className={cn('h-5 w-5 animate-spin text-brand-500', className)} aria-hidden />
    </span>
  );
}

/** Shimmering placeholder. Match its shape to the content it stands in for. */
export function Skeleton({ className, ...props }) {
  return (
    <div
      className={cn('relative overflow-hidden rounded-lg bg-sand-200/80', className)}
      {...props}
    >
      <div className="absolute inset-0 -translate-x-full animate-shimmer bg-gradient-to-r from-transparent via-white/60 to-transparent" />
    </div>
  );
}

export function PageLoader({ label = 'Loading' }) {
  return (
    <div className="flex min-h-[50vh] flex-col items-center justify-center gap-3">
      <Spinner className="h-7 w-7" label={label} />
      <p className="text-sm text-ink-muted">{label}…</p>
    </div>
  );
}

export function EmptyState({
  icon: Icon,
  title,
  description,
  action,
  actionTo,
  onAction,
  className,
  children,
}) {
  return (
    <div
      className={cn(
        'flex flex-col items-center justify-center rounded-xl border border-dashed border-sand-300 bg-sand-100/50 px-6 py-14 text-center',
        className
      )}
    >
      {Icon && (
        <span className="mb-4 flex h-12 w-12 items-center justify-center rounded-full bg-white text-ink-muted shadow-sm">
          <Icon className="h-5 w-5" aria-hidden />
        </span>
      )}
      <h3 className="font-display text-lg font-semibold">{title}</h3>
      {description && (
        <p className="mx-auto mt-1.5 max-w-sm text-sm leading-relaxed text-ink-muted">{description}</p>
      )}
      {action && (
        <Button className="mt-5" to={actionTo} onClick={onAction} size="sm">
          {action}
        </Button>
      )}
      {children}
    </div>
  );
}

export function ErrorState({ error, onRetry, title = 'Something went wrong', className }) {
  return (
    <div
      className={cn(
        'flex flex-col items-center justify-center rounded-xl border border-danger-100 bg-danger-50/60 px-6 py-12 text-center',
        className
      )}
      role="alert"
    >
      <span className="mb-3 flex h-11 w-11 items-center justify-center rounded-full bg-white text-danger-500 shadow-sm">
        <AlertTriangle className="h-5 w-5" aria-hidden />
      </span>
      <h3 className="font-semibold text-ink">{title}</h3>
      <p className="mx-auto mt-1.5 max-w-md text-sm text-ink-soft">
        {error?.message ?? 'The request could not be completed.'}
      </p>
      {onRetry && (
        <Button variant="secondary" size="sm" className="mt-5" icon={RefreshCw} onClick={onRetry}>
          Try again
        </Button>
      )}
    </div>
  );
}

/** Inline banner for form-level errors and contextual warnings. */
export function Alert({ tone = 'warning', title, children, icon: Icon = AlertTriangle, className }) {
  const tones = {
    warning: 'border-warning-100 bg-warning-50 text-warning-700',
    danger: 'border-danger-100 bg-danger-50 text-danger-700',
    success: 'border-success-100 bg-success-50 text-success-700',
    info: 'border-brand-100 bg-brand-50 text-brand-700',
  };

  return (
    <div className={cn('flex items-start gap-3 rounded-xl border px-4 py-3 text-sm', tones[tone], className)} role="alert">
      <Icon className="mt-0.5 h-4 w-4 shrink-0" aria-hidden />
      <div className="min-w-0 flex-1">
        {title && <p className="font-semibold">{title}</p>}
        {children && <div className={cn('leading-relaxed', title && 'mt-0.5')}>{children}</div>}
      </div>
    </div>
  );
}

export default EmptyState;
