import { useNavigate } from 'react-router-dom';
import { GitCompare, X } from 'lucide-react';
import { money, unitShort } from '../../lib/format';
import { Button } from '../ui/Button';
import { SmartImage } from '../ui/Misc';

/**
 * Docked comparison tray.
 *
 * Selections are carried to /compare as ids in the URL rather than in memory, so
 * the comparison survives a refresh and can be shared with a colleague.
 */
export function CompareTray({ products = [], onRemove, onClear }) {
  const navigate = useNavigate();

  if (!products.length) return null;

  const ids = products.map((p) => p.id ?? p._id);
  const canCompare = products.length >= 2;

  return (
    <div className="fixed inset-x-0 bottom-0 z-30 border-t border-sand-200 bg-white/95 shadow-lift backdrop-blur">
      <div className="mx-auto flex max-w-7xl flex-wrap items-center gap-3 px-4 py-3 sm:px-6 lg:px-8">
        <div className="flex items-center gap-2 text-sm font-semibold">
          <GitCompare className="h-4 w-4 text-brand-600" aria-hidden />
          <span className="hidden sm:inline">Comparing</span>
          <span className="text-ink-muted">{products.length}/4</span>
        </div>

        <ul className="flex min-w-0 flex-1 gap-2 overflow-x-auto scroll-slim">
          {products.map((product) => (
            <li
              key={product.id ?? product._id}
              className="group relative flex shrink-0 items-center gap-2 rounded-lg border border-sand-200 bg-white py-1 pl-1 pr-2"
            >
              <SmartImage
                src={product.primaryImage ?? product.images?.[0]?.url}
                alt=""
                ratio="aspect-square"
                wrapperClassName="h-8 w-8 shrink-0 rounded-md"
              />
              <span className="min-w-0">
                <span className="block max-w-[8rem] truncate text-2xs font-medium">
                  {product.name}
                </span>
                <span className="block text-2xs tabular-nums text-ink-muted">
                  {money(product.price)}/{unitShort(product.priceUnit)}
                </span>
              </span>
              <button
                type="button"
                onClick={() => onRemove(product)}
                aria-label={`Remove ${product.name} from comparison`}
                className="grid h-5 w-5 shrink-0 place-items-center rounded text-ink-muted transition-colors hover:bg-danger-50 hover:text-danger-600"
              >
                <X className="h-3 w-3" aria-hidden />
              </button>
            </li>
          ))}
        </ul>

        <div className="flex shrink-0 items-center gap-2">
          <Button variant="ghost" size="sm" onClick={onClear}>
            Clear
          </Button>
          <Button
            size="sm"
            icon={GitCompare}
            disabled={!canCompare}
            title={canCompare ? undefined : 'Pick at least two fabrics'}
            onClick={() => navigate(`/compare?ids=${ids.join(',')}`)}
          >
            Compare
            <span className="hidden sm:inline">&nbsp;now</span>
          </Button>
        </div>
      </div>
    </div>
  );
}

export default CompareTray;
