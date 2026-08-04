/**
 * Cart state.
 *
 * The server owns the cart — it revalidates stock, re-resolves bulk-tier pricing
 * and groups lines by supplier. Every mutation here therefore posts and takes the
 * returned cart as the new truth rather than patching a local copy, which is
 * what keeps the displayed price identical to the price that will be charged.
 */

import { createContext, useCallback, useContext, useMemo } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import toast from 'react-hot-toast';
import { endpoints } from '../lib/api';
import { useAuth } from './AuthContext';

const CartContext = createContext(null);

const EMPTY_CART = {
  items: [],
  groups: [],
  itemCount: 0,
  lineCount: 0,
  subtotal: 0,
  shippingFee: 0,
  tax: 0,
  total: 0,
  hasIssues: false,
};

export function CartProvider({ children }) {
  const { isBuyer, isAuthenticated } = useAuth();
  const queryClient = useQueryClient();

  // Only buyers have a cart; suppliers and visitors never fetch one.
  const enabled = isAuthenticated && isBuyer;

  const { data, isLoading, isFetching } = useQuery({
    queryKey: ['cart'],
    queryFn: () => endpoints.cart.get(),
    enabled,
    staleTime: 15_000,
  });

  const cart = enabled ? (data?.data ?? EMPTY_CART) : EMPTY_CART;

  const write = (fn) => ({
    mutationFn: fn,
    onSuccess: (res) => {
      queryClient.setQueryData(['cart'], res);
    },
    onError: (err) => {
      toast.error(err.message || 'Could not update your cart');
    },
  });

  const addMutation = useMutation(write((body) => endpoints.cart.add(body)));
  const updateMutation = useMutation(
    write(({ itemId, ...body }) => endpoints.cart.update(itemId, body))
  );
  const removeMutation = useMutation(write((itemId) => endpoints.cart.remove(itemId)));
  const clearMutation = useMutation(write(() => endpoints.cart.clear()));

  const addItem = useCallback(
    async ({ productId, quantity, color, name }) => {
      const res = await addMutation.mutateAsync({ productId, quantity, color });
      toast.success(res?.message || `${name ?? 'Fabric'} added to cart`);
      return res;
    },
    [addMutation]
  );

  const updateItem = useCallback(
    (itemId, patch) => updateMutation.mutateAsync({ itemId, ...patch }),
    [updateMutation]
  );

  const removeItem = useCallback(
    async (itemId) => {
      await removeMutation.mutateAsync(itemId);
      toast.success('Removed from cart');
    },
    [removeMutation]
  );

  const clearCart = useCallback(() => clearMutation.mutateAsync(), [clearMutation]);

  /** Called after checkout — the server has emptied the cart already. */
  const resetCart = useCallback(() => {
    queryClient.setQueryData(['cart'], { data: EMPTY_CART });
    queryClient.invalidateQueries({ queryKey: ['cart'] });
  }, [queryClient]);

  const value = useMemo(
    () => ({
      cart,
      isLoading: enabled && isLoading,
      isMutating:
        addMutation.isPending ||
        updateMutation.isPending ||
        removeMutation.isPending ||
        clearMutation.isPending,
      isFetching,
      addItem,
      updateItem,
      removeItem,
      clearCart,
      resetCart,
      /** Quantity of a product already in the cart, for "in cart" affordances. */
      quantityOf: (productId) =>
        cart.items
          .filter((i) => i.productId === productId)
          .reduce((sum, i) => sum + i.quantity, 0),
    }),
    [
      cart,
      enabled,
      isLoading,
      isFetching,
      addMutation.isPending,
      updateMutation.isPending,
      removeMutation.isPending,
      clearMutation.isPending,
      addItem,
      updateItem,
      removeItem,
      clearCart,
      resetCart,
    ]
  );

  return <CartContext.Provider value={value}>{children}</CartContext.Provider>;
}

export function useCart() {
  const ctx = useContext(CartContext);
  if (!ctx) throw new Error('useCart must be used inside <CartProvider>');
  return ctx;
}

export default CartContext;
