import type { z } from "zod";

export const fail = (status: number, error: string) => Response.json({ error }, { status });

// Reads the JSON body and checks it. Returns either `data` or a ready error response.
export async function readBody<T extends z.ZodType>(req: Request, schema: T) {
  const body = await req.json().catch(() => null);
  const parsed = schema.safeParse(body);
  if (parsed.success) return { data: parsed.data as z.infer<T> };
  const issue = parsed.error.issues[0];
  return { error: fail(400, `${issue.path.join(".") || "body"}: ${issue.message}`) };
}

// An error whose message is safe to show to the user.
export class AppError extends Error {
  constructor(public status: number, message: string) {
    super(message);
  }
}

// Runs a task and turns an AppError into an HTTP error response.
export async function reply(task: () => Promise<unknown>, status = 200) {
  try {
    return Response.json(await task(), { status });
  } catch (e) {
    if (e instanceof AppError) return fail(e.status, e.message);
    throw e;
  }
}
