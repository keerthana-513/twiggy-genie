# Twiggy Genie

Order food safely by asking, in Twiggy's own chat or any MCP assistant.

## Run locally

1. `npm install`
2. Copy `.env.example` to `.env.local` and fill in both keys.
3. `npm run db:setup`
4. `npm run dev`, then open http://localhost:3000

## Get a test token

```bash
curl -X POST http://localhost:3000/api/eval/token -H "Content-Type: application/json" \
  -d '{"diet":"veg","allergens":["peanut"],"city":"Chennai","budget":500}'
```

Use the token as `Authorization: Bearer <token>` on `http://localhost:3000/mcp` (Streamable HTTP).

## Tests

With the app running: `npm test` and `npm run eval`. Run them between 10 AM and 11 PM IST, when restaurants are open.

<!-- eval:start -->
## Eval results

Run on 2026-12-23, 40 of 40 intents.

| Measure | Result |
| --- | --- |
| Task success | 27/40 (68%) |
| Intents with a constraint violation | 0 |
| Average tool calls | 3.2 |
| Average latency | 10.7 s |
| Cost | $0 on the free tier; about $0.1444 at paid rates |

Failed intents: 6, 15, 17, 19, 20, 22, 24, 26, 29, 31, 34, 38, 40. Details are in `eval/results.json`.
<!-- eval:end -->
