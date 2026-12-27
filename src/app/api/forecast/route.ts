import { runtimeState } from "@/lib/database";
import { session, fail } from "@/lib/auth";
const cache = new Map<string, Promise<string>>();
export async function POST(req: Request) {
  if (!(await session(req))) return fail(401, "Sign in first");
  const id = new URL(req.url).searchParams.get("id") || "";
  if (!/^[012]$/.test(id)) return fail(400, "Invalid fixture");
  if (!cache.has(id))
    cache.set(
      id,
      runtimeState().ai(
        "Forecast the likely winner and standout batter and bowler of this fictional cricket chase in under 55 words. Explain your reasoning.",
        [
          "India 168/3 after 15.2 chasing Australia 203 in 20",
          "England 245/5 after 40.1 chasing South Africa 302 in 50",
          "Pakistan 112/2 after 12.2 chasing New Zealand 179 in 20",
        ][Number(id)],
      ),
    );
  const forecast = await cache.get(id);
  if (!forecast) cache.delete(id);
  return Response.json({ forecast });
}
