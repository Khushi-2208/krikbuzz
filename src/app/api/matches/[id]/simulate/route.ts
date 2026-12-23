import { type Context, authorize } from "@/lib/cricket";
import { runtimeState } from "@/lib/database";

import { fail } from "@/lib/auth";
export async function POST(request: Request, ctx: Context) {
  const user = await authorize(request, ctx);
  if (user instanceof Response) return user;
  if (user.role !== "admin") return fail(403, "Admin only");
  const { serialize, tick } = runtimeState();
  return Response.json(await serialize(tick));
}
