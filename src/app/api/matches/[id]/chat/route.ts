import { type Context, check, authorize } from "@/lib/cricket";
import { runtimeState } from "@/lib/database";

import { query } from "@/lib/database";
import { fail, body, session } from "@/lib/auth";
const presence = Array.from({ length: 6 }, () => new Map<number, number>());
const attempts = new Map<number, number[]>();
function roomOf(req: Request) {
  const room = new URL(req.url).searchParams.get("room");
  return room && /^[0-5]$/.test(room) ? Number(room) : -1;
}
export async function GET(request: Request, ctx: Context) {
  const error = await check(ctx);
  if (error) return error;

  const room = roomOf(request);
  if (room >= 0) {
    const user = await session(request);
    if (user) presence[room].set(user.id, Date.now());
    for (const [id, time] of presence[room])
      if (Date.now() - time > 15000) presence[room].delete(id);
  }
  return Response.json({
    online: presence[room]?.size ?? 0,
    topics:
      room < 0
        ? []
        : await query(
            "SELECT room,count(*)::int n FROM chat WHERE room>=0 AND time>$1 GROUP BY room ORDER BY n DESC LIMIT 2",
            Date.now() - 3600000,
          ),
    votes:
      room < 0
        ? []
        : await query(
            "SELECT choice,count(*)::int n FROM fanvotes WHERE room=$1 GROUP BY choice",
            room,
          ),
    messages: (
      await query(
        "SELECT chat.id,name,text,time::float8 time  ,(SELECT count(*)::int FROM cheers WHERE mid=chat.id) likes FROM chat JOIN users ON users.id=uid WHERE room=$1 ORDER BY chat.id DESC LIMIT 50",
        room,
      )
    ).reverse(),
  });
}
export async function POST(request: Request, ctx: Context) {
  const user = await authorize(request, ctx);
  if (user instanceof Response) return user;

  const { ai, broadcast } = runtimeState();
  const { text, choice, mid } = await body(request),
    room = roomOf(request),
    { id, name } = user,
    time = Date.now();
  if (room >= 0 && (choice === 0 || choice === 1)) {
    await query(
      "INSERT INTO fanvotes VALUES($1,$2,$3) ON CONFLICT(room,uid) DO UPDATE SET choice=excluded.choice",
      room,
      id,
      choice,
    );
    return Response.json({ ok: true });
  }
  if (room >= 0 && Number.isSafeInteger(mid)) {
    await query(
      "INSERT INTO cheers SELECT id,$1 FROM chat WHERE id=$2 AND room=$3 ON CONFLICT DO NOTHING",
      id,
      mid,
      room,
    );
    return Response.json({ ok: true });
  }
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
        "INSERT INTO chat(uid,text,time,room) VALUES($1,$2,$3,$4) RETURNING id",
        id,
        text,
        time,
        room,
      )
    )[0].id,
    name,
    text,
    time,
  };
  if (room < 0) broadcast({ type: "chat", message });
  return Response.json(message);
}
