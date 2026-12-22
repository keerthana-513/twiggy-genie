import { getUser } from "@/lib/auth";
import { searchRestaurants } from "@/lib/catalog";
import { fail } from "@/lib/http";
import { searchFilters } from "@/lib/schemas";

// Example: /api/restaurants?maxPrice=300&maxEta=30&minSpice=3
export async function GET(req: Request) {
  const user = await getUser(req);
  if (!user) return fail(401, "Please log in");
  if (user.lat === null || user.lng === null) return fail(400, "Save your address first");

  const filters = searchFilters.safeParse(Object.fromEntries(new URL(req.url).searchParams));
  if (!filters.success) return fail(400, "Invalid search filter");
  return Response.json({ restaurants: searchRestaurants(user, filters.data) });
}
