"use client";

import { createContext, useContext, useState, useEffect, ReactNode } from "react";
import { Product } from "@/data/products";
import { useToast } from "./ToastContext";

export interface CartItem {
  product: Product;
  quantity: number;
  variantId?: string;
  variantName?: string;
}

interface CartContextType {
  items: CartItem[];
  /** openDrawer: show the cart drawer after adding (default). Pass false where the page already shows the bag, e.g. checkout. */
  addToCart: (product: Product, quantity?: number, variantId?: string, variantName?: string, openDrawer?: boolean) => void;
  removeFromCart: (productId: string, variantId?: string) => void;
  updateQuantity: (productId: string, quantity: number, variantId?: string) => void;
  clearCart: () => void;
  cartCount: number;
  subtotal: number;
  isDrawerOpen: boolean;
  setIsDrawerOpen: (isOpen: boolean) => void;
}

const CartContext = createContext<CartContextType | undefined>(undefined);

// Unique key for a cart item: productId + variantId
const cartItemKey = (productId: string, variantId?: string) =>
  variantId ? `${productId}__${variantId}` : productId;

export function CartProvider({ children }: { children: ReactNode }) {
  const [items, setItems] = useState<CartItem[]>([]);
  const [isDrawerOpen, setIsDrawerOpen] = useState(false);
  const [isMounted, setIsMounted] = useState(false);
  const { showToast } = useToast();

  useEffect(() => {
    setIsMounted(true);
    const savedCart = localStorage.getItem("treasuretrove_cart");
    if (savedCart) {
      try {
        setItems(JSON.parse(savedCart));
      } catch (e) {
        console.error("Failed to parse cart", e);
      }
    }
  }, []);

  useEffect(() => {
    if (isMounted) {
      localStorage.setItem("treasuretrove_cart", JSON.stringify(items));
    }
  }, [items, isMounted]);

  // The cart is saved in the browser, so its prices and MRPs can be out of date (a price or MRP changed
  // after the item was added). Once per visit, refresh them from the store so what is shown is what is charged.
  const [pricesRefreshed, setPricesRefreshed] = useState(false);
  useEffect(() => {
    if (!isMounted || pricesRefreshed || items.length === 0) return;
    setPricesRefreshed(true);
    fetch("/api/cart/prices", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ ids: Array.from(new Set(items.map((i) => i.product.id))) }),
    })
      .then((r) => r.json())
      .then((data: { products?: { id: string; price: number; originalPrice: number | null }[] }) => {
        const fresh = new Map((data.products || []).map((p) => [p.id, p]));
        if (fresh.size === 0) return;
        setItems((prev) =>
          prev.map((item) => {
            const f = fresh.get(item.product.id);
            if (!f || (f.price === item.product.price && (f.originalPrice ?? undefined) === item.product.originalPrice)) return item;
            return { ...item, product: { ...item.product, price: f.price, originalPrice: f.originalPrice ?? undefined } };
          })
        );
      })
      .catch(() => {});
  }, [isMounted, pricesRefreshed, items]);

  const addToCart = (product: Product, quantity = 1, variantId?: string, variantName?: string, openDrawer = true) => {
    setItems((prev) => {
      const key = cartItemKey(product.id, variantId);
      const existing = prev.find(
        (item) => cartItemKey(item.product.id, item.variantId) === key
      );
      if (existing) {
        return prev.map((item) =>
          cartItemKey(item.product.id, item.variantId) === key
            ? { ...item, quantity: item.quantity + quantity }
            : item
        );
      }
      return [...prev, { product, quantity, variantId, variantName }];
    });
    if (openDrawer) setIsDrawerOpen(true);
  };

  const removeFromCart = (productId: string, variantId?: string) => {
    const key = cartItemKey(productId, variantId);
    setItems((prev) =>
      prev.filter((item) => cartItemKey(item.product.id, item.variantId) !== key)
    );
    showToast("Item removed from cart");
  };

  const updateQuantity = (productId: string, quantity: number, variantId?: string) => {
    if (quantity < 1) {
      removeFromCart(productId, variantId);
      return;
    }
    const key = cartItemKey(productId, variantId);
    setItems((prev) =>
      prev.map((item) =>
        cartItemKey(item.product.id, item.variantId) === key
          ? { ...item, quantity }
          : item
      )
    );
  };

  const clearCart = () => {
    setItems([]);
  };

  const cartCount = items.reduce((total, item) => total + item.quantity, 0);
  const subtotal = items.reduce(
    (total, item) => total + item.product.price * item.quantity,
    0
  );

  return (
    <CartContext.Provider
      value={{
        items,
        addToCart,
        removeFromCart,
        updateQuantity,
        clearCart,
        cartCount,
        subtotal,
        isDrawerOpen,
        setIsDrawerOpen,
      }}
    >
      {children}
    </CartContext.Provider>
  );
}

export function useCart() {
  const context = useContext(CartContext);
  if (context === undefined) {
    throw new Error("useCart must be used within a CartProvider");
  }
  return context;
}
