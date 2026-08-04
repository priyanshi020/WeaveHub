import { Link } from 'react-router-dom';
import { Award } from 'lucide-react';
import { cn } from '../../lib/cn';
import { money, unitShort } from '../../lib/format';
import { Badge } from '../ui/Badge';
import { SmartImage } from '../ui/Misc';

/**
 * Side-by-side fabric comparison.
 *
 * The server computes both the rows and the "best on this axis" highlights, so
 * the winner badges reflect the same numbers shown in the table rather than a
 * second, possibly divergent, client-side calculation.
 */
export function ComparisonTable({ comparison, compact = false, className }) {
  if (!comparison?.products?.length) return null;

  const { products, rows, highlights } = comparison;

  /** Winner labels grouped per product id. */
  const awards = products.reduce((acc, product) => {
    acc[product.id] = Object.values(highlights ?? {})
      .filter((h) => h?.id === product.id)
      .map((h) => h.label);
    return acc;
  }, {});

  return (
    <div className={cn('overflow-x-auto scroll-slim', className)}>
      <table className="w-full min-w-[34rem] border-collapse text-left">
        <thead>
          <tr>
            <th
              scope="col"
              className={cn(
                'sticky left-0 z-10 bg-white align-bottom',
                compact ? 'w-24 px-2.5 py-2' : 'w-40 px-4 py-3'
              )}
            >
              <span className="eyebrow">Comparing</span>
            </th>

            {products.map((product) => (
              <th
                key={product.id}
                scope="col"
                className={cn('align-top', compact ? 'px-2.5 py-2' : 'px-4 py-3')}
              >
                <Link to={`/product/${product.slug ?? product.id}`} className="group block">
                  <SmartImage
                    src={product.image}
                    alt=""
                    ratio="aspect-[4/3]"
                    wrapperClassName={cn('mb-2 rounded-lg', compact ? 'w-full' : 'w-full')}
                    className="transition-transform duration-500 group-hover:scale-105"
                  />
                  <span
                    className={cn(
                      'block font-semibold leading-snug transition-colors group-hover:text-brand-700',
                      compact ? 'line-clamp-2 text-2xs' : 'line-clamp-2 text-sm'
                    )}
                  >
                    {product.name}
                  </span>
                  <span
                    className={cn(
                      'mt-1 block font-semibold tabular-nums text-brand-700',
                      compact ? 'text-2xs' : 'text-sm'
                    )}
                  >
                    {money(product.price)}
                    <span className="font-normal text-ink-muted">/{unitShort(product.priceUnit)}</span>
                  </span>
                  {!product.inStock && (
                    <Badge tone="danger" size="sm" className="mt-1.5">
                      Out of stock
                    </Badge>
                  )}
                </Link>

                {awards[product.id]?.length > 0 && (
                  <ul className="mt-2 space-y-1">
                    {awards[product.id].map((label) => (
                      <li
                        key={label}
                        className="inline-flex items-center gap-1 rounded-full bg-success-50 px-1.5 py-0.5 text-2xs font-medium text-success-700"
                      >
                        <Award className="h-2.5 w-2.5 shrink-0" aria-hidden />
                        {label}
                      </li>
                    ))}
                  </ul>
                )}
              </th>
            ))}
          </tr>
        </thead>

        <tbody>
          {rows.map((row, rowIndex) => (
            <tr key={row.key} className={rowIndex % 2 === 0 ? 'bg-sand-50/70' : 'bg-white'}>
              <th
                scope="row"
                className={cn(
                  'sticky left-0 z-10 whitespace-nowrap font-medium text-ink-muted',
                  rowIndex % 2 === 0 ? 'bg-sand-50/70' : 'bg-white',
                  compact ? 'px-2.5 py-1.5 text-2xs' : 'px-4 py-2.5 text-xs'
                )}
              >
                {row.label}
              </th>
              {row.values.map((value, index) => (
                <td
                  key={`${row.key}-${index}`}
                  className={cn(
                    'align-top text-ink',
                    compact ? 'px-2.5 py-1.5 text-2xs' : 'px-4 py-2.5 text-sm'
                  )}
                >
                  {value}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export default ComparisonTable;
