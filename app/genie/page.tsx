"use client";
import { useChat } from "@ai-sdk/react";
import { FormEvent, useCallback, useEffect, useState } from "react";

type Cart = { items: { dishId: string; qty: number; name: string; amount: number }[]; total: number; eta_minutes: number };

const TRACE: Record<string, string> = {
  search_restaurants: "Searching restaurants", get_menu: "Reading the menu", add_to_cart: "Updating your cart",
  view_cart: "Checking your cart", preview_order: "Preparing your preview", place_order: "Placing your order",
  track_order: "Tracking your order", cancel_order: "Cancelling your order",
};

export default function Genie() {
  const { messages, sendMessage, status, error } = useChat(); // posts to /api/chat
  const [text, setText] = useState("");
  const [cart, setCart] = useState<Cart | null>(null);
  const busy = status === "submitted" || status === "streaming";

  const loadCart = useCallback(async () => {
    const res = await fetch("/api/cart");
    if (res.status === 401) location.href = "/";
    if (res.ok) setCart(await res.json());
  }, []);
  // Reload the cart whenever the conversation changes.
  useEffect(() => { loadCart(); }, [loadCart, messages, status]);

  function send(e: FormEvent) {
    e.preventDefault();
    if (!text.trim() || busy) return;
    sendMessage({ text });
    setText("");
  }

  return (
    <main className="genie">
      <section>
        <h1>Genie</h1>
        <p><a href="/">Your profile</a></p>
        {!messages.length && <p>Try: order something spicy under ₹300 that arrives in 30 minutes.</p>}
        {messages.map((m) => (
          <div key={m.id} className={m.role}>
            {m.parts.map((part, i) => {
              if (part.type === "text") return <p key={i}>{part.text}</p>;
              if (!part.type.startsWith("tool-")) return null;
              const output = "output" in part ? (part.output as { error?: string } | undefined) : undefined;
              return (
                <small key={i}>
                  {TRACE[part.type.slice(5)] ?? "Working"}
                  {output ? (output.error ? `: ${output.error}` : " ✓") : "…"}
                </small>
              );
            })}
          </div>
        ))}
        {status === "submitted" && <p>Thinking…</p>}
        {error && <p role="alert">Genie could not answer. Try again in a minute.</p>}
        <form onSubmit={send} className="composer">
          <input value={text} onChange={(e) => setText(e.target.value)} aria-label="Message" placeholder="What would you like?" />
          <button disabled={busy}>Send</button>
        </form>
      </section>
      <aside>
        <h2>Cart</h2>
        {!cart?.items.length ? <p>Empty</p> : (
          <>
            {cart.items.map((i) => <p key={i.dishId} className="line"><span>{i.qty} × {i.name}</span><span>₹{i.amount}</span></p>)}
            <p className="line total"><span>Total</span><span>₹{cart.total}</span></p>
            <p>Arrives in about {cart.eta_minutes} minutes</p>
          </>
        )}
      </aside>
    </main>
  );
}
