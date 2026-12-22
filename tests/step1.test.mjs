// Run the app first (npm run dev), then: npm test
import { test } from "node:test";
import assert from "node:assert/strict";

const BASE = process.env.BASE_URL ?? "http://localhost:3000";
const email = `t${Date.now()}@test.com`;
const password = "password123";

async function call(path, { method = "POST", body, headers = {} } = {}) {
  const res = await fetch(BASE + path, {
    method,
    headers: { "Content-Type": "application/json", ...headers },
    body: body === undefined ? undefined : typeof body === "string" ? body : JSON.stringify(body),
  });
  return { status: res.status, data: await res.json(), cookie: res.headers.get("set-cookie")?.split(";")[0] };
}

const profile = { address: "12 Main Road", city: "Chennai", lat: 13.08, lng: 80.27, diet: "veg", allergens: ["Peanut "], budget: 300 };
const evalBody = { diet: "jain", allergens: ["peanut"], city: "Chennai", budget: 500 };

test("sign up, save profile, read it, log out", async () => {
  const { status, cookie } = await call("/api/signup", { body: { email, password } });
  assert.equal(status, 201);
  const headers = { Cookie: cookie };
  assert.equal((await call("/api/profile", { method: "PUT", body: profile, headers })).status, 200);
  const saved = await call("/api/profile", { method: "GET", headers });
  assert.equal(saved.data.diet, "veg");
  assert.deepEqual(saved.data.allergens, ["peanut"]);
  await call("/api/logout", { headers });
  assert.equal((await call("/api/profile", { method: "GET", headers })).status, 401);
});

test("log in works; bad input is rejected", async () => {
  assert.equal((await call("/api/login", { body: { email, password } })).status, 200);
  assert.equal((await call("/api/login", { body: { email, password: "wrongpass1" } })).status, 401);
  assert.equal((await call("/api/signup", { body: { email, password } })).status, 409);
  assert.equal((await call("/api/signup", { body: { email: "bad", password } })).status, 400);
  assert.equal((await call("/api/signup", { body: "not json" })).status, 400);
  assert.equal((await call("/api/profile", { method: "GET" })).status, 401);
});

test("eval token works as a bearer token and users stay separate", async () => {
  const a = await call("/api/eval/token", { body: evalBody });
  const b = await call("/api/eval/token", { body: { ...evalBody, diet: "veg" } });
  const read = (t) => call("/api/profile", { method: "GET", headers: { Authorization: `Bearer ${t}` } });
  const [userA, userB] = [await read(a.data.token), await read(b.data.token)];
  assert.equal(userA.data.diet, "jain");
  assert.equal(userB.data.diet, "veg");
  assert.notEqual(userA.data.id, userB.data.id);
  assert.equal((await read("abc123")).status, 401);
  assert.equal((await call("/api/eval/token", { body: { ...evalBody, diet: "vegan" } })).status, 400);
});
