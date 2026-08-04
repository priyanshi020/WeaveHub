import { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { Mic, Search, Sparkles, X } from 'lucide-react';
import { cn } from '../../lib/cn';
import { endpoints } from '../../lib/api';
import { pricePerUnit, titleCase } from '../../lib/format';
import { useSpeechInput } from '../../lib/useSpeech';
import { SmartImage } from '../ui/Misc';

/** Debounces a value so typing doesn't fire a request per keystroke. */
function useDebounced(value, delay = 220) {
  const [debounced, setDebounced] = useState(value);
  useEffect(() => {
    const timer = setTimeout(() => setDebounced(value), delay);
    return () => clearTimeout(timer);
  }, [value, delay]);
  return debounced;
}

/**
 * Marketplace search with product typeahead and voice dictation.
 *
 * Plain keyword search goes to /marketplace?q=… — the same grid a buyer would
 * reach by browsing. Choosing "Ask the assistant" routes the phrase through
 * natural-language search instead. Both paths stay available at all times, so
 * the AI never becomes the only way to find something.
 */
export function SearchBar({
  size = 'md',
  placeholder = 'Search fabrics, weaves, GSM, certifications…',
  onSubmit,
  autoFocus = false,
  showAiHint = true,
  className,
}) {
  const navigate = useNavigate();
  const [term, setTerm] = useState('');
  const [open, setOpen] = useState(false);
  const [highlighted, setHighlighted] = useState(-1);

  const wrapperRef = useRef(null);
  const inputRef = useRef(null);

  const debounced = useDebounced(term.trim());

  const { data, isFetching } = useQuery({
    queryKey: ['suggest', debounced],
    queryFn: () => endpoints.products.suggest(debounced),
    enabled: debounced.length >= 2,
    staleTime: 60_000,
  });

  const suggestions = data?.data ?? [];

  const voice = useSpeechInput({
    onResult: (transcript) => {
      setTerm(transcript);
      // Spoken input is nearly always a full phrase — run it immediately.
      submit(transcript);
    },
  });

  /* Close the panel on an outside click. */
  useEffect(() => {
    if (!open) return undefined;
    const onPointerDown = (event) => {
      if (!wrapperRef.current?.contains(event.target)) setOpen(false);
    };
    document.addEventListener('mousedown', onPointerDown);
    return () => document.removeEventListener('mousedown', onPointerDown);
  }, [open]);

  function submit(value = term, { ai = false } = {}) {
    const q = String(value).trim();
    if (!q) return;
    setOpen(false);
    inputRef.current?.blur();

    if (onSubmit) {
      onSubmit(q, { ai });
      return;
    }
    navigate(`/marketplace?${new URLSearchParams(ai ? { ask: q } : { q }).toString()}`);
  }

  function onKeyDown(event) {
    // The assistant path is worth a shortcut: Cmd/Ctrl+Enter.
    if (event.key === 'Enter' && (event.metaKey || event.ctrlKey)) {
      event.preventDefault();
      submit(term, { ai: true });
      return;
    }

    if (event.key === 'Enter') {
      event.preventDefault();
      const picked = suggestions[highlighted];
      if (picked) {
        setOpen(false);
        navigate(`/product/${picked.slug}`);
      } else {
        submit();
      }
      return;
    }

    if (event.key === 'Escape') {
      setOpen(false);
      setHighlighted(-1);
      return;
    }

    if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
      if (!suggestions.length) return;
      event.preventDefault();
      const delta = event.key === 'ArrowDown' ? 1 : -1;
      setHighlighted((prev) => {
        const next = prev + delta;
        if (next < -1) return suggestions.length - 1;
        if (next >= suggestions.length) return -1;
        return next;
      });
    }
  }

  const heights = { md: 'h-12', lg: 'h-14' };
  const showPanel = open && term.trim().length >= 2;

  return (
    <div ref={wrapperRef} className={cn('relative w-full', className)}>
      <div
        className={cn(
          'flex items-center gap-2 rounded-xl border border-sand-300 bg-white pl-4 pr-2 transition-shadow',
          'focus-within:border-brand-500 focus-within:ring-2 focus-within:ring-brand-500/25',
          heights[size]
        )}
      >
        <Search className="h-4 w-4 shrink-0 text-ink-muted" aria-hidden />

        <input
          ref={inputRef}
          type="search"
          value={term}
          autoFocus={autoFocus}
          onChange={(e) => {
            setTerm(e.target.value);
            setOpen(true);
            setHighlighted(-1);
          }}
          onFocus={() => setOpen(true)}
          onKeyDown={onKeyDown}
          placeholder={voice.listening ? 'Listening…' : placeholder}
          aria-label="Search the marketplace"
          aria-autocomplete="list"
          aria-expanded={showPanel}
          className="min-w-0 flex-1 bg-transparent text-sm text-ink outline-none placeholder:text-ink-muted/70 [&::-webkit-search-cancel-button]:hidden"
        />

        {voice.interim && (
          <span className="hidden max-w-[10rem] truncate text-xs italic text-ink-muted sm:block">
            {voice.interim}
          </span>
        )}

        {term && (
          <button
            type="button"
            onClick={() => {
              setTerm('');
              inputRef.current?.focus();
            }}
            aria-label="Clear search"
            className="grid h-7 w-7 shrink-0 place-items-center rounded-lg text-ink-muted hover:bg-sand-100"
          >
            <X className="h-3.5 w-3.5" aria-hidden />
          </button>
        )}

        {voice.supported && (
          <button
            type="button"
            onClick={voice.toggle}
            aria-label={voice.listening ? 'Stop voice search' : 'Search by voice'}
            title={voice.listening ? 'Stop listening' : 'Search by voice'}
            className={cn(
              'relative grid h-8 w-8 shrink-0 place-items-center rounded-lg transition-colors',
              voice.listening
                ? 'bg-danger-500 text-white'
                : 'text-ink-muted hover:bg-sand-100 hover:text-ink'
            )}
          >
            {voice.listening && (
              <span className="absolute inset-0 animate-pulse-ring rounded-lg bg-danger-500/50" aria-hidden />
            )}
            <Mic className="relative h-4 w-4" aria-hidden />
          </button>
        )}

        <button
          type="button"
          onClick={() => submit()}
          className="hidden shrink-0 rounded-lg bg-brand-600 px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-brand-700 sm:block"
        >
          Search
        </button>
      </div>

      {voice.error && <p className="mt-1.5 text-xs text-danger-600">{voice.error}</p>}

      {showPanel && (
        <div className="absolute inset-x-0 top-full z-50 mt-2 animate-scale-in overflow-hidden rounded-xl border border-sand-200 bg-white shadow-lift">
          {showAiHint && (
            <button
              type="button"
              onClick={() => submit(term, { ai: true })}
              className={cn(
                'flex w-full items-center gap-3 border-b border-sand-200 px-4 py-3 text-left transition-colors',
                highlighted === -1 ? 'bg-brand-50' : 'hover:bg-sand-100'
              )}
            >
              <span className="grid h-8 w-8 shrink-0 place-items-center rounded-lg bg-brand-100 text-brand-600">
                <Sparkles className="h-4 w-4" aria-hidden />
              </span>
              <span className="min-w-0 flex-1">
                <span className="block truncate text-sm font-medium text-ink">
                  Ask the assistant: “{term.trim()}”
                </span>
                <span className="block text-xs text-ink-muted">
                  Understands weight, budget, certification and use case
                </span>
              </span>
              <kbd className="hidden shrink-0 rounded border border-sand-300 bg-sand-100 px-1.5 py-0.5 text-2xs font-medium text-ink-muted sm:block">
                ⌘↵
              </kbd>
            </button>
          )}

          {suggestions.length > 0 ? (
            <ul role="listbox" className="max-h-80 overflow-y-auto py-1 scroll-slim">
              {suggestions.map((item, index) => (
                <li key={item.id}>
                  <button
                    type="button"
                    role="option"
                    aria-selected={index === highlighted}
                    onMouseEnter={() => setHighlighted(index)}
                    onClick={() => {
                      setOpen(false);
                      navigate(`/product/${item.slug}`);
                    }}
                    className={cn(
                      'flex w-full items-center gap-3 px-4 py-2.5 text-left transition-colors',
                      index === highlighted ? 'bg-sand-100' : 'hover:bg-sand-50'
                    )}
                  >
                    <SmartImage
                      src={item.image}
                      alt=""
                      ratio="aspect-square"
                      wrapperClassName="h-10 w-10 shrink-0 rounded-lg"
                    />
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-sm font-medium text-ink">{item.label}</span>
                      <span className="block truncate text-xs text-ink-muted">
                        {[item.fabricType, titleCase(item.category)].filter(Boolean).join(' · ')}
                      </span>
                    </span>
                    <span className="shrink-0 text-xs font-semibold tabular-nums text-ink-soft">
                      {pricePerUnit(item.price, item.priceUnit)}
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          ) : (
            <p className="px-4 py-3 text-sm text-ink-muted">
              {isFetching ? 'Searching…' : 'No direct matches — try the assistant above.'}
            </p>
          )}
        </div>
      )}
    </div>
  );
}

export default SearchBar;
