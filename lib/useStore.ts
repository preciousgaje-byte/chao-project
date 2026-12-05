'use client';

import { useCallback, useEffect, useState } from 'react';
import { supabase } from './supabase';

export interface Product {
  product_id: string;
  product_name: string;
  category: string;
  unit_price: number | string;
  stock_quantity: number;
  is_deleted?: boolean;
  available: number;
}

export interface OrderItem {
  id: string;
  productId: string;
  name: string;
  price: number;
  qty: number;
}

export interface Order {
  id: string;
  no: string;
  date: string;
  name: string;
  phone: string;
  total: number;
  synced: boolean;
  items: OrderItem[];
}

export interface CartLine {
  productId: string;
  name: string;
  price: number;
  qty: number;
}

const KEYS = { products: 'ss_products', orders: 'ss_orders' } as const;

const read = <T,>(key: string, fallback: T): T => {
  try {
    const raw = localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
};

const write = <T,>(key: string, value: T): void => {
  localStorage.setItem(key, JSON.stringify(value));
};

// Orders waiting to upload also reduce the stock shown to customers
const withPending = (list: Omit<Product, 'available'>[]): Product[] => {
  const used: Record<string, number> = {};
  read<Order[]>(KEYS.orders, [])
    .filter((o) => !o.synced)
    .forEach((o) =>
      o.items.forEach((i) => {
        used[i.productId] = (used[i.productId] || 0) + i.qty;
      })
    );
  return list.map((p) => ({
    ...p,
    available: Math.max(0, p.stock_quantity - (used[p.product_id] || 0)),
  }));
};

export function useStore() {
  const [products, setProducts] = useState<Product[]>([]);
  const [orders, setOrders] = useState<Order[]>([]);
  const [cart, setCart] = useState<Record<string, number>>({});
  const [online, setOnline] = useState<boolean>(true);

  const sync = useCallback(async () => {
    if (!navigator.onLine || !supabase) return;
    try {
      const list = read<Order[]>(KEYS.orders, []);
      const pendingOrders = list.filter((o) => !o.synced);
      if (pendingOrders.length) {
        let {
          data: { session },
        } = await supabase.auth.getSession();
        if (!session) {
          ({
            data: { session },
          } = await supabase.auth.signInAnonymously());
        }
        if (!session) return;

        for (const o of pendingOrders) {
          const { error: e1 } = await supabase.from('orders').upsert(
            {
              order_id: o.id,
              order_no: o.no,
              user_id: session.user.id,
              customer_name: o.name,
              contact_number: o.phone,
              source: 'ONLINE',
              payment_method: 'Cash on Pickup',
              fulfillment_status: 'Preparing',
              status: 'Pending Payment',
              total: o.total,
              created_at: o.date,
            },
            { onConflict: 'order_id', ignoreDuplicates: true }
          );
          if (e1) break;

          const { error: e2 } = await supabase.from('order_items').upsert(
            o.items.map((i) => ({
              id: i.id,
              order_id: o.id,
              product_id: i.productId,
              product_name: i.name,
              quantity: i.qty,
              unit_price: i.price,
              subtotal: i.price * i.qty,
            })),
            { onConflict: 'id', ignoreDuplicates: true }
          );
          if (e2) break;

          o.synced = true;
          write(KEYS.orders, list);
        }
        setOrders(read<Order[]>(KEYS.orders, []));
      }

      const { data } = await supabase
        .from('products')
        .select('*')
        .eq('is_deleted', false)
        .order('product_id');

      if (data?.length) {
        write(KEYS.products, data);
        setProducts(withPending(data as Omit<Product, 'available'>[]));
      }
    } catch (err) {
      console.error('sync failed', err);
    }
  }, []);

  useEffect(() => {
    const hydrate = () => {
      setOrders(read<Order[]>(KEYS.orders, []));
      setProducts(withPending(read<Omit<Product, 'available'>[]>(KEYS.products, [])));
      setOnline(navigator.onLine);
      void sync();
    };
    queueMicrotask(hydrate);

    const up = () => {
      setOnline(true);
      void sync();
    };
    const down = () => setOnline(false);

    window.addEventListener('online', up);
    window.addEventListener('offline', down);
    if ('serviceWorker' in navigator) {
      void navigator.serviceWorker.register('/sw.js');
    }
    const timer = setInterval(() => {
      void sync();
    }, 20000);

    return () => {
      window.removeEventListener('online', up);
      window.removeEventListener('offline', down);
      clearInterval(timer);
    };
  }, [sync]);

  const add = (id: string, delta = 1) =>
    setCart((c) => {
      const p = products.find((x) => x.product_id === id);
      const qty = Math.min((c[id] || 0) + delta, p?.available ?? 0);
      const next = { ...c };
      if (qty <= 0) delete next[id];
      else next[id] = qty;
      return next;
    });

  const lines: CartLine[] = Object.entries(cart).flatMap(([id, qty]) => {
    const p = products.find((x) => x.product_id === id);
    if (!p) return [];
    return [{ productId: id, name: p.product_name, price: Number(p.unit_price), qty }];
  });

  const total = lines.reduce((s, l) => s + l.price * l.qty, 0);

  const placeOrder = (name: string, phone: string) => {
    const order: Order = {
      id: crypto.randomUUID(),
      no: `ORD-${Date.now().toString().slice(-6)}`,
      date: new Date().toISOString(),
      name,
      phone,
      total,
      synced: false,
      items: lines.map((l) => ({ ...l, id: crypto.randomUUID() })),
    };
    const list = [order, ...read<Order[]>(KEYS.orders, [])];
    write(KEYS.orders, list);
    setOrders(list);
    setCart({});
    setProducts((ps) => withPending(ps));
    void sync();
  };

  return {
    products,
    orders,
    cart,
    lines,
    total,
    online,
    pending: orders.filter((o) => !o.synced).length,
    add,
    placeOrder,
  };
}
