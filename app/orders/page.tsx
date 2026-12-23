"use client";
import { useEffect, useState } from "react";
import { api, Pic } from "../ui";

type Order = { id: number; total: number; created_at: string; status: string; items: { dishId: string; qty: number; name: string }[] };

export default function Orders() {
  const [orders, setOrders] = useState<Order[] | null>(null);
  const [message, setMessage] = useState("");

  async function load() {
    try {
      const { orders } = await api("/api/orders");
      setOrders(await Promise.all(orders.map(async (o: Order) => ({ ...o, status: (await api(`/api/orders/${o.id}`)).status }))));
    } catch (e) { setOrders([]); setMessage((e as Error).message); }
  }
  useEffect(() => { load(); }, []);

  async function cancel(id: number) {
    setMessage("");
    try { await api(`/api/orders/${id}`, "DELETE"); } catch (e) { setMessage((e as Error).message); }
    load();
  }

  return (
    <main className="app">
      <h1>My orders</h1>
      <p role="status" className="note">{message}</p>
      {!orders ? <p>Loading…</p> : !orders.length && <p>No orders yet. <a href="/menu">Order food</a></p>}
      {orders?.map((o) => (
        <article key={o.id} className="order">
          <Pic name={o.items[0].name} />
          <div>
            <h3>Order #{o.id}</h3>
            <p>{o.items.map((i) => `${i.qty} × ${i.name}`).join(", ")}</p>
            <p>{new Date(o.created_at).toLocaleString("en-IN")}</p>
          </div>
          <div>
            <b>₹{o.total}</b>
            <p className="status">{o.status.replaceAll("_", " ").toLowerCase()}</p>
            {o.status !== "CANCELLED" && Date.now() - Date.parse(o.created_at) < 180000 &&
              <button className="plain" onClick={() => cancel(o.id)}>Cancel order</button>}
          </div>
        </article>
      ))}
    </main>
  );
}
