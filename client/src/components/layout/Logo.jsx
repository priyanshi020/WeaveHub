import { cn } from '../../lib/cn';

/**
 * The wordmark. The glyph is an interlaced warp-and-weft motif — a literal weave,
 * drawn inline so it needs no asset request and inherits the current colour.
 */
export function Logo({ className, showText = true, tone = 'default' }) {
  const mark = tone === 'inverse' ? 'text-white' : 'text-brand-600';
  const text = tone === 'inverse' ? 'text-white' : 'text-ink';

  return (
    <span className={cn('inline-flex items-center gap-2.5', className)}>
      <svg
        viewBox="0 0 32 32"
        className={cn('h-8 w-8 shrink-0', mark)}
        fill="none"
        aria-hidden
      >
        <rect x="1" y="1" width="30" height="30" rx="9" fill="currentColor" opacity="0.12" />
        {/* Warp — vertical threads */}
        <path
          d="M11 7v18M16 7v18M21 7v18"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
          opacity="0.45"
        />
        {/* Weft — horizontal threads passing over and under */}
        <path
          d="M7 12h18M7 20h18"
          stroke="currentColor"
          strokeWidth="2.4"
          strokeLinecap="round"
        />
      </svg>

      {showText && (
        <span className={cn('font-display text-[1.35rem] font-semibold leading-none tracking-tight', text)}>
          Weave<span className="text-accent-500">Hub</span>
        </span>
      )}
    </span>
  );
}

export default Logo;
