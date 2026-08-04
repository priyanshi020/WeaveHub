/** Small shared pieces: layout shell, avatars, ratings, pagination, tabs, images. */

import { useEffect, useState } from 'react';
import { NavLink } from 'react-router-dom';
import { ChevronLeft, ChevronRight, ImageOff, Star } from 'lucide-react';
import { cn } from '../../lib/cn';
import { hueFrom, initials, number } from '../../lib/format';
import { Button } from './Button';

/** Consistent horizontal gutters and max width for every page. */
export function Container({ className, children, size = 'default', ...props }) {
  const sizes = {
    default: 'max-w-7xl',
    wide: 'max-w-[90rem]',
    narrow: 'max-w-3xl',
    form: 'max-w-xl',
  };
  return (
    <div className={cn('mx-auto w-full px-4 sm:px-6 lg:px-8', sizes[size], className)} {...props}>
      {children}
    </div>
  );
}

/** Section heading with an optional eyebrow and trailing action. */
export function SectionHeader({ eyebrow, title, description, action, className, as: Tag = 'h2' }) {
  return (
    <div className={cn('flex flex-wrap items-end justify-between gap-4', className)}>
      <div className="min-w-0">
        {eyebrow && <p className="eyebrow mb-1.5">{eyebrow}</p>}
        <Tag className="font-display text-2xl font-semibold tracking-tight sm:text-[1.75rem]">{title}</Tag>
        {description && (
          <p className="mt-2 max-w-2xl text-sm leading-relaxed text-ink-muted">{description}</p>
        )}
      </div>
      {action}
    </div>
  );
}

/**
 * Deterministic monogram avatar. Suppliers in this prototype have no uploaded
 * logo, and a generated monogram reads as intentional where a broken image would not.
 */
export function Monogram({ name = '', src, size = 'md', className, rounded = 'rounded-xl' }) {
  const [failed, setFailed] = useState(false);

  const sizes = {
    xs: 'h-7 w-7 text-2xs',
    sm: 'h-9 w-9 text-xs',
    md: 'h-11 w-11 text-sm',
    lg: 'h-14 w-14 text-base',
    xl: 'h-20 w-20 text-xl',
  };

  if (src && !failed) {
    return (
      <img
        src={src}
        alt={name}
        onError={() => setFailed(true)}
        className={cn('shrink-0 border border-sand-200 bg-white object-cover', sizes[size], rounded, className)}
      />
    );
  }

  const hue = hueFrom(name);

  return (
    <span
      aria-hidden
      title={name}
      className={cn('grid shrink-0 place-items-center font-semibold', sizes[size], rounded, className)}
      style={{
        backgroundColor: `hsl(${hue} 38% 92%)`,
        color: `hsl(${hue} 45% 30%)`,
        boxShadow: `inset 0 0 0 1px hsl(${hue} 30% 82%)`,
      }}
    >
      {initials(name)}
    </span>
  );
}

/**
 * Product image with a graceful fallback. A remote image that fails to load
 * would otherwise leave a broken icon in the middle of the grid.
 */
export function SmartImage({ src, alt = '', className, wrapperClassName, ratio = 'aspect-[4/5]', ...props }) {
  const [state, setState] = useState(src ? 'loading' : 'error');

  // A new src must reset the state, or a card recycled by the grid stays blank.
  useEffect(() => {
    setState(src ? 'loading' : 'error');
  }, [src]);

  return (
    <div className={cn('relative overflow-hidden bg-sand-200', ratio, wrapperClassName)}>
      {state === 'loading' && <div className="absolute inset-0 animate-pulse bg-sand-200" />}

      {state !== 'error' ? (
        <img
          src={src}
          alt={alt}
          loading="lazy"
          decoding="async"
          onLoad={() => setState('loaded')}
          onError={() => setState('error')}
          className={cn(
            'h-full w-full object-cover transition-opacity duration-300',
            state === 'loaded' ? 'opacity-100' : 'opacity-0',
            className
          )}
          {...props}
        />
      ) : (
        <div className="flex h-full w-full flex-col items-center justify-center gap-1.5 bg-sand-200 text-ink-muted">
          <ImageOff className="h-5 w-5" aria-hidden />
          <span className="px-2 text-center text-2xs">No image</span>
        </div>
      )}
    </div>
  );
}

export function Rating({ value = 0, count, size = 'sm', className, showValue = true }) {
  const rounded = Math.round(Number(value) * 2) / 2;
  const dims = size === 'sm' ? 'h-3.5 w-3.5' : 'h-4 w-4';

  return (
    <span className={cn('inline-flex items-center gap-1.5', className)}>
      <span className="inline-flex items-center gap-px" aria-hidden>
        {[1, 2, 3, 4, 5].map((i) => (
          <Star
            key={i}
            className={cn(
              dims,
              i <= rounded
                ? 'fill-warning-500 text-warning-500'
                : i - 0.5 === rounded
                  ? 'fill-warning-500/50 text-warning-500'
                  : 'fill-sand-200 text-sand-300'
            )}
          />
        ))}
      </span>
      {showValue && (
        <span className="text-xs font-medium text-ink-soft">
          {Number(value).toFixed(1)}
          {count !== undefined && <span className="ml-1 font-normal text-ink-muted">({number(count)})</span>}
        </span>
      )}
      <span className="sr-only">
        Rated {Number(value).toFixed(1)} out of 5{count !== undefined ? ` from ${count} reviews` : ''}
      </span>
    </span>
  );
}

