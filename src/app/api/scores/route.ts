import { runtimeState } from "@/lib/database";
import { connection } from "next/server";

export async function GET() {
  await connection();
  return Response.json(await runtimeState().scores());
}
