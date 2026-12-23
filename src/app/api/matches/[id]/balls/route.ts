import { type Context, check } from "@/lib/cricket";
import { runtimeState } from "@/lib/database";

import { fail } from "@/lib/auth";
export async function GET(request: Request, ctx: Context) {
  const error = await check(ctx);
  if (error) return error;
  const since = Number(new URL(request.url).searchParams.get("since") ?? 0);
  if (!Number.isSafeInteger(since) || since < 0)
    return fail(400, "Invalid sequence");
  return Response.json({ balls: await runtimeState().history(since) });
}
