import { z } from "zod";

export const credentials = z.object({
  email: z.string().trim().toLowerCase().pipe(z.email()),
  password: z.string().min(8, "Password needs at least 8 characters").max(100),
});

const diet = z.enum(["veg", "nonveg", "jain", "eggetarian"]);
const allergens = z.array(z.string().trim().toLowerCase().min(1).max(40)).max(20);
const budget = z.number().int().positive().max(100000);

export const profile = z.object({
  address: z.string().trim().min(3).max(200),
  city: z.string().trim().min(2).max(60),
  lat: z.number().min(-90).max(90),
  lng: z.number().min(-180).max(180),
  diet,
  allergens,
  budget,
});

export const evalUser = z.object({ diet, allergens, city: z.string().trim().min(2).max(60), budget });
