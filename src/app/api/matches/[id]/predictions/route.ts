import { type Context, authorize } from "@/lib/cricket";
import { runtimeState } from "@/lib/database";

import { query } from "@/lib/database";
import { fail, body } from "@/lib/auth";
import { buckets, upcoming } from "../../../../../../game.mjs";
export async function POST(request: Request, ctx: Context) {
  const user = await authorize(request, ctx);
  if (user instanceof Response) return user;

  const { serialize, current } = runtimeState();
  const data = await body(request);
  return serialize(async () => {
    const { innings, over, bucket, game } = data,
      n = upcoming(current());
    if (!buckets.includes(bucket)) return fail(400, "Invalid bucket");
    if (
      innings !== n.innings ||
      over !== n.over ||
      (game !== undefined && game !== n.game)
    )
      return fail(409, "Prediction window closed");
    if (
      !(
        await query(
          "INSERT INTO picks VALUES($1,$2,$3,$4,$5,NULL) ON CONFLICT DO NOTHING RETURNING uid",
          user.id,
          n.game,
          innings,
          over,
          bucket,
        )
      ).length
    )
      return fail(409, "Already predicted");
    return Response.json({ ...n, bucket });
  });
}
