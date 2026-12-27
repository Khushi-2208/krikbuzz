import { currentSession, revoke } from "@/lib/auth";
export async function GET(request: Request) {
  const row = await currentSession(request);
  const user = row ? { id: row.id, name: row.name, role: row.role } : null;
  return Response.json(
    { user, remainingMs: row ? Math.max(0, row.expires - Date.now()) : 0 },
    { headers: { "Cache-Control": "private, no-store" } },
  );
}
export async function DELETE(request: Request) {
  await revoke(request);
  return Response.json({ ok: true });
}
