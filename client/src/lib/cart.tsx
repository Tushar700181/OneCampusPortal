import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import type { MenuItem } from './types';

export interface CartLine {
  item: MenuItem;
  qty: number;
}

interface CartState {
  cafeName: string | null;
  lines: CartLine[];
  count: number;
  total: number;
  add: (item: MenuItem) => void;
  setQty: (itemId: string, qty: number) => void;
  clear: () => void;
}

const CartContext = createContext<CartState | null>(null);

/** One cart at a time, for one cafe. Persisted so a refresh doesn't lose it. */
export function CartProvider({ children }: { children: ReactNode }) {
  const [lines, setLines] = useState<CartLine[]>(() => {
    try {
      return JSON.parse(localStorage.getItem('oc-cart') ?? '[]');
    } catch {
      return [];
    }
  });
  useEffect(() => localStorage.setItem('oc-cart', JSON.stringify(lines)), [lines]);

  const value = useMemo<CartState>(() => {
    const cafeName = lines[0]?.item.cafeName ?? null;
    return {
      cafeName,
      lines,
      count: lines.reduce((s, l) => s + l.qty, 0),
      total: lines.reduce((s, l) => s + l.qty * l.item.price, 0),
      add: (item) =>
        setLines((prev) => {
          const base = prev.length && prev[0].item.cafeName !== item.cafeName ? [] : prev;
          const existing = base.find((l) => l.item._id === item._id);
          return existing ? base.map((l) => (l.item._id === item._id ? { ...l, qty: Math.min(20, l.qty + 1) } : l)) : [...base, { item, qty: 1 }];
        }),
      setQty: (itemId, qty) => setLines((prev) => (qty <= 0 ? prev.filter((l) => l.item._id !== itemId) : prev.map((l) => (l.item._id === itemId ? { ...l, qty: Math.min(20, qty) } : l)))),
      clear: () => setLines([]),
    };
  }, [lines]);

  return <CartContext.Provider value={value}>{children}</CartContext.Provider>;
}

// eslint-disable-next-line react-refresh/only-export-components
export function useCart() {
  const ctx = useContext(CartContext);
  if (!ctx) throw new Error('useCart must be used inside CartProvider');
  return ctx;
}
