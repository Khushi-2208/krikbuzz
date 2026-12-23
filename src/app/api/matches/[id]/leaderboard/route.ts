import { type Context, check } from "@/lib/cricket";
import { runtimeState } from "@/lib/database";

export async function GET(request: Request, ctx: Context) {
  const error = await check(ctx);
  if (error) return error;
  return Response.json({ leaderboard: await runtimeState().board() });
}
