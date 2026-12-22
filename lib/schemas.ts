import { z } from "zod";
import { ALLERGENS, CITIES } from "./options";

export const credentials = z.object({
  email: z.string().trim().toLowerCase().pipe(z.email()),
  password: z.string().min(8, "Password needs at least 8 characters").max(100),
});

const diet = z.enum(["veg", "nonveg", "jain", "eggetarian"]);
// Unknown allergen names are rejected, so a typo can never be silently ignored.
const allergens = z.array(z.string().trim().toLowerCase().pipe(z.enum(ALLERGENS)));
const city = z.enum(CITIES);
const budget = z.number().int().positive().max(100000);

export const profile = z.object({
  address: z.string().trim().min(3).max(200),
  city,
  lat: z.number().min(-90).max(90),
  lng: z.number().min(-180).max(180),
  diet,
  allergens,
  budget,
});

export const evalUser = z.object({ diet, allergens, city, budget });

const number = z.coerce.number().min(0).optional();
export const searchFilters = z.object({
  cuisine: z.string().max(40).optional(),
  vegOnly: z.stringbool().optional(),
  maxPrice: number,
  minRating: number,
  maxEta: number,
  minSpice: number,
});
