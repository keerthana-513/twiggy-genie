import { getUser } from "@/lib/auth";
import { fail, reply } from "@/lib/http";
import { previewOrder } from "@/lib/orders";

export async function POST(req: Request) {
  const user = await getUser(req);
  if (!user) return fail(401, "Please log in");
  return reply(() => previewOrder(user));
}
