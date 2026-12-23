import { getUser } from "@/lib/auth";
import { fail, reply } from "@/lib/http";
import { cancelOrder, trackOrder } from "@/lib/orders";

type Context = { params: Promise<{ id: string }> };

// GET tracks an order. DELETE cancels it.
async function handle(req: Request, ctx: Context, action: typeof trackOrder) {
  const user = await getUser(req);
  if (!user) return fail(401, "Please log in");
  const id = Number((await ctx.params).id);
  if (!Number.isInteger(id) || id < 1 || id > 2147483647) return fail(404, "Order not found");
  return reply(() => action(user, id));
}

export const GET = (req: Request, ctx: Context) => handle(req, ctx, trackOrder);
export const DELETE = (req: Request, ctx: Context) => handle(req, ctx, cancelOrder);
