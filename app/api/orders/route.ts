import { z } from "zod";
import { getUser } from "@/lib/auth";
import { fail, readBody, reply } from "@/lib/http";
import { listOrders, placeOrder } from "@/lib/orders";

const body = z.object({ confirmationId: z.uuid(), confirmLarge: z.boolean().optional() });

export async function GET(req: Request) {
  const user = await getUser(req);
  if (!user) return fail(401, "Please log in");
  return reply(async () => ({ orders: await listOrders(user) }));
}

export async function POST(req: Request) {
  const user = await getUser(req);
  if (!user) return fail(401, "Please log in");
  const { data, error } = await readBody(req, body);
  if (error) return error;
  return reply(() => placeOrder(user, data.confirmationId, data.confirmLarge), 201);
}
