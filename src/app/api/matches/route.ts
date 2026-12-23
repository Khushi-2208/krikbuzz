import { runtimeState } from "@/lib/database";
import { connection } from "next/server";
import { upcoming } from "../../../../game.mjs";
export async function GET() {
  await connection();
  const last = runtimeState().current();
  return Response.json({
    matches: [
      { id: "demo", teams: ["India", "Australia"], last, next: upcoming(last) },
    ],
  });
}
