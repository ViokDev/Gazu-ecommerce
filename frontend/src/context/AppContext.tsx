"use client";

import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from "react";
import { toast } from "sonner";
import {
  ApiError,
  apiFetch,
  clearStoredToken,
  getOrCreateSessionId,
  getStoredToken,
  setStoredToken,
} from "@/lib/api";
import type { CartResponse, User, WishlistItem } from "@/types";

const EMPTY_CART: CartResponse = {
  items: [],
  subtotal: 0,
  total_items: 0,
  free_delivery_threshold: 999,
  free_delivery_remaining: 999,
  is_free_delivery: false,
};

interface AppContextValue {
  user: User | null;
  token: string | null;
  isLoadingAuth: boolean;
  cart: CartResponse;
  isCartLoading: boolean;
  wishlistIds: number[];
  isCartOpen: boolean;
  setIsCartOpen: (open: boolean) => void;
  isSearchOpen: boolean;
  setIsSearchOpen: (open: boolean) => void;
  refreshCart: () => Promise<void>;
  addToCart: (productVariantId: number, quantity?: number) => Promise<void>;
  updateCartItem: (cartItemId: number, quantity: number) => Promise<void>;
  removeCartItem: (cartItemId: number) => Promise<void>;
  refreshWishlist: () => Promise<void>;
  toggleWishlist: (productId: number) => Promise<boolean>;
  loginWithToken: (newToken: string, loggedInUser: User) => Promise<void>;
  logout: () => Promise<void>;
}

const AppContext = createContext<AppContextValue | undefined>(undefined);

