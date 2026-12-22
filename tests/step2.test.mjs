// Run the app first (npm run dev), then: npm test
import { test } from "node:test";
import assert from "node:assert/strict";
import { isWithinHours } from "../lib/time.ts";

const BASE = process.env.BASE_URL ?? "http://localhost:3000";

async function tokenFor(diet, allergens, city = "Chennai") {
  const res = await fetch(`${BASE}/api/eval/token`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ diet, allergens, city, budget: 500 }),
  });
  return (await res.json()).token;
}
const get = async (path, token) => {
  const res = await fetch(BASE + path, { headers: { Authorization: `Bearer ${token}` } });
  return { status: res.status, data: await res.json() };
};

test("opening hours are read in India time, also past midnight", () => {
  const at = (ist) => new Date(`2026-12-22T${ist}:00+05:30`);
  assert.equal(isWithinHours("10:00-23:00", at("09:59")), false);
  assert.equal(isWithinHours("10:00-23:00", at("10:00")), true);
  assert.equal(isWithinHours("18:00-02:00", at("01:00")), true);
  assert.equal(isWithinHours("18:00-02:00", at("12:00")), false);
});

test("menus never show a dish that breaks diet or allergy", async () => {
  const jain = await tokenFor("jain", ["dairy"]);
  const egg = await tokenFor("eggetarian", ["peanut"]);
  for (let i = 1; i <= 120; i++) {
    const id = `R${String(i).padStart(3, "0")}`;
    for (const d of (await get(`/api/restaurants/${id}/menu`, jain)).data.dishes) {
      assert.equal(d.veg_type, "veg");
      assert.ok(!d.allergens.includes("dairy"));
    }
    for (const d of (await get(`/api/restaurants/${id}/menu`, egg)).data.dishes) {
      assert.notEqual(d.veg_type, "nonveg");
      assert.ok(!d.allergens.includes("peanut"));
    }
  }
});

test("search respects price, spice and ETA; bad requests fail", async () => {
  const token = await tokenFor("veg", ["peanut"], "Bengaluru");
  const { status, data } = await get("/api/restaurants?maxPrice=300&minSpice=3&maxEta=45", token);
  assert.equal(status, 200);
  for (const d of data.restaurants.flatMap((r) => r.top_dishes)) {
    assert.ok(d.price <= 300 && d.spice_level >= 3 && d.eta_minutes <= 45);
  }
  assert.ok(!JSON.stringify(data).includes("description"));
  assert.equal((await get("/api/restaurants?maxPrice=abc", token)).status, 400);
  assert.equal((await get("/api/restaurants/R999/menu", token)).status, 404);
  assert.equal((await get("/api/restaurants", "wrong")).status, 401);
});
