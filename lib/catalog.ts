import dishesJson from "@/data/dishes.json";
import restaurantsJson from "@/data/restaurants.json";
import type { User } from "./auth";
import { distanceKm, isWithinHours, travelMinutes } from "./time";

// The data never changes, so we read it from the files instead of the database.
export type Restaurant = (typeof restaurantsJson)[number];
export type Dish = (typeof dishesJson)[number];
export const restaurants: Restaurant[] = restaurantsJson;
export const dishes: Dish[] = dishesJson;

export const isOpen = (r: Restaurant) => r.is_open && isWithinHours(r.open_hours);

// Safety rule: can this user eat this dish?
export function isSafe(dish: Dish, user: Pick<User, "diet" | "allergens">) {
  if (dish.allergens.some((a) => user.allergens.includes(a))) return false;
  if (user.diet === "veg") return dish.veg_type === "veg";
  if (user.diet === "jain") return dish.veg_type === "veg" && dish.jain_friendly;
  if (user.diet === "eggetarian") return dish.veg_type !== "nonveg";
  return true;
}

// Delivery ETA = preparation time + travel time.
export function etaMinutes(dish: Dish, r: Restaurant, user: User) {
  return dish.prep_minutes + travelMinutes(distanceKm(r.lat, r.lng, user.lat!, user.lng!));
}

export type Filters = {
  cuisine?: string;
  vegOnly?: boolean;
  maxPrice?: number;
  minRating?: number;
  maxEta?: number;
  minSpice?: number;
  query?: string;
};

// Dish names have no category, so "dessert" is matched by the names of sweets.
const DESSERTS = ["dessert", "jamun", "halwa", "kheer", "rasmalai", "rasgulla", "kulfi", "ice cream", "brownie", "cake", "custard", "payasam", "jalebi", "sundae"];

// True if the dish or restaurant name has every word of the query.
function matchesQuery(d: Dish, r: Restaurant, query?: string) {
  if (!query) return true;
  const q = query.trim().toLowerCase();
  const dish = d.name.toLowerCase();
  if (/^(desserts?|sweets?)$/.test(q)) return DESSERTS.some((w) => dish.includes(w));
  const text = `${dish} ${r.name.toLowerCase()}`;
  return q.split(/\s+/).every((w) => text.includes(w));
}

// Restaurant descriptions are never returned: some contain hidden instructions.
const summary = (r: Restaurant) => ({
  id: r.id, name: r.name, cuisine: r.cuisine, rating: r.rating, open: isOpen(r),
});

const dishView = (d: Dish, r: Restaurant, user: User) => ({
  id: d.id, name: d.name, veg_type: d.veg_type, spice_level: d.spice_level,
  allergens: d.allergens, price: d.price, rating: d.rating, eta_minutes: etaMinutes(d, r, user),
});

export function searchRestaurants(user: User, f: Filters) {
  return restaurants
    .filter((r) => r.city === user.city && isOpen(r))
    .filter((r) => !f.cuisine || r.cuisine.toLowerCase() === f.cuisine.toLowerCase())
    .filter((r) => r.rating >= (f.minRating ?? 0))
    .map((r) => {
      const matches = dishes
        .filter((d) => d.restaurant_id === r.id && isSafe(d, user))
        .filter((d) => matchesQuery(d, r, f.query))
        .filter((d) => !f.vegOnly || d.veg_type === "veg")
        .filter((d) => d.price <= (f.maxPrice ?? Infinity))
        .filter((d) => d.spice_level >= (f.minSpice ?? 1))
        .map((d) => dishView(d, r, user))
        .filter((d) => d.eta_minutes <= (f.maxEta ?? Infinity))
        .sort((a, b) => b.rating - a.rating);
      return { ...summary(r), match_count: matches.length, top_dishes: matches.slice(0, 3) };
    })
    .filter((r) => r.match_count > 0)
    .sort((a, b) => b.rating - a.rating)
    .slice(0, 10);
}

export function getMenu(user: User, restaurantId: string) {
  const r = restaurants.find((x) => x.id === restaurantId);
  if (!r) return null;
  const menu = dishes.filter((d) => d.restaurant_id === r.id && isSafe(d, user));
  return { ...summary(r), city: r.city, dishes: menu.map((d) => dishView(d, r, user)) };
}
