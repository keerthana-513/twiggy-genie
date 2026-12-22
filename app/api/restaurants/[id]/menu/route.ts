import { getUser } from "@/lib/auth";
import { getMenu } from "@/lib/catalog";
import { fail } from "@/lib/http";

export async function GET(req: Request, ctx: { params: Promise<{ id: string }> }) {
  const user = await getUser(req);
  if (!user) return fail(401, "Please log in");
  if (user.lat === null || user.lng === null) return fail(400, "Save your address first");

  const menu = getMenu(user, (await ctx.params).id);
  return menu ? Response.json(menu) : fail(404, "Restaurant not found");
}
