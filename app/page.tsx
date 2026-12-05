'use client';

import { useState, type FormEvent } from 'react';
import { useStore, type Product } from '@/lib/useStore';

const ICONS: Record<string, string> = {
  'Canned Goods': '🥫',
  Groceries: '🛒',
  Treats: '🍪',
  Drinks: '🥤',
  Household: '🧼',
};
const CATEGORIES = ['All', ...Object.keys(ICONS)];
const peso = (n: number | string) =>
  new Intl.NumberFormat('en-PH', { style: 'currency', currency: 'PHP' }).format(Number(n || 0));
const slug = (name: string) => name.toLowerCase().replace(/[^a-z0-9]/g, '');

function Picture({ product }: { product: Product }) {
  const [failed, setFailed] = useState(false);
  if (failed) return <span>{ICONS[product.category] || '🛍️'}</span>;
  return (
    <img
      src={`/images/${slug(product.product_name)}.jpg`}
      alt={product.product_name}
      onError={() => setFailed(true)}
    />
  );
}

export default function Storefront() {
  const { products, orders, lines, total, online, pending, add, placeOrder } = useStore();
  const [category, setCategory] = useState('All');
  const [search, setSearch] = useState('');
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [message, setMessage] = useState('');

  const shown = products.filter(
    (p) =>
      (category === 'All' || p.category === category) &&
      p.product_name.toLowerCase().includes(search.trim().toLowerCase())
  );

  const submit = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!lines.length) {
      setMessage('Your cart is empty.');
      return;
    }
    placeOrder(name.trim(), phone.trim());
    setMessage(
      online
        ? 'Order placed. Pick it up at the store.'
        : 'Order saved on this device. It will upload when you are back online.'
    );
    setName('');
    setPhone('');
  };

  return (
    <div className="shell">
      <header className="header">
        <div className="brand">
          <span className="badge-s">S</span>
          <div>
            <strong>Sari-Smart</strong>
            <small>Neighborhood groceries</small>
          </div>
        </div>
        <span className={`pill ${online ? '' : 'off'}`}>
          {online
            ? pending
              ? `Online · ${pending} to sync`
              : 'Online · Synced'
            : `Offline · ${pending} waiting`}
        </span>
      </header>

      <main className="main">
        <section className="banner">
          <h1>What do you need today?</h1>
          <p>
            Order from your phone or at the counter. Orders save even without internet and upload
            when you reconnect. Pick up at the store.
          </p>
        </section>

        <div className="toolbar">
          <nav className="chips">
            {CATEGORIES.map((c) => (
              <button
                key={c}
                className={`chip ${c === category ? 'active' : ''}`}
                onClick={() => setCategory(c)}
              >
                {c === 'All' ? 'All items' : c}
              </button>
            ))}
          </nav>
          <input
            className="search"
            placeholder="Search groceries"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>

        <div className="layout">
          <section className="grid">
            {!products.length && (
              <p className="empty">
                Loading products. Connect to the internet once so the catalog can be saved on this
                device.
              </p>
            )}
            {shown.map((p) => (
              <article key={p.product_id} className="card">
                <div className="art">
                  <Picture product={p} />
                </div>
                <div className="info">
                  <small>{p.category}</small>
                  <h3>{p.product_name}</h3>
                  <div className="row">
                    <strong>{peso(p.unit_price)}</strong>
                    <span>{p.available > 0 ? 'Available' : 'Sold out'}</span>
                  </div>
                </div>
                <button
                  className="add"
                  disabled={p.available <= 0}
                  onClick={() => add(p.product_id)}
                  aria-label={`Add ${p.product_name}`}
                >
                  +
                </button>
              </article>
            ))}
          </section>

          <aside className="cart">
            <h2>
              Your cart <span className="count">{lines.reduce((s, l) => s + l.qty, 0)}</span>
            </h2>
            {!lines.length && <p className="empty">Your cart is ready for groceries.</p>}
            {lines.map((l) => (
              <div key={l.productId} className="line">
                <div>
                  <strong>{l.name}</strong>
                  <small>{peso(l.price)} each</small>
                </div>
                <div className="qty">
                  <button type="button" onClick={() => add(l.productId, -1)}>
                    −
                  </button>
                  <span>{l.qty}</span>
                  <button type="button" onClick={() => add(l.productId, 1)}>
                    +
                  </button>
                </div>
                <strong>{peso(l.price * l.qty)}</strong>
              </div>
            ))}
            <div className="total">
              <span>Order total</span>
              <strong>{peso(total)}</strong>
            </div>
            <form onSubmit={submit} className="form">
              <label>
                Name
                <input
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  autoComplete="name"
                />
              </label>
              <label>
                Contact number
                <input
                  required
                  type="tel"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  autoComplete="tel"
                />
              </label>
              <small>Payment: cash when you pick up.</small>
              <button className="primary" type="submit">
                Place order
              </button>
              {message && (
                <p className="note" role="status">
                  {message}
                </p>
              )}
            </form>
          </aside>
        </div>

        <section className="orders">
          <h2>Your orders and receipts</h2>
          {!orders.length && <p className="empty">Orders will appear here after checkout.</p>}
          <div className="order-grid">
            {orders.map((o) => (
              <article key={o.id} className="order">
                <header>
                  <strong>{o.no}</strong>
                  <span className={`pill ${o.synced ? '' : 'off'}`}>
                    {o.synced ? 'Sent to store' : 'Waiting to sync'}
                  </span>
                </header>
                <small>{new Date(o.date).toLocaleString('en-PH')}</small>
                {o.items.map((i) => (
                  <div key={i.id} className="r">
                    <span>
                      {i.name} × {i.qty}
                    </span>
                    <span>{peso(i.price * i.qty)}</span>
                  </div>
                ))}
                <div className="r tot">
                  <span>Total</span>
                  <span>{peso(o.total)}</span>
                </div>
              </article>
            ))}
          </div>
        </section>
      </main>
    </div>
  );
}
