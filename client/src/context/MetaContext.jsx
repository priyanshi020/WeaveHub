/**
 * Marketplace taxonomy — categories, fabric types, weaves, certifications and
 * the onboarding option bands — fetched once from /api/meta and shared.
 *
 * Filters, product forms and onboarding all read from here, so the vocabulary
 * the client offers can never drift from what the API will accept.
 */

import { createContext, useContext, useMemo } from 'react';
import { useQuery } from '@tanstack/react-query';
import { endpoints } from '../lib/api';

const MetaContext = createContext(null);

/** Safe defaults so first paint isn't blocked on a network round trip. */
const EMPTY = {
  categories: [],
  fabricTypes: [],
  weaves: [],
  finishes: [],
  certifications: [],
  priceUnits: ['meter', 'yard', 'kg', 'piece', 'roll'],
  businessTypes: [],
  industries: [],
  orderQuantityBands: [],
  budgetBands: [],
  orderStatuses: [],
  orderStatusLabels: {},
  currency: '₹',
  ai: { enabled: true, provider: 'local', llm: false },
};

export function MetaProvider({ children }) {
  const { data, isLoading } = useQuery({
    queryKey: ['meta'],
    queryFn: () => endpoints.meta.all(),
    // The taxonomy is effectively static for the life of a session.
    staleTime: Infinity,
    gcTime: Infinity,
    retry: 1,
  });

  /**
   * Live per-category product counts. Kept as a separate query because the
   * counts move as suppliers list and delist, while the taxonomy does not.
   */
  const counts = useQuery({
    queryKey: ['meta', 'categories'],
    queryFn: () => endpoints.meta.categories(),
    staleTime: 5 * 60_000,
    retry: 1,
  });

  const meta = data?.data ?? EMPTY;

  const value = useMemo(() => {
    const countBySlug = new Map(
      (counts.data?.data ?? []).map((c) => [c.slug, c.productCount ?? 0])
    );

    const categories = meta.categories.map((c) => ({
      ...c,
      productCount: countBySlug.get(c.slug) ?? c.productCount ?? 0,
    }));

    const categoryBySlug = new Map(categories.map((c) => [c.slug, c]));

    return {
      ...meta,
      categories,
      totalProducts: categories.reduce((sum, c) => sum + c.productCount, 0),
      isLoading,
      categoryBySlug,
      categoryName: (slug) => categoryBySlug.get(slug)?.name ?? slug,
    };
  }, [meta, counts.data, isLoading]);

  return <MetaContext.Provider value={value}>{children}</MetaContext.Provider>;
}

export function useMeta() {
  const ctx = useContext(MetaContext);
  if (!ctx) throw new Error('useMeta must be used inside <MetaProvider>');
  return ctx;
}

export default MetaContext;