/** Page-number pagination with ellipses, kept to a fixed width on mobile. */
export function Pagination({ page, totalPages, onChange, className }) {
  if (!totalPages || totalPages <= 1) return null;

  const pages = [];
  const push = (p) => pages.push(p);

  push(1);
  const from = Math.max(2, page - 1);
  const to = Math.min(totalPages - 1, page + 1);
  if (from > 2) push('…');
  for (let p = from; p <= to; p += 1) push(p);
  if (to < totalPages - 1) push('…');
  if (totalPages > 1) push(totalPages);

  return (
    <nav className={cn('flex items-center justify-center gap-1.5', className)} aria-label="Pagination">
      <Button
        variant="secondary"
        size="icon-sm"
        onClick={() => onChange(page - 1)}
        disabled={page <= 1}
        aria-label="Previous page"
      >
        <ChevronLeft className="h-4 w-4" aria-hidden />
      </Button>

      {pages.map((p, i) =>
        p === '…' ? (
          <span key={`gap-${i}`} className="px-1 text-sm text-ink-muted" aria-hidden>
            …
          </span>
        ) : (
          <button
            key={p}
            type="button"
            onClick={() => onChange(p)}
            aria-current={p === page ? 'page' : undefined}
            className={cn(
              'h-8 min-w-8 rounded-lg px-2 text-sm font-medium transition-colors',
              p === page
                ? 'bg-brand-600 text-white'
                : 'border border-sand-300 bg-white text-ink-soft hover:bg-sand-100'
            )}
          >
            {p}
          </button>
        )
      )}

      <Button
        variant="secondary"
        size="icon-sm"
        onClick={() => onChange(page + 1)}
        disabled={page >= totalPages}
        aria-label="Next page"
      >
        <ChevronRight className="h-4 w-4" aria-hidden />
      </Button>
    </nav>
  );
}

/** Underlined tab bar. Pass `to` on an item to make it a router link instead. */
export function Tabs({ items = [], value, onChange, className }) {
  return (
    <div className={cn('-mb-px flex gap-1 overflow-x-auto border-b border-sand-200 scroll-slim', className)}>
      {items.map((item) => {
        const content = (
          <>
            {item.icon && <item.icon className="h-4 w-4 shrink-0" aria-hidden />}
            <span className="whitespace-nowrap">{item.label}</span>
            {item.count !== undefined && (
              <span className="rounded-full bg-sand-200 px-1.5 py-0.5 text-2xs font-semibold text-ink-soft">
                {number(item.count)}
              </span>
            )}
          </>
        );

        const classes = ({ isActive }) =>
          cn(
            'flex items-center gap-2 border-b-2 px-3.5 pb-2.5 pt-2 text-sm font-medium transition-colors',
            isActive
              ? 'border-brand-600 text-brand-700'
              : 'border-transparent text-ink-muted hover:border-sand-300 hover:text-ink'
          );

        if (item.to) {
          return (
            <NavLink key={item.to} to={item.to} end={item.end} className={classes}>
              {content}
            </NavLink>
          );
        }

        return (
          <button
            key={item.value}
            type="button"
            onClick={() => onChange?.(item.value)}
            className={classes({ isActive: item.value === value })}
          >
            {content}
          </button>
        );
      })}
    </div>
  );
}

/** Small stat readout used on dashboards and profile summaries. */
export function Stat({ label, value, hint, icon: Icon, tone = 'neutral', className }) {
  const tones = {
    neutral: 'bg-sand-100 text-ink-soft',
    brand: 'bg-brand-50 text-brand-600',
    accent: 'bg-accent-50 text-accent-600',
    success: 'bg-success-50 text-success-600',
    warning: 'bg-warning-50 text-warning-600',
    danger: 'bg-danger-50 text-danger-600',
  };

  return (
    <div className={cn('card p-4 sm:p-5', className)}>
      <div className="flex items-start justify-between gap-3">
        <p className="eyebrow">{label}</p>
        {Icon && (
          <span className={cn('grid h-8 w-8 shrink-0 place-items-center rounded-lg', tones[tone])}>
            <Icon className="h-4 w-4" aria-hidden />
          </span>
        )}
      </div>
      <p className="mt-2 font-display text-2xl font-semibold tabular-nums leading-none sm:text-[1.75rem]">
        {value}
      </p>
      {hint && <p className="mt-1.5 text-xs text-ink-muted">{hint}</p>}
    </div>
  );
}

/** Definition row: label on the left, value on the right. */
export function DetailRow({ label, value, className }) {
  return (
    <div className={cn('flex items-baseline justify-between gap-4 py-2', className)}>
      <dt className="shrink-0 text-sm text-ink-muted">{label}</dt>
      <dd className="min-w-0 text-right text-sm font-medium text-ink">{value ?? '—'}</dd>
    </div>
  );
}

export default Container;
