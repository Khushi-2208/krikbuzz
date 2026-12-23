import { type Context, authorize } from "@/lib/cricket";
import { runtimeState } from "@/lib/database";

import { query } from "@/lib/database";
import { fail, body } from "@/lib/auth";
export async function POST(request: Request, ctx: Context) {
  const user = await authorize(request, ctx);
  if (user instanceof Response) return user;
  const { ai, current } = runtimeState();
  const { question } = await body(request);
  if (typeof question !== "string" || !question.trim() || question.length > 300)
    return fail(400, "Enter a short question");
  const intent = await ai(
    "Classify only current innings questions into one exact key: top (leading batter), score, rate (current run rate), wickets, overs, target, last (last delivery), unknown (everything else including future predictions).",
    question,
  );
  const b = current(),
    scores = new Map();
  for (const { data: x } of await query(
    "SELECT data FROM balls WHERE seq BETWEEN $1 AND $2",
    b.seq - (b.inningsBalls || b.seq) + 1,
    b.seq,
  )) {
    if (x.game !== b.game || x.innings !== b.innings) continue;
    if (x.legal) scores.set(x.batter, (scores.get(x.batter) || 0) + x.runs);
  }
  const top = [...scores].sort((a, b) => b[1] - a[1])[0];
  const facts: Record<string, unknown> = {
    top: top && top[0] + " leads with " + top[1] + " runs.",
    score: b.total + "/" + b.wickets,
    rate: b.runRate + " runs per over",
    wickets: b.wickets + " wickets down",
    overs: Math.floor(b.legalBalls / 6) + "." + (b.legalBalls % 6) + " overs",
    target: b.target && "Target " + b.target,
    last: b.batter + " • " + b.outcome,
  };
  const key =
    intent ||
    (/top scorer|highest scor|leading batter/i.test(question)
      ? "top"
      : /run rate/i.test(question)
        ? "rate"
        : /^(what('s| is) (the )?|how many )?(current )?(score|overs|wickets|target|last ball)\??$/i
            .exec(question.trim())?.[5]
            ?.toLowerCase()
            .replace("last ball", "last"));
  return Response.json({
    answer:
      (key && Object.hasOwn(facts, key) && facts[key]) ||
      "I can’t answer that from the recorded deliveries.",
  });
}
