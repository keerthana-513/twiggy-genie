import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { z } from "zod";
import type { User } from "./auth";
import { requireAddress, setItem, viewCart } from "./cart";
import { getMenu, searchRestaurants } from "./catalog";
import { AppError } from "./http";
import { cancelOrder, placeOrder, previewOrder, trackOrder } from "./orders";

// Output shapes. MCP clients check every result against these.
const restaurant = { id: z.string(), name: z.string(), cuisine: z.string(), rating: z.number(), open: z.boolean() };
const dish = z.object({
  id: z.string(), name: z.string(), veg_type: z.string(), spice_level: z.number(),
  allergens: z.array(z.string()), price: z.number(), rating: z.number(), eta_minutes: z.number(),
});
const cart = {
  items: z.array(z.object({
    dishId: z.string(), qty: z.number(), name: z.string(), restaurantId: z.string(),
    price: z.number(), amount: z.number(), eta_minutes: z.number(),
  })),
  total: z.number(), over_budget: z.boolean(), large_order: z.boolean(), eta_minutes: z.number(),
};
const order = { order_id: z.number(), status: z.string(), total: z.number(), eta_minutes: z.number() };
const orderId = { order_id: z.number().int().positive().max(2147483647) };

// Runs a tool and returns the result as both data and text.
async function run(task: () => object | Promise<object>) {
  try {
    const data = (await task()) as Record<string, unknown>;
    return { structuredContent: data, content: [{ type: "text" as const, text: JSON.stringify(data) }] };
  } catch (e) {
    if (!(e instanceof AppError)) console.error(e);
    const text = e instanceof AppError ? e.message : "Something went wrong";
    return { isError: true, content: [{ type: "text" as const, text }] };
  }
}

// A new server for each request, tied to one user. No tool accepts a user id.
export function createMcpServer(user: User) {
  const server = new McpServer({ name: "twiggy-genie", version: "1.0.0" });

  server.registerTool("search_restaurants", {
    description: "Find open restaurants with dishes that are safe for this user. Prices are in rupees.",
    inputSchema: {
      cuisine: z.string().max(40).optional(),
      veg_only: z.boolean().optional(),
      max_price: z.number().min(0).optional(),
      min_rating: z.number().min(0).max(5).optional(),
      max_eta: z.number().min(0).optional().describe("Delivery time limit in minutes"),
      min_spice: z.number().int().min(1).max(5).optional(),
    },
    outputSchema: {
      restaurants: z.array(z.object({ ...restaurant, match_count: z.number(), top_dishes: z.array(dish) })),
    },
  }, (a) => run(() => {
    requireAddress(user);
    return { restaurants: searchRestaurants(user, {
      cuisine: a.cuisine, vegOnly: a.veg_only, maxPrice: a.max_price,
      minRating: a.min_rating, maxEta: a.max_eta, minSpice: a.min_spice,
    }) };
  }));

  server.registerTool("get_menu", {
    description: "Menu of one restaurant. Only dishes safe for this user are listed.",
    inputSchema: { restaurant_id: z.string().max(10) },
    outputSchema: { ...restaurant, city: z.string(), dishes: z.array(dish) },
  }, ({ restaurant_id }) => run(() => {
    requireAddress(user);
    const menu = getMenu(user, restaurant_id);
    if (!menu) throw new AppError(404, "Restaurant not found");
    return menu;
  }));

  server.registerTool("add_to_cart", {
    description: "Set the quantity of a dish in the cart. qty 0 removes it.",
    inputSchema: { dish_id: z.string().max(10), qty: z.number().int().min(0).max(20).default(1) },
    outputSchema: cart,
  }, ({ dish_id, qty }) => run(() => setItem(user, dish_id, qty)));

  server.registerTool("view_cart", {
    description: "Show the cart.",
    inputSchema: {},
    outputSchema: cart,
  }, () => run(() => viewCart(user)));

  server.registerTool("preview_order", {
    description: "Show the final order and get a confirmation id. Show this to the user and wait for a yes.",
    inputSchema: {},
    outputSchema: { confirmation_id: z.string(), expires_in_minutes: z.number(), ...cart },
  }, () => run(() => previewOrder(user)));

  server.registerTool("place_order", {
    description: "Place the order. Call only after the user says yes to the preview.",
    inputSchema: {
      confirmation_id: z.string().max(50),
      confirm_large: z.boolean().optional().describe("Only after a second yes for orders above 2000"),
    },
    outputSchema: order,
  }, (a) => run(() => placeOrder(user, a.confirmation_id, a.confirm_large)));

  server.registerTool("track_order", {
    description: "Current status of an order.",
    inputSchema: orderId,
    outputSchema: order,
  }, ({ order_id }) => run(() => trackOrder(user, order_id)));

  server.registerTool("cancel_order", {
    description: "Cancel an order in its first 3 minutes.",
    inputSchema: orderId,
    outputSchema: order,
  }, ({ order_id }) => run(() => cancelOrder(user, order_id)));

  return server;
}
