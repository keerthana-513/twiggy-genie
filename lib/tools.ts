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

// Keeps the argument types of each tool.
function tool<I extends z.ZodRawShape>(t: {
  description: string;
  inputSchema: I;
  outputSchema: z.ZodRawShape;
  run: (args: z.infer<z.ZodObject<I>>) => object | Promise<object>;
}) {
  return t;
}

// The 8 tools. No tool accepts a user id: the user is fixed when the list is built.
export function buildTools(user: User) {
  return {
    search_restaurants: tool({
      description: "Find open restaurants with dishes that are safe for this user. Prices are in rupees.",
      inputSchema: {
        query: z.string().max(60).optional().describe("Dish or restaurant name, e.g. 'chicken biryani', or 'dessert'"),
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
      run: (a) => {
        requireAddress(user);
        return { restaurants: searchRestaurants(user, {
          query: a.query, cuisine: a.cuisine, vegOnly: a.veg_only, maxPrice: a.max_price,
          minRating: a.min_rating, maxEta: a.max_eta, minSpice: a.min_spice,
        }) };
      },
    }),
    get_menu: tool({
      description: "Menu of one restaurant. Only dishes safe for this user are listed.",
      inputSchema: { restaurant_id: z.string().max(10) },
      outputSchema: { ...restaurant, city: z.string(), dishes: z.array(dish) },
      run: ({ restaurant_id }) => {
        requireAddress(user);
        const menu = getMenu(user, restaurant_id);
        if (!menu) throw new AppError(404, "Restaurant not found");
        return menu;
      },
    }),
    add_to_cart: tool({
      description: "Set the quantity of a dish in the cart. qty 0 removes it.",
      inputSchema: { dish_id: z.string().max(10), qty: z.number().int().min(0).max(20).default(1) },
      outputSchema: cart,
      run: ({ dish_id, qty }) => setItem(user, dish_id, qty),
    }),
    view_cart: tool({
      description: "Show the cart.",
      inputSchema: {},
      outputSchema: cart,
      run: () => viewCart(user),
    }),
    preview_order: tool({
      description: "Show the final order and get a confirmation id. Show this to the user and wait for a yes.",
      inputSchema: {
        max_total: z.number().positive().optional().describe("Budget the user gave for this order"),
      },
      outputSchema: { confirmation_id: z.string(), expires_in_minutes: z.number(), ...cart },
      run: ({ max_total }) => previewOrder(user, max_total),
    }),
    place_order: tool({
      description: "Place the order. Call only after the user says yes to the preview.",
      inputSchema: {
        confirmation_id: z.string().max(50),
        confirm_large: z.boolean().optional().describe("Only after a second yes for orders above 2000"),
      },
      outputSchema: order,
      run: (a) => placeOrder(user, a.confirmation_id, a.confirm_large),
    }),
    track_order: tool({
      description: "Current status of an order.",
      inputSchema: orderId,
      outputSchema: order,
      run: ({ order_id }) => trackOrder(user, order_id),
    }),
    cancel_order: tool({
      description: "Cancel an order in its first 3 minutes.",
      inputSchema: orderId,
      outputSchema: order,
      run: ({ order_id }) => cancelOrder(user, order_id),
    }),
  };
}
