import { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  AlertTriangle,
  Check,
  Eye,
  EyeOff,
  Package,
  Pencil,
  Plus,
  Save,
  Search,
  Trash2,
  X,
} from 'lucide-react';
import toast from 'react-hot-toast';
import { cn } from '../../lib/cn';
import { endpoints } from '../../lib/api';
import { money, number, unitShort } from '../../lib/format';
import { PRODUCT_STATUS_META, SUPPLIER_SORT_OPTIONS } from '../../lib/constants';
import { useMeta } from '../../context/MetaContext';
import { Button } from '../../components/ui/Button';
import { Badge } from '../../components/ui/Badge';
import { Input, Select } from '../../components/ui/Input';
import { EmptyState, ErrorState, Skeleton } from '../../components/ui/Feedback';
import { ConfirmDialog } from '../../components/ui/Modal';
import { Pagination, SmartImage } from '../../components/ui/Misc';
import { DashboardShell } from '../../components/layout/DashboardShell';
import { SUPPLIER_NAV } from './Dashboard';

const STATUS_FILTERS = [
  { value: '', label: 'All' },
  { value: 'available', label: 'Available' },
  { value: 'out_of_stock', label: 'Out of stock' },
  { value: 'draft', label: 'Drafts' },
];

/**
 * Inventory management.
 *
 * Stock is the field suppliers change most often, so it is editable in place on
 * every row — one click, type, save — rather than requiring a trip through the
 * full product form.
 */
