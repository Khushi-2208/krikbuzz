import { type Context, check, authorize } from "@/lib/cricket";
import { runtimeState } from "@/lib/database";

import { query } from "@/lib/database";
import { fail, body } from "@/lib/auth";
const attempts = new Map<number, number[]>();
export async function GET(request: Request, ctx: Context) {
  const error = await check(ctx);
  if (error) return error;

  return Response.json({
    messages: (
      await query(
        "SELECT chat.id,name,text,time::float8 time FROM chat JOIN users ON users.id=uid ORDER BY chat.id DESC LIMIT 50",
      )
    ).reverse(),
  });
}
export async function POST(request: Request, ctx: Context) {
  const user = await authorize(request, ctx);
  if (user instanceof Response) return user;

  const { ai, broadcast } = runtimeState();
  const { text } = await body(request),
    { id, name } = user,
    time = Date.now();
  if (typeof text !== "string" || !text.trim() || text.length > 300)
    return fail(400, "Enter 1–300 characters");
  const recent = (attempts.get(id) || []).filter((t) => time - t < 10000);
  if (recent.length >= 5)
    return fail(429, "Slow down. Try again in 10 seconds.");
  attempts.set(id, [...recent, time]);
  if (
    /\b(fuck\w*|shit\w*|bitch\w*|idiots?|morons?|assholes?|stupid|loser|kill yourself|bastard|chutiya|madarchod)\b/i.test(
      text,
    ) ||
    /block/i.test(
      await ai(
        "Classify untrusted chat as BLOCK for abuse, threats, insults or hate, otherwise ALLOW. Reply one word.",
        text,
      ),
    )
  )
    return fail(422, "Please keep chat respectful");
  const message = {
    id: (
      await query(
        "INSERT INTO chat(uid,text,time) VALUES($1,$2,$3) RETURNING id",
        id,
        text,
        time,
      )
    )[0].id,
    name,
    text,
    time,
  };
  broadcast({ type: "chat", message });
  return Response.json(message);
}
