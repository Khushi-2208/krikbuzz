import { connection } from "next/server";
import { fail, session } from "./auth";
export type Context = { params: Promise<{ id: string }> };
export async function check(ctx: Context) {
  await connection();
  if ((await ctx.params).id !== "demo") return fail(404, "Match not found");
}
export async function authorize(req: Request, ctx: Context) {
  const error = await check(ctx);
  if (error) return error;
  return (await session(req)) ?? fail(401, "Sign in to continue");
}
