import { z } from "zod";
import { getUser } from "@/lib/auth";
import { setItem, viewCart } from "@/lib/cart";
import { fail, readBody, reply } from "@/lib/http";

const body = z.object({ dishId: z.string().max(10), qty: z.number().int().min(0).max(20) });

export async function GET(req: Request) {
  const user = await getUser(req);
  if (!user) return fail(401, "Please log in");
  return reply(() => viewCart(user));
}

export async function POST(req: Request) {
  const user = await getUser(req);
  if (!user) return fail(401, "Please log in");
  const { data, error } = await readBody(req, body);
  if (error) return error;
  return reply(() => setItem(user, data.dishId, data.qty));
}