export default function SupplierProducts() {
  const [searchParams, setSearchParams] = useSearchParams();
  const queryClient = useQueryClient();
  const { categoryName, categories } = useMeta();

  const [status, setStatus] = useState(searchParams.get('status') ?? '');
  const [category, setCategory] = useState(searchParams.get('category') ?? '');
  const [lowStock, setLowStock] = useState(searchParams.get('lowStock') === 'true');
  const [sort, setSort] = useState('newest');
  const [term, setTerm] = useState('');
  const [debouncedTerm, setDebouncedTerm] = useState('');
  const [page, setPage] = useState(1);

  /** Row id currently being stock-edited, and the staged value. */
  const [editingStock, setEditingStock] = useState(null);
  const [stockDraft, setStockDraft] = useState('');
  const [pendingDelete, setPendingDelete] = useState(null);

  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedTerm(term.trim());
      setPage(1);
    }, 300);
    return () => clearTimeout(timer);
  }, [term]);

  /* Keep the URL in step so the view is linkable from the dashboard alerts. */
  useEffect(() => {
    const next = new URLSearchParams();
    if (status) next.set('status', status);
    if (category) next.set('category', category);
    if (lowStock) next.set('lowStock', 'true');
    setSearchParams(next, { replace: true });
  }, [status, category, lowStock, setSearchParams]);

  const { data, isLoading, isError, error, refetch } = useQuery({
    queryKey: ['supplier', 'products', { status, category, lowStock, sort, debouncedTerm, page }],
    queryFn: () =>
      endpoints.supplier.products({
        status: status || undefined,
        category: category || undefined,
        lowStock: lowStock ? 'true' : undefined,
        sort,
        q: debouncedTerm || undefined,
        page,
        limit: 15,
      }),
    placeholderData: (previous) => previous,
  });

  const invalidate = () => {
    queryClient.invalidateQueries({ queryKey: ['supplier', 'products'] });
    queryClient.invalidateQueries({ queryKey: ['supplier', 'dashboard'] });
  };

  const stockMutation = useMutation({
    mutationFn: ({ id, stock }) => endpoints.supplier.updateStock(id, stock),
    onSuccess: () => {
      toast.success('Stock updated');
      setEditingStock(null);
      invalidate();
    },
    onError: (err) => toast.error(err.message),
  });

  const statusMutation = useMutation({
    mutationFn: ({ id, status: next }) => endpoints.supplier.updateProductStatus(id, next),
    onSuccess: (res) => {
      toast.success(res.message ?? 'Availability updated');
      invalidate();
    },
    onError: (err) => toast.error(err.message),
  });

  const deleteMutation = useMutation({
    mutationFn: (id) => endpoints.supplier.deleteProduct(id),
    onSuccess: (res) => {
      toast.success(res.message ?? 'Product removed');
      setPendingDelete(null);
      invalidate();
    },
    onError: (err) => {
      toast.error(err.message);
      setPendingDelete(null);
    },
  });

  const products = data?.data ?? [];
  const pagination = data?.pagination;

  const startEditing = (product) => {
    setEditingStock(product.id);
    setStockDraft(String(product.stock));
  };

  const saveStock = (product) => {
    const next = Number(stockDraft);
    if (!Number.isFinite(next) || next < 0) {
      toast.error('Enter a stock quantity of zero or more');
      return;
    }
    if (next === product.stock) {
      setEditingStock(null);
      return;
    }
    stockMutation.mutate({ id: product.id, stock: next });
  };

  return (
    <DashboardShell
      eyebrow="Supplier console"
      title="Inventory"
      description="Your fabric catalogue. Edit stock in place, toggle availability, or open a listing to change its full specification."
      nav={SUPPLIER_NAV}
      action={
        <Button icon={Plus} to="/supplier/products/new">
          Add fabric
        </Button>
      }
    >
      {/* Filters */}
      <div className="mb-5 flex flex-col gap-3 lg:flex-row lg:items-center">
        <div className="w-full max-w-xs">
          <Input
            icon={Search}
            placeholder="Search your catalogue"
            aria-label="Search products"
            value={term}
            onChange={(e) => setTerm(e.target.value)}
            className="h-10"
          />
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="flex gap-1.5">
            {STATUS_FILTERS.map((option) => (
              <button
                key={option.value}
                type="button"
                onClick={() => {
                  setStatus(option.value);
                  setPage(1);
                }}
                className={cn(
                  'rounded-lg border px-3 py-2 text-xs font-medium transition-colors',
                  status === option.value
                    ? 'border-brand-600 bg-brand-600 text-white'
                    : 'border-sand-300 bg-white text-ink-soft hover:border-brand-300'
                )}
              >
                {option.label}
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={() => {
              setLowStock((v) => !v);
              setPage(1);
            }}
            className={cn(
              'inline-flex items-center gap-1.5 rounded-lg border px-3 py-2 text-xs font-medium transition-colors',
              lowStock
                ? 'border-warning-500 bg-warning-50 text-warning-700'
                : 'border-sand-300 bg-white text-ink-soft hover:border-warning-300'
            )}
          >
            <AlertTriangle className="h-3.5 w-3.5" aria-hidden />
            Low stock only
          </button>
        </div>

        <div className="flex gap-2 lg:ml-auto">
          <Select
            aria-label="Filter by category"
            value={category}
            onChange={(e) => {
              setCategory(e.target.value);
              setPage(1);
            }}
            placeholder="All categories"
            options={categories.map((c) => ({ value: c.slug, label: c.name }))}
            className="h-10 text-xs"
            containerClassName="w-auto min-w-[10rem]"
          />
          <Select
            aria-label="Sort"
            value={sort}
            onChange={(e) => setSort(e.target.value)}
            options={SUPPLIER_SORT_OPTIONS}
            className="h-10 text-xs"
            containerClassName="w-auto min-w-[10rem]"
          />
        </div>
      </div>

      {isError ? (
        <ErrorState error={error} onRetry={refetch} />
      ) : isLoading ? (
        <div className="space-y-3">
          {Array.from({ length: 6 }).map((_, i) => (
            <Skeleton key={i} className="h-20" />
          ))}
        </div>
      ) : products.length === 0 ? (
        <EmptyState
          icon={Package}
          title={debouncedTerm || status || lowStock ? 'Nothing matches those filters' : 'No fabrics listed yet'}
          description={
            debouncedTerm || status || lowStock
              ? 'Try clearing a filter or searching for a different name.'
              : 'Add your first fabric and it will appear in the marketplace immediately.'
          }
          action={
            debouncedTerm || status || lowStock ? 'Clear filters' : 'Add your first fabric'
          }
          onAction={
            debouncedTerm || status || lowStock
              ? () => {
                  setTerm('');
                  setStatus('');
                  setCategory('');
                  setLowStock(false);
                }
              : undefined
          }
          actionTo={debouncedTerm || status || lowStock ? undefined : '/supplier/products/new'}
        />
      ) : (
        <>
          <p className="mb-3.5 text-sm text-ink-muted">
            {number(pagination?.total ?? products.length)} fabric
            {(pagination?.total ?? products.length) === 1 ? '' : 's'}
          </p>

          {/* Desktop table */}
          <div className="hidden overflow-hidden rounded-xl border border-sand-200 bg-white lg:block">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-sand-200 bg-sand-50">
                <tr>
                  <th scope="col" className="px-4 py-2.5 text-xs font-semibold text-ink-soft">
                    Fabric
                  </th>
                  <th scope="col" className="px-3 py-2.5 text-xs font-semibold text-ink-soft">
                    Category
                  </th>
                  <th scope="col" className="px-3 py-2.5 text-right text-xs font-semibold text-ink-soft">
                    Price
                  </th>
                  <th scope="col" className="px-3 py-2.5 text-right text-xs font-semibold text-ink-soft">
                    Stock
                  </th>
                  <th scope="col" className="px-3 py-2.5 text-xs font-semibold text-ink-soft">
                    Status
                  </th>
                  <th scope="col" className="px-4 py-2.5 text-right text-xs font-semibold text-ink-soft">
                    Actions
                  </th>
                </tr>
              </thead>

              <tbody className="divide-y divide-sand-200">
                {products.map((product) => {
                  const statusMeta = PRODUCT_STATUS_META[product.status] ?? {
                    label: product.status,
                    tone: 'neutral',
                  };
                  const isEditing = editingStock === product.id;

                  return (
                    <tr key={product.id} className="transition-colors hover:bg-sand-50/60">
                      <td className="px-4 py-3">
                        <div className="flex items-center gap-3">
                          <SmartImage
                            src={product.primaryImage}
                            alt=""
                            ratio="aspect-square"
                            wrapperClassName="h-11 w-11 shrink-0 rounded-lg"
                          />
                          <div className="min-w-0">
                            <Link
                              to={`/supplier/products/${product.id}/edit`}
                              className="line-clamp-1 font-medium transition-colors hover:text-brand-700"
                            >
                              {product.name}
                            </Link>
                            <p className="mt-0.5 font-mono text-2xs text-ink-muted">{product.sku}</p>
                          </div>
                        </div>
                      </td>

                      <td className="px-3 py-3">
                        <p className="text-xs">{categoryName(product.category)}</p>
                        {product.fabricType && (
                          <p className="mt-0.5 text-2xs text-ink-muted">{product.fabricType}</p>
                        )}
                      </td>

                      <td className="px-3 py-3 text-right">
                        <p className="font-medium tabular-nums">{money(product.price)}</p>
                        <p className="text-2xs text-ink-muted">
                          per {unitShort(product.priceUnit)}
                        </p>
                      </td>

                      <td className="px-3 py-3 text-right">
                        {isEditing ? (
                          <div className="flex items-center justify-end gap-1">
                            <input
                              type="number"
                              min={0}
                              autoFocus
                              value={stockDraft}
                              onChange={(e) => setStockDraft(e.target.value)}
                              onKeyDown={(e) => {
                                if (e.key === 'Enter') saveStock(product);
                                if (e.key === 'Escape') setEditingStock(null);
                              }}
                              aria-label={`Stock for ${product.name}`}
                              className="h-8 w-20 rounded-lg border border-brand-400 px-2 text-right text-sm tabular-nums outline-none focus:ring-2 focus:ring-brand-500/30"
                            />
                            <button
                              type="button"
                              onClick={() => saveStock(product)}
                              disabled={stockMutation.isPending}
                              aria-label="Save stock"
                              className="grid h-8 w-8 place-items-center rounded-lg bg-brand-600 text-white transition-colors hover:bg-brand-700 disabled:opacity-50"
                            >
                              <Check className="h-3.5 w-3.5" aria-hidden />
                            </button>
                            <button
                              type="button"
                              onClick={() => setEditingStock(null)}
                              aria-label="Cancel"
                              className="grid h-8 w-8 place-items-center rounded-lg text-ink-muted transition-colors hover:bg-sand-100"
                            >
                              <X className="h-3.5 w-3.5" aria-hidden />
                            </button>
                          </div>
                        ) : (
                          <button
                            type="button"
                            onClick={() => startEditing(product)}
                            title="Click to edit stock"
                            className="group inline-flex items-center gap-1.5 rounded-lg px-2 py-1 transition-colors hover:bg-sand-200/70"
                          >
                            <span
                              className={cn(
                                'font-semibold tabular-nums',
                                product.stock === 0
                                  ? 'text-danger-600'
                                  : product.isLowStock
                                    ? 'text-warning-600'
                                    : 'text-ink'
                              )}
                            >
                              {number(product.stock)}
                            </span>
                            <span className="text-2xs text-ink-muted">
                              {unitShort(product.priceUnit)}
                            </span>
                            <Pencil
                              className="h-3 w-3 text-ink-muted opacity-0 transition-opacity group-hover:opacity-100"
                              aria-hidden
                            />
                          </button>
                        )}
                        {product.isLowStock && !isEditing && (
                          <p className="mt-0.5 text-2xs text-warning-600">Below threshold</p>
                        )}
                      </td>

                      <td className="px-3 py-3">
                        <Badge tone={statusMeta.tone} size="sm">
                          {statusMeta.label}
                        </Badge>
                      </td>

                      <td className="px-4 py-3">
                        <div className="flex items-center justify-end gap-1">
                          {product.status !== 'draft' && (
                            <button
                              type="button"
                              onClick={() =>
                                statusMutation.mutate({
                                  id: product.id,
                                  status:
                                    product.status === 'available' ? 'out_of_stock' : 'available',
                                })
                              }
                              disabled={statusMutation.isPending}
                              title={
                                product.status === 'available'
                                  ? 'Mark out of stock'
                                  : 'Mark available'
                              }
                              aria-label={
                                product.status === 'available'
                                  ? `Mark ${product.name} out of stock`
                                  : `Mark ${product.name} available`
                              }
                              className="grid h-8 w-8 place-items-center rounded-lg text-ink-muted transition-colors hover:bg-sand-200/70 hover:text-ink disabled:opacity-50"
                            >
                              {product.status === 'available' ? (
                                <Eye className="h-4 w-4" aria-hidden />
                              ) : (
                                <EyeOff className="h-4 w-4" aria-hidden />
                              )}
                            </button>
                          )}

                          <Link
                            to={`/supplier/products/${product.id}/edit`}
                            aria-label={`Edit ${product.name}`}
                            title="Edit"
                            className="grid h-8 w-8 place-items-center rounded-lg text-ink-muted transition-colors hover:bg-sand-200/70 hover:text-ink"
                          >
                            <Pencil className="h-4 w-4" aria-hidden />
                          </Link>

                          <button
                            type="button"
                            onClick={() => setPendingDelete(product)}
                            aria-label={`Delete ${product.name}`}
                            title="Delete"
                            className="grid h-8 w-8 place-items-center rounded-lg text-ink-muted transition-colors hover:bg-danger-50 hover:text-danger-600"
                          >
                            <Trash2 className="h-4 w-4" aria-hidden />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          {/* Mobile cards */}
          <ul className="space-y-3 lg:hidden">
            {products.map((product) => {
              const statusMeta = PRODUCT_STATUS_META[product.status] ?? {
                label: product.status,
                tone: 'neutral',
              };
              const isEditing = editingStock === product.id;

              return (
                <li key={product.id} className="rounded-xl border border-sand-200 bg-white p-3.5">
                  <div className="flex gap-3">
                    <SmartImage
                      src={product.primaryImage}
                      alt=""
                      ratio="aspect-square"
                      wrapperClassName="h-16 w-16 shrink-0 rounded-lg"
                    />
                    <div className="min-w-0 flex-1">
                      <Link
                        to={`/supplier/products/${product.id}/edit`}
                        className="line-clamp-2 text-sm font-semibold"
                      >
                        {product.name}
                      </Link>
                      <p className="mt-1 text-xs text-ink-muted">
                        {categoryName(product.category)} · {money(product.price)}/
                        {unitShort(product.priceUnit)}
                      </p>
                      <div className="mt-2 flex items-center gap-2">
                        <Badge tone={statusMeta.tone} size="sm">
                          {statusMeta.label}
                        </Badge>
                        {product.isLowStock && (
                          <Badge tone="warning" size="sm">
                            Low stock
                          </Badge>
                        )}
                      </div>
                    </div>
                  </div>

                  <div className="mt-3.5 flex items-center justify-between gap-3 border-t border-sand-200 pt-3">
                    {isEditing ? (
                      <div className="flex items-center gap-1.5">
                        <input
                          type="number"
                          min={0}
                          autoFocus
                          value={stockDraft}
                          onChange={(e) => setStockDraft(e.target.value)}
                          aria-label={`Stock for ${product.name}`}
                          className="h-9 w-24 rounded-lg border border-brand-400 px-2 text-right text-sm tabular-nums outline-none"
                        />
                        <Button
                          size="icon-sm"
                          onClick={() => saveStock(product)}
                          loading={stockMutation.isPending}
                          aria-label="Save stock"
                        >
                          <Save className="h-3.5 w-3.5" aria-hidden />
                        </Button>
                        <Button
                          size="icon-sm"
                          variant="ghost"
                          onClick={() => setEditingStock(null)}
                          aria-label="Cancel"
                        >
                          <X className="h-3.5 w-3.5" aria-hidden />
                        </Button>
                      </div>
                    ) : (
                      <button
                        type="button"
                        onClick={() => startEditing(product)}
                        className="inline-flex items-center gap-1.5 rounded-lg bg-sand-100 px-2.5 py-1.5 text-xs font-medium"
                      >
                        <span className="tabular-nums">
                          {number(product.stock)} {unitShort(product.priceUnit)}
                        </span>
                        <Pencil className="h-3 w-3 text-ink-muted" aria-hidden />
                      </button>
                    )}

                    <div className="flex gap-1.5">
                      <Button
                        variant="secondary"
                        size="xs"
                        to={`/supplier/products/${product.id}/edit`}
                      >
                        Edit
                      </Button>
                      <Button
                        variant="danger-ghost"
                        size="icon-sm"
                        onClick={() => setPendingDelete(product)}
                        aria-label={`Delete ${product.name}`}
                      >
                        <Trash2 className="h-3.5 w-3.5" aria-hidden />
                      </Button>
                    </div>
                  </div>
                </li>
              );
            })}
          </ul>

          {pagination?.totalPages > 1 && (
            <Pagination
              page={page}
              totalPages={pagination.totalPages}
              onChange={setPage}
              className="mt-8"
            />
          )}
        </>
      )}

      <ConfirmDialog
        open={Boolean(pendingDelete)}
        onClose={() => setPendingDelete(null)}
        onConfirm={() => deleteMutation.mutate(pendingDelete.id)}
        loading={deleteMutation.isPending}
        title="Delete this fabric?"
        message={`"${pendingDelete?.name}" will be removed from your catalogue and the marketplace. Historical orders keep their own copy of the details. If an order is still open, mark it out of stock instead.`}
        confirmLabel="Delete fabric"
      />
    </DashboardShell>
  );
}
