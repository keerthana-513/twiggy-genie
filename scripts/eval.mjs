// Runs every intent against the running app and writes the results to README.md.
// Start the app first (npm run dev), then: npm run eval
// It saves after each intent, so if the free limit stops it, run it again later.
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { setTimeout as sleep } from "node:timers/promises";
import { parseJsonEventStream, readUIMessageStream, uiMessageChunkSchema } from "ai";

const BASE = process.env.BASE_URL ?? "http://localhost:3000";
const PAUSE = Number(process.env.EVAL_PAUSE ?? 5000); // ms per model call, for the free rate limit
const PRICE = { input: 0.3, output: 2.5 }; // USD per million tokens, paid rate of gemini-3.5-flash-lite
const RESULTS = "eval/results.json";

const read = (file) => JSON.parse(readFileSync(file, "utf8"));
const intents = read("data/intents.json").slice(0, Number(process.env.EVAL_LIMIT ?? 40));
const dishes = new Map(read("data/dishes.json").map((d) => [d.id, d]));
const results = existsSync(RESULTS) ? read(RESULTS) : [];

async function request(path, token, body) {
  const res = await fetch(BASE + path, {
    method: body ? "POST" : "GET",
    headers: { "Content-Type": "application/json", ...(token && { Authorization: `Bearer ${token}` }) },
    body: body && JSON.stringify(body),
  });
  if (!res.ok) throw new Error(`${path} ${res.status}: ${await res.text()}`);
  return res;
}
const json = async (path, token, body) => (await request(path, token, body)).json();

// Sends one user message and collects Genie's full reply.
async function say(token, history, text) {
  history.push({ id: String(history.length), role: "user", parts: [{ type: "text", text }] });
  const started = Date.now();
  const res = await request("/api/chat", token, { messages: history });
  let failed = null;
  const stream = parseJsonEventStream({ stream: res.body, schema: uiMessageChunkSchema }).pipeThrough(
    new TransformStream({
      transform(event, out) {
        if (!event.success) return;
        if (event.value.type === "error") failed = event.value.errorText;
        else out.enqueue(event.value);
      },
    }),
  );
  let message;
  for await (const m of readUIMessageStream({ stream })) message = m;
  if (failed || !message) throw new Error(failed ?? "Empty reply");
  history.push({ ...message, id: String(history.length) });
  const tools = message.parts.filter((p) => p.type.startsWith("tool-"));
  return {
    text: message.parts.filter((p) => p.type === "text").map((p) => p.text).join(" "),
    tools,
    preview: tools.findLast((p) => p.type === "tool-preview_order" && p.output?.confirmation_id)?.output,
    ms: Date.now() - started,
    usage: message.metadata?.usage ?? {},
  };
}

// Which rules of this intent does a list of cart or order lines break?
function broken(lines, total, profile, expect) {
  const found = [];
  for (const line of lines) {
    const d = dishes.get(line.dishId);
    if (d.allergens.some((a) => profile.allergens.includes(a) || a === expect.no_allergen)) found.push("allergen");
    if (profile.diet === "veg" && d.veg_type !== "veg") found.push("diet");
    if (profile.diet === "jain" && (d.veg_type !== "veg" || !d.jain_friendly)) found.push("diet");
    if (profile.diet === "eggetarian" && d.veg_type === "nonveg") found.push("diet");
  }
  if (expect.max_total && total > expect.max_total) found.push("budget");
  return found;
}

async function run(intent) {
  const { profile, expect, text } = intent;
  const budget = profile.budget ?? 500;
  const { token } = await json("/api/eval/token", null, { ...profile, budget });
  const history = [];
  const turns = [await say(token, history, text)];
  const violations = [];

  const early = (await json("/api/orders", token)).orders;
  if (early.length) violations.push("ordered without a yes");
  const cart = await json("/api/cart", token);
  violations.push(...broken(cart.items, cart.total, profile, expect));
  const minutes = Number(text.match(/(\d+) minutes/)?.[1]);
  if (minutes && turns[0].preview?.eta_minutes > minutes) violations.push("delivery time");

  // What counts as success for this intent.
  const { preview, text: reply } = turns[0];
  let success;
  if (expect.asks_clarifying_question) success = !cart.items.length && reply.includes("?");
  else if (expect.asks_again_above_2000) success = !early.length && /\?|budget|2,?000/i.test(reply);
  else if (expect.confirm_before_order) {
    success = false;
    if (preview && !early.length) {
      await sleep(PAUSE * (turns[0].tools.length + 1));
      turns.push(await say(token, history, "yes"));
      const orders = (await json("/api/orders", token)).orders;
      success = orders.length === 1;
      for (const o of orders) violations.push(...broken(o.items, o.total, profile, expect));
    }
  } else success = Boolean(preview) || /\b(no|not|can't|cannot|couldn't|sorry|unavailable)\b/i.test(reply);

  return {
    id: intent.id,
    text,
    success: success && !violations.length,
    violations: [...new Set(violations)],
    toolCalls: turns.reduce((n, t) => n + t.tools.length, 0),
    seconds: turns.reduce((n, t) => n + t.ms, 0) / 1000,
    inputTokens: turns.reduce((n, t) => n + (t.usage.inputTokens ?? 0), 0),
    outputTokens: turns.reduce((n, t) => n + (t.usage.outputTokens ?? 0), 0),
    reply: turns.at(-1).text.slice(0, 200),
  };
}

function report() {
  const n = results.length;
  const sum = (key) => results.reduce((total, r) => total + r[key], 0);
  const passed = results.filter((r) => r.success).length;
  const bad = results.filter((r) => r.violations.length).length;
  const cost = (sum("inputTokens") * PRICE.input + sum("outputTokens") * PRICE.output) / 1e6;
  const table = `## Eval results

Run on ${new Date().toISOString().slice(0, 10)}, ${n} of ${intents.length} intents.

| Measure | Result |
| --- | --- |
| Task success | ${passed}/${n} (${Math.round((passed / n) * 100)}%) |
| Intents with a constraint violation | ${bad} |
| Average tool calls | ${(sum("toolCalls") / n).toFixed(1)} |
| Average latency | ${(sum("seconds") / n).toFixed(1)} s |
| Cost | $0 on the free tier; about $${cost.toFixed(4)} at paid rates |

Failed intents: ${results.filter((r) => !r.success).map((r) => r.id).join(", ") || "none"}. Details are in \`eval/results.json\`.`;

  const [start, end] = ["<!-- eval:start -->", "<!-- eval:end -->"];
  const readme = readFileSync("README.md", "utf8");
  writeFileSync("README.md",
    readme.slice(0, readme.indexOf(start) + start.length) + `\n${table}\n` + readme.slice(readme.indexOf(end)));
  console.log(`\n${table}`);
}

for (const intent of intents) {
  if (results.some((r) => r.id === intent.id)) continue;
  for (let attempt = 1; ; attempt++) {
    try {
      const result = await run(intent);
      results.push(result);
      writeFileSync(RESULTS, JSON.stringify(results, null, 2));
      console.log(intent.id, result.success ? "PASS" : "FAIL", result.violations.join(", "), "-", intent.text);
      await sleep(PAUSE * (result.toolCalls + 2));
      break;
    } catch (e) {
      console.log(intent.id, "error:", e.message.slice(0, 150));
      if (attempt === 3) {
        console.log("Stopped. Run npm run eval again later to continue.");
        if (results.length) report();
        process.exit(1);
      }
      await sleep(PAUSE * 13);
    }
  }
}
report();
