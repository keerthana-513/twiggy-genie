// Uses the official MCP client, the same way Claude or Cursor would.
import { test } from "node:test";
import assert from "node:assert/strict";
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { StreamableHTTPClientTransport } from "@modelcontextprotocol/sdk/client/streamableHttp.js";
import { orderStatus } from "../lib/time.ts";

const BASE = process.env.BASE_URL ?? "http://localhost:3000";

async function connect(extra = {}) {
  const res = await fetch(`${BASE}/api/eval/token`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ diet: "veg", allergens: ["peanut"], city: "Bengaluru", budget: 5000, ...extra }),
  });
  const { token } = await res.json();
  const client = new Client({ name: "test", version: "1.0.0" });
  await client.connect(new StreamableHTTPClientTransport(new URL(`${BASE}/mcp`), {
    requestInit: { headers: { Authorization: `Bearer ${token}` } },
  }));
  await client.listTools(); // lets the client check every result against the output schema
  const call = async (name, args = {}) => {
    const r = await client.callTool({ name, arguments: args });
    return { error: r.isError ? r.content[0].text : null, data: r.structuredContent };
  };
  return { client, call };
}

test("order status follows the time passed", () => {
  const start = new Date("2026-12-23T12:00:00Z");
  const at = (min) => orderStatus(start, 30, new Date(start.getTime() + min * 60000));
  assert.deepEqual([0, 1, 3, 18, 30].map(at),
    ["PLACED", "ACCEPTED", "PREPARING", "OUT_FOR_DELIVERY", "DELIVERED"]);
});

test("eight tools, and no access without a token", async () => {
  const { client } = await connect();
  const { tools } = await client.listTools();
  assert.equal(tools.length, 8);
  assert.ok(tools.every((t) => t.outputSchema));
  assert.equal((await fetch(`${BASE}/mcp`, { method: "POST" })).status, 401);
});

test("search, menu, cart, preview, place, track, cancel (needs open restaurants)", async () => {
  const { call } = await connect();
  const other = await connect();
  const found = (await call("search_restaurants", { max_price: 300 })).data.restaurants[0];
  assert.ok((await call("get_menu", { restaurant_id: found.id })).data.dishes.length);
  const dish_id = found.top_dishes[0].id;
  assert.equal((await call("add_to_cart", { dish_id, qty: 2 })).data.items[0].qty, 2);
  assert.equal((await call("view_cart")).data.items.length, 1);

  const { confirmation_id } = (await call("preview_order")).data;
  assert.ok((await other.call("place_order", { confirmation_id })).error, "another user must fail");
  const placed = await call("place_order", { confirmation_id });
  assert.equal(placed.error, null);
  assert.ok((await call("place_order", { confirmation_id })).error, "second use must fail");

  const { order_id } = placed.data;
  assert.equal((await call("track_order", { order_id })).data.status, "PLACED");
  assert.ok((await other.call("track_order", { order_id })).error);
  assert.equal((await call("cancel_order", { order_id })).data.status, "CANCELLED");
});

test("changed cart, budget and large orders are blocked", async () => {
  const { call } = await connect({ budget: 100000 });
  const dish_id = (await call("search_restaurants")).data.restaurants[0].top_dishes[0].id;
  await call("add_to_cart", { dish_id, qty: 1 });
  const first = (await call("preview_order")).data.confirmation_id;
  await call("add_to_cart", { dish_id, qty: 2 });
  assert.match((await call("place_order", { confirmation_id: first })).error, /Cart changed/);

  await call("add_to_cart", { dish_id, qty: 20 });
  const big = (await call("preview_order")).data;
  if (big.large_order) {
    assert.match((await call("place_order", { confirmation_id: big.confirmation_id })).error, /2,000/);
  }
  const poor = await connect({ budget: 1 });
  await poor.call("add_to_cart", { dish_id, qty: 1 });
  assert.match((await poor.call("preview_order")).error, /budget/);
});

test("an allergen dish is refused", async () => {
  // D1815 is Kadai Paneer: it contains dairy.
  const { call } = await connect({ diet: "nonveg", allergens: ["dairy"] });
  assert.ok((await call("add_to_cart", { dish_id: "D1815" })).error);
});
