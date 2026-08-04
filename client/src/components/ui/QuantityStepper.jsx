import { useEffect, useState } from 'react';
import { Minus, Plus } from 'lucide-react';
import { cn } from '../../lib/cn';
import { number, unitShort } from '../../lib/format';

/**
 * Bulk quantity control.
 *
 * B2B quantities are in the hundreds, so stepping moves by a sensible increment
 * derived from the MOQ rather than by one. The field stays free-text while
 * focused and only clamps on blur — clamping mid-typing makes it impossible to
 * replace "500" with "1200".
 */
export function QuantityStepper({
  value,
  onChange,
  min = 1,
  max,
  unit = 'meter',
  step,
  size = 'md',
  disabled = false,
  className,
}) {
  const [draft, setDraft] = useState(String(value ?? min));

  useEffect(() => {
    setDraft(String(value ?? min));
  }, [value, min]);

  /* Round increments: 50 for a 50m MOQ, 100 for 100m, and so on. */
  const increment = step ?? Math.max(1, Math.round(min / 10) * 10 || 10);

  const clamp = (n) => {
    let next = Number.isFinite(n) ? n : min;
    next = Math.max(min, next);
    if (max !== undefined && max > 0) next = Math.min(max, next);
    return Math.round(next);
  };

  const commit = (n) => {
    const clamped = clamp(n);
    setDraft(String(clamped));
    if (clamped !== value) onChange?.(clamped);
  };

  const heights = { sm: 'h-9', md: 'h-11' };
  const btn = size === 'sm' ? 'h-9 w-9' : 'h-11 w-11';

  return (
    <div className={cn('inline-flex flex-col gap-1', className)}>
      <div
        className={cn(
          'inline-flex items-stretch overflow-hidden rounded-xl border border-sand-300 bg-white',
          disabled && 'opacity-60',
          heights[size]
        )}
      >
        <button
          type="button"
          onClick={() => commit(Number(value) - increment)}
          disabled={disabled || Number(value) <= min}
          aria-label={`Decrease by ${increment} ${unitShort(unit)}`}
          className={cn(
            'grid shrink-0 place-items-center text-ink-soft transition-colors hover:bg-sand-100',
            'disabled:pointer-events-none disabled:text-sand-400',
            btn
          )}
        >
          <Minus className="h-4 w-4" aria-hidden />
        </button>

        <div className="flex min-w-0 items-center border-x border-sand-200">
          <input
            type="number"
            inputMode="numeric"
            value={draft}
            disabled={disabled}
            onChange={(e) => setDraft(e.target.value)}
            onBlur={() => commit(Number(draft))}
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                e.preventDefault();
                commit(Number(draft));
              }
            }}
            aria-label={`Quantity in ${unitShort(unit)}`}
            className="w-16 bg-transparent text-center text-sm font-semibold tabular-nums outline-none sm:w-20"
          />
          <span className="pr-2.5 text-xs font-medium text-ink-muted">{unitShort(unit)}</span>
        </div>

        <button
          type="button"
          onClick={() => commit(Number(value) + increment)}
          disabled={disabled || (max !== undefined && Number(value) >= max)}
          aria-label={`Increase by ${increment} ${unitShort(unit)}`}
          className={cn(
            'grid shrink-0 place-items-center text-ink-soft transition-colors hover:bg-sand-100',
            'disabled:pointer-events-none disabled:text-sand-400',
            btn
          )}
        >
          <Plus className="h-4 w-4" aria-hidden />
        </button>
      </div>

      {min > 1 && (
        <p className="text-2xs text-ink-muted">
          Minimum order {number(min)} {unitShort(unit)}
        </p>
      )}
    </div>
  );
}

export default QuantityStepper;
