import { cn } from '../../lib/cn';

const TONES = {
  neutral: 'bg-sand-200 text-ink-soft',
  brand: 'bg-brand-100 text-brand-700',
  accent: 'bg-accent-100 text-accent-700',
  success: 'bg-success-100 text-success-700',
  warning: 'bg-warning-100 text-warning-700',
  danger: 'bg-danger-100 text-danger-700',
  outline: 'border border-sand-300 text-ink-soft bg-white',
  dark: 'bg-brand-800 text-white',
};

const SIZES = {
  sm: 'px-2 py-0.5 text-2xs',
  md: 'px-2.5 py-1 text-xs',
};

export function Badge({ tone = 'neutral', size = 'md', icon: Icon, className, children, ...props }) {
  return (
    <span
      className={cn(
        'inline-flex items-center gap-1 rounded-full font-semibold',
        SIZES[size],
        TONES[tone],
        className
      )}
      {...props}
    >
      {Icon && <Icon className="h-3 w-3 shrink-0" aria-hidden />}
      {children}
    </span>
  );
}

/** A small coloured dot, used where a full badge would be too heavy. */
export function Dot({ tone = 'neutral', className }) {
  const colors = {
    neutral: 'bg-sand-400',
    brand: 'bg-brand-500',
    accent: 'bg-accent-500',
    success: 'bg-success-500',
    warning: 'bg-warning-500',
    danger: 'bg-danger-500',
  };
  return <span className={cn('inline-block h-2 w-2 shrink-0 rounded-full', colors[tone], className)} />;
}

export default Badge;
