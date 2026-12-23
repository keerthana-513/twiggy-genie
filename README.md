# Twiggy Genie

A food ordering app with a chat agent (Genie) and an MCP server.

# LIVE LINK :
https://twiggy-genie-beta-two.vercel.app/

## Features
- Signup, login and profile (city, address, diet, allergens, budget)
- Restaurant menu, cart, orders and order history at `/menu` and `/orders`
- Genie chat agent at `/genie`
- MCP server at `/mcp` with 8 tools (Bearer token)

## Stack
Next.js, TypeScript, PostgreSQL (Neon), Vercel AI SDK with Gemini, MCP SDK, Zod

## Setup
1. `npm install`
2. Copy `.env.example` to `.env.local` and set `DATABASE_URL` and `GOOGLE_GENERATIVE_AI_API_KEY`
3. `npm run db:setup`
4. `npm run dev`, then open http://localhost:3000

## Tests and eval
- `npm test` and `npm run eval` (keep `npm run dev` running in another terminal)

## Safety
- Tools never accept a user id; the user comes from the login token
- Chat messages can only make diet and allergy limits stricter
- The chat places an order only after a clear "yes" to a preview
- Orders above ₹2,000 need a second confirmation
- Restaurant descriptions are never passed to the model

## Eval results
Run on 2026-12-23, 40 of 40 intents.

| Measure | Result |
| --- | --- |
| Task success | 36/40 (90%) |
| Intents with a constraint violation | 0 |
| Average tool calls | 3.2 |
| Average latency | 12.0 s |
| Cost | $0 on the free tier |

Failed intents: 15, 23, 29, 34.
