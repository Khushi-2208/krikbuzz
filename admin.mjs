import { query, close } from "./database.mjs";
try {
  const email = process.argv[2]?.trim().toLowerCase();
  if (
    !email ||
    !(
      await query(
        "UPDATE users SET role='admin' WHERE email=$1 RETURNING id",
        email,
      )
    ).length
  )
    throw Error("Supply an existing account email");
  console.log("Admin access granted to", email);
} finally {
  await close();
}