export function AppProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [token, setToken] = useState<string | null>(null);
  const [isLoadingAuth, setIsLoadingAuth] = useState<boolean>(true);
  const [cart, setCart] = useState<CartResponse>(EMPTY_CART);
  const [isCartLoading, setIsCartLoading] = useState<boolean>(false);
  const [wishlistIds, setWishlistIds] = useState<number[]>([]);
  const [isCartOpen, setIsCartOpen] = useState<boolean>(false);
  const [isSearchOpen, setIsSearchOpen] = useState<boolean>(false);

  const refreshCart = useCallback(async () => {
    setIsCartLoading(true);
    try {
      getOrCreateSessionId();
      const data = await apiFetch<CartResponse>("/cart");
      setCart(data ?? EMPTY_CART);
    } catch {
      // Keep existing cart state if backend is temporarily unreachable
    } finally {
      setIsCartLoading(false);
    }
  }, []);

  const refreshWishlist = useCallback(async () => {
    const activeToken = getStoredToken();
    if (!activeToken) {
      setWishlistIds([]);
      return;
    }
    try {
      const items = await apiFetch<WishlistItem[]>("/wishlist");
      setWishlistIds((items ?? []).map((item) => item.id));
    } catch {
      setWishlistIds([]);
    }
  }, []);

  useEffect(() => {
    let active = true;

    async function bootstrap() {
      getOrCreateSessionId();
      const existingToken = getStoredToken();

      if (existingToken) {
        try {
          const me = await apiFetch<User>("/auth/me");
          if (active) {
            setUser(me);
            setToken(existingToken);
          }
          await refreshWishlist();
        } catch {
          clearStoredToken();
          if (active) {
            setUser(null);
            setToken(null);
            setWishlistIds([]);
          }
        }
      }

      if (active) {
        setIsLoadingAuth(false);
      }
      await refreshCart();
    }

    void bootstrap();

    return () => {
      active = false;
    };
  }, [refreshCart, refreshWishlist]);

  const addToCart = useCallback(
    async (productVariantId: number, quantity = 1) => {
      try {
        const updatedCart = await apiFetch<CartResponse>("/cart/items", {
          method: "POST",
          body: JSON.stringify({
            product_variant_id: productVariantId,
            quantity,
          }),
        });
        setCart(updatedCart ?? EMPTY_CART);
        setIsCartOpen(true);
        toast.success("Added to bag");
      } catch (err) {
        const message =
          err instanceof ApiError ? err.message : "Failed to add item to bag";
        toast.error(message);
        throw err;
      }
    },
    []
  );

  const updateCartItem = useCallback(
    async (cartItemId: number, quantity: number) => {
      try {
        const updatedCart = await apiFetch<CartResponse>(
          `/cart/items/${cartItemId}`,
          {
            method: "PATCH",
            body: JSON.stringify({ quantity }),
          }
        );
        setCart(updatedCart ?? EMPTY_CART);
      } catch (err) {
        const message =
          err instanceof ApiError ? err.message : "Failed to update quantity";
        toast.error(message);
      }
    },
    []
  );

  const removeCartItem = useCallback(async (cartItemId: number) => {
    try {
      const updatedCart = await apiFetch<CartResponse>(
        `/cart/items/${cartItemId}`,
        {
          method: "DELETE",
        }
      );
      setCart(updatedCart ?? EMPTY_CART);
      toast.success("Removed from bag");
    } catch (err) {
      const message =
        err instanceof ApiError ? err.message : "Failed to remove item";
      toast.error(message);
    }
  }, []);

  const toggleWishlist = useCallback(
    async (productId: number): Promise<boolean> => {
      const activeToken = getStoredToken();
      if (!activeToken) {
        toast.error("Please sign in to save items to your wishlist");
        return false;
      }

      try {
        const result = await apiFetch<{
          product_id: number;
          wishlisted: boolean;
        }>("/wishlist/toggle", {
          method: "POST",
          body: JSON.stringify({ product_id: productId }),
        });

        setWishlistIds((prev) =>
          result.wishlisted
            ? Array.from(new Set([...prev, productId]))
            : prev.filter((id) => id !== productId)
        );
        toast.success(
          result.wishlisted ? "Saved to wishlist" : "Removed from wishlist"
        );
        return result.wishlisted;
      } catch (err) {
        const message =
          err instanceof ApiError ? err.message : "Failed to update wishlist";
        toast.error(message);
        return false;
      }
    },
    []
  );

  const loginWithToken = useCallback(
    async (newToken: string, loggedInUser: User) => {
      setStoredToken(newToken);
      setToken(newToken);
      setUser(loggedInUser);

      try {
        const mergedCart = await apiFetch<CartResponse>("/cart/merge", {
          method: "POST",
        });
        setCart(mergedCart ?? EMPTY_CART);
      } catch {
        await refreshCart();
      }

      await refreshWishlist();
    },
    [refreshCart, refreshWishlist]
  );

  const logout = useCallback(async () => {
    clearStoredToken();
    setToken(null);
    setUser(null);
    setWishlistIds([]);
    await refreshCart();
    toast.success("Signed out");
  }, [refreshCart]);

  const value = useMemo<AppContextValue>(
    () => ({
      user,
      token,
      isLoadingAuth,
      cart,
      isCartLoading,
      wishlistIds,
      isCartOpen,
      setIsCartOpen,
      isSearchOpen,
      setIsSearchOpen,
      refreshCart,
      addToCart,
      updateCartItem,
      removeCartItem,
      refreshWishlist,
      toggleWishlist,
      loginWithToken,
      logout,
    }),
    [
      user,
      token,
      isLoadingAuth,
      cart,
      isCartLoading,
      wishlistIds,
      isCartOpen,
      isSearchOpen,
      refreshCart,
      addToCart,
      updateCartItem,
      removeCartItem,
      refreshWishlist,
      toggleWishlist,
      loginWithToken,
      logout,
    ]
  );

  return <AppContext.Provider value={value}>{children}</AppContext.Provider>;
}

export function useApp(): AppContextValue {
  const ctx = useContext(AppContext);
  if (!ctx) {
    throw new Error("useApp must be used within an AppProvider");
  }
  return ctx;
}
