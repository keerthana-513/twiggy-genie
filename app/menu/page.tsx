"use client";
import { useEffect, useState } from "react";
import { api, Pic } from "../ui";

type Place = { id: string; name: string; cuisine: string; rating: number; open: boolean };
type Dish = { id: string; name: string; veg_type: string; price: number; rating: number; eta_minutes: number };
type Cart = { items: { dishId: string; qty: number; name: string; amount: number }[]; total: number; eta_minutes: number; large_order: boolean };

export default function Menu() {
  const [places, setPlaces] = useState<Place[] | null>(null);
  const [menu, setMenu] = useState<(Place & { dishes: Dish[] }) | null>(null);
  const [cart, setCart] = useState<Cart | null>(null);
  const [confirmation, setConfirmation] = useState("");
  const [message, setMessage] = useState("");
  const [cuisine, setCuisine] = useState("All");
  const cuisines = ["All", ...new Set(places?.map((r) => r.cuisine))];

  async function run(task: () => Promise<unknown>) {
    setMessage("");
    try { await task(); } catch (e) { setMessage((e as Error).message); }
  }
  useEffect(() => {
    run(async () => setCart(await api("/api/cart")));
    api("/api/restaurants").then((d) => setPlaces(d.restaurants)).catch((e) => { setPlaces([]); setMessage(e.message); });
  }, []);

  const setQty = (dishId: string, qty: number) => run(async () => {
    setCart(await api("/api/cart", "POST", { dishId, qty }));
    setConfirmation("");
  });
  const preview = () => run(async () => {
    const p = await api("/api/orders/preview", "POST");
    setCart(p);
    setConfirmation(p.confirmation_id);
  });
  const place = () => run(async () => {
    await api("/api/orders", "POST", { confirmationId: confirmation, confirmLarge: cart!.large_order });
    location.href = "/orders";
  });

  return (
    <main className="app shop">
      <section>
        <p role="status" className="note">{message}</p>
        {menu ? (
          <>
            <button className="plain" onClick={() => setMenu(null)}>Back to restaurants</button>
            <h1>{menu.name}</h1>
            <div className="grid">
              {menu.dishes.map((d) => (
                <article key={d.id}>
                  <Pic name={d.name} />
                  <h3><i className={d.veg_type} title={d.veg_type} />{d.name}</h3>
                  <p>★ {d.rating}, {d.eta_minutes} min</p>
                  <p className="line"><b>₹{d.price}</b>
                    <button disabled={!menu.open} onClick={() => setQty(d.id, (cart?.items.find((i) => i.dishId === d.id)?.qty ?? 0) + 1)}>Add</button></p>
                </article>
              ))}
            </div>
          </>
        ) : (
          <>
            <div className="hero">
              <div>
                <h1>Hungry? Just tell Genie.</h1>
                <p>Safe for your diet and allergies.</p>
                <a href="/genie">Ask Genie</a>
              </div>
              <Pic name="biryani" />
            </div>
            <div className="chips">
              {cuisines.map((c) => <button key={c} className={c === cuisine ? "" : "plain"} aria-pressed={c === cuisine} onClick={() => setCuisine(c)}>{c}</button>)}
            </div>
            {!places ? <p>Loading…</p> : !places.length && <p>No open restaurants match your profile right now. Check your city or try later.</p>}
            <div className="grid">
              {places?.filter((r) => cuisine === "All" || r.cuisine === cuisine).map((r) => (
                <button key={r.id} className="card" onClick={() => run(async () => setMenu(await api(`/api/restaurants/${r.id}/menu`)))}>
                  <Pic name={r.cuisine} />
                  <h3>{r.name}</h3>
                  <p>{r.cuisine}, ★ {r.rating}</p>
                </button>
              ))}
            </div>
          </>
        )}
      </section>
      <aside>
        <h2>Cart</h2>
        {!cart?.items.length ? <p>Add a dish to start your order.</p> : (
          <>
            {cart.items.map((i) => (
              <p key={i.dishId} className="line"><span>{i.name}</span>
                <span className="qty">
                  <button onClick={() => setQty(i.dishId, i.qty - 1)} aria-label={`Remove one ${i.name}`}>−</button>
                  {i.qty}
                  <button onClick={() => setQty(i.dishId, i.qty + 1)} aria-label={`Add one ${i.name}`}>+</button>
                </span></p>
            ))}
            <p className="line total"><span>Total</span><span>₹{cart.total}</span></p>
            <p>Arrives in about {cart.eta_minutes} minutes</p>
            {!confirmation ? <button onClick={preview}>Review order</button>
              : <button onClick={place}>{cart.large_order ? "Yes, place this large order" : "Place order"}</button>}
          </>
        )}
      </aside>
    </main>
  );
}
