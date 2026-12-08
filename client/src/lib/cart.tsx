import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import type { MenuItem } from './types';

export interface CartLine {
  item: MenuItem;
  qty: number;
}

export type OrderType = 'dine' | 'delivery';

interface CartState {
  lines: CartLine[];
  count: number;
  total: number;
  /** Lines grouped by cafe, in the order they were first added (one checkout per cafe, like v1). */
  groups: { cafeName: string; lines: CartLine[]; total: number }[];
  orderType: OrderType;
  setOrderType: (t: OrderType) => void;
  deliveryLocation: string;
  setDeliveryLocation: (loc: string) => void;
  add: (item: MenuItem) => void;
  setQty: (itemId: string, qty: number) => void;
  clearCafe: (cafeName: string) => void;
}

const CartContext = createContext<CartState | null>(null);

function stored<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
}

/** Multi-cafe cart, persisted in localStorage like the original cafe_cart. */
export function CartProvider({ children }: { children: ReactNode }) {
  const [lines, setLines] = useState<CartLine[]>(() => stored('oc-cart-v2', []));
  const [orderType, setOrderType] = useState<OrderType>(() => stored('oc-order-type', 'dine'));
  const [deliveryLocation, setDeliveryLocation] = useState<string>(() => stored('oc-delivery-location', ''));
  useEffect(() => localStorage.setItem('oc-cart-v2', JSON.stringify(lines)), [lines]);
  useEffect(() => localStorage.setItem('oc-order-type', JSON.stringify(orderType)), [orderType]);
  useEffect(() => localStorage.setItem('oc-delivery-location', JSON.stringify(deliveryLocation)), [deliveryLocation]);

  const value = useMemo<CartState>(() => {
    const groups: CartState['groups'] = [];
    for (const line of lines) {
      let g = groups.find((x) => x.cafeName === line.item.cafeName);
      if (!g) groups.push((g = { cafeName: line.item.cafeName, lines: [], total: 0 }));
      g.lines.push(line);
      g.total += line.qty * line.item.price;
    }
    return {
      lines,
      groups,
      count: lines.reduce((s, l) => s + l.qty, 0),
      total: lines.reduce((s, l) => s + l.qty * l.item.price, 0),
      orderType,
      setOrderType,
      deliveryLocation,
      setDeliveryLocation,
      add: (item) =>
        setLines((prev) => {
          const existing = prev.find((l) => l.item._id === item._id);
          return existing ? prev.map((l) => (l.item._id === item._id ? { ...l, qty: Math.min(20, l.qty + 1) } : l)) : [...prev, { item, qty: 1 }];
        }),
      setQty: (itemId, qty) =>
        setLines((prev) => (qty <= 0 ? prev.filter((l) => l.item._id !== itemId) : prev.map((l) => (l.item._id === itemId ? { ...l, qty: Math.min(20, qty) } : l)))),
      clearCafe: (cafeName) => setLines((prev) => prev.filter((l) => l.item.cafeName !== cafeName)),
    };
  }, [lines, orderType, deliveryLocation]);

  return <CartContext.Provider value={value}>{children}</CartContext.Provider>;
}

// eslint-disable-next-line react-refresh/only-export-components
export function useCart() {
  const ctx = useContext(CartContext);
  if (!ctx) throw new Error('useCart must be used inside CartProvider');
  return ctx;
}
