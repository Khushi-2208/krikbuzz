import { randomBytes, scrypt, timingSafeEqual, createHash } from "node:crypto";
import { promisify } from "node:util";
import { query } from "./database";
const random = () => randomBytes(32).toString("hex"),
  digest = (t: string) => createHash("sha256").update(t).digest("hex");

export const fail = (status: number, error: string) =>
  Response.json({ error }, { status });
export async function body(request: Request) {
  const raw = await request.text();
  if (raw.length > 8192) return {};
  try {
    return JSON.parse(raw) || {};
  } catch {
    return {};
  }
}
export async function authenticate(request: Request, signup: boolean) {
  const { email, password, name } = await body(request);
  if (
    typeof email !== "string" ||
    !/^\S+@\S+\.\S+$/.test(email) ||
    typeof password !== "string" ||
    password.length < 6 ||
    (signup && (typeof name !== "string" || !name.trim() || name.length > 30))
  )
    return fail(400, "Check email, name and password (6+ characters)");
  const mail = email.toLowerCase(),
    find = async () =>
      (await query("SELECT * FROM users WHERE email=$1", mail))[0];
  let u = await find();
  const salt = u?.salt || random(),
    hash = (await promisify(scrypt)(password, salt, 64)) as Buffer;
  if (signup) {
    u = (
      await query(
        "INSERT INTO users(email,name,salt,hash) VALUES($1,$2,$3,$4) ON CONFLICT DO NOTHING RETURNING *",
        mail,
        name.trim(),
        salt,
        hash,
      )
    )[0];
    if (!u) return fail(409, "Email already registered");
  } else if (!u || !timingSafeEqual(hash, u.hash))
    return fail(401, "Invalid credentials");
  const token = random();
  await query(
    "INSERT INTO sessions VALUES($1,$2,$3)",
    digest(token),
    u.id,
    Date.now() + 86400000,
  );
  return Response.json({
    token,
    user: { id: u.id, name: u.name, email: mail, role: u.role },
  });
}
function bearer(request: Request) {
  return request.headers.get("authorization")?.match(/^Bearer (\S+)$/i)?.[1];
}
export async function revoke(request: Request) {
  const token = bearer(request);
  if (token) await query("DELETE FROM sessions WHERE hash=$1", digest(token));
}
export async function currentSession(request: Request) {
  const token = bearer(request);
  if (!token) return null;
  return (
    await query(
      "SELECT users.id,name,role,expires::float8 expires FROM sessions JOIN users ON users.id=uid WHERE sessions.hash=$1 AND expires>$2",
      digest(token),
      Date.now(),
    )
  )[0];
}
export async function session(request: Request) {
  const row = await currentSession(request);
  return row ? { id: row.id, name: row.name, role: row.role } : null;
}
