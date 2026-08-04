import { forwardRef, useId } from 'react';
import { AlertCircle } from 'lucide-react';
import { cn } from '../../lib/cn';

const base =
  'w-full rounded-xl border bg-white px-3.5 text-sm text-ink placeholder:text-ink-muted/70 ' +
  'transition-colors focus:outline-none focus:ring-2 focus:ring-brand-500/40 focus:border-brand-500 ' +
  'disabled:cursor-not-allowed disabled:bg-sand-100 disabled:text-ink-muted';

const tone = (error) => (error ? 'border-danger-400 focus:ring-danger-500/30 focus:border-danger-500' : 'border-sand-300');

/** Label + control + error, so a form field is always announced correctly. */
function Field({ id, label, error, hint, required, children, className }) {
  return (
    <div className={cn('w-full', className)}>
      {label && (
        <label htmlFor={id} className="field-label">
          {label}
          {required && <span className="ml-0.5 text-danger-500">*</span>}
        </label>
      )}
      {children}
      {error ? (
        <p className="mt-1.5 flex items-start gap-1 text-xs text-danger-600">
          <AlertCircle className="mt-px h-3.5 w-3.5 shrink-0" aria-hidden />
          <span>{error}</span>
        </p>
      ) : (
        hint && <p className="hint">{hint}</p>
      )}
    </div>
  );
}

export const Input = forwardRef(function Input(
  { label, error, hint, required, className, containerClassName, icon: Icon, suffix, id, ...props },
  ref
) {
  const generated = useId();
  const inputId = id ?? generated;

  return (
    <Field
      id={inputId}
      label={label}
      error={error}
      hint={hint}
      required={required}
      className={containerClassName}
    >
      <div className="relative">
        {Icon && (
          <Icon
            className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-muted"
            aria-hidden
          />
        )}
        <input
          ref={ref}
          id={inputId}
          required={required}
          aria-invalid={error ? 'true' : undefined}
          className={cn(
            base,
            tone(error),
            'h-11',
            Icon && 'pl-10',
            suffix && 'pr-14',
            className
          )}
          {...props}
        />
        {suffix && (
          <span className="pointer-events-none absolute right-3.5 top-1/2 -translate-y-1/2 text-xs font-medium text-ink-muted">
            {suffix}
          </span>
        )}
      </div>
    </Field>
  );
});

export const Textarea = forwardRef(function Textarea(
  { label, error, hint, required, className, containerClassName, rows = 4, id, ...props },
  ref
) {
  const generated = useId();
  const inputId = id ?? generated;

  return (
    <Field
      id={inputId}
      label={label}
      error={error}
      hint={hint}
      required={required}
      className={containerClassName}
    >
      <textarea
        ref={ref}
        id={inputId}
        rows={rows}
        required={required}
        aria-invalid={error ? 'true' : undefined}
        className={cn(base, tone(error), 'resize-y py-2.5 leading-relaxed', className)}
        {...props}
      />
    </Field>
  );
});

export const Select = forwardRef(function Select(
  { label, error, hint, required, className, containerClassName, options = [], placeholder, children, id, ...props },
  ref
) {
  const generated = useId();
  const inputId = id ?? generated;

  return (
    <Field
      id={inputId}
      label={label}
      error={error}
      hint={hint}
      required={required}
      className={containerClassName}
    >
      <select
        ref={ref}
        id={inputId}
        required={required}
        aria-invalid={error ? 'true' : undefined}
        className={cn(
          base,
          tone(error),
          'h-11 appearance-none bg-[length:16px] bg-[right_0.85rem_center] bg-no-repeat pr-10',
          className
        )}
        style={{
          backgroundImage:
            "url(\"data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='16' height='16' viewBox='0 0 24 24' fill='none' stroke='%2379716a' stroke-width='2.5' stroke-linecap='round'%3E%3Cpath d='M6 9l6 6 6-6'/%3E%3C/svg%3E\")",
        }}
        {...props}
      >
        {placeholder && <option value="">{placeholder}</option>}
        {options.map((opt) => {
          const value = typeof opt === 'string' ? opt : opt.value;
          const text = typeof opt === 'string' ? opt : opt.label;
          return (
            <option key={value} value={value}>
              {text}
            </option>
          );
        })}
        {children}
      </select>
    </Field>
  );
});

/** Checkbox with an inline label — used for filters and form toggles. */
export function Checkbox({ label, description, className, id, ...props }) {
  const generated = useId();
  const inputId = id ?? generated;

  return (
    <div className={cn('flex items-start gap-2.5', className)}>
      <input
        type="checkbox"
        id={inputId}
        className="mt-0.5 h-4 w-4 shrink-0 cursor-pointer rounded border-sand-400 text-brand-600 focus:ring-2 focus:ring-brand-500/40"
        {...props}
      />
      {(label || description) && (
        <label htmlFor={inputId} className="cursor-pointer select-none text-sm leading-snug">
          <span className="text-ink">{label}</span>
          {description && <span className="mt-0.5 block text-xs text-ink-muted">{description}</span>}
        </label>
      )}
    </div>
  );
}

export default Input;
