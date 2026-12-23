import { DatabaseSync } from "node:sqlite";
import { initialize, transaction, close, query } from "./database.mjs";
const source = new DatabaseSync("match.sqlite", { readOnly: true });
const tables = ["users", "sessions", "balls", "picks", "chat"];
try {
  source.exec("BEGIN");
  await initialize();
  for (const table of tables)
    if ((await query("SELECT 1 FROM " + table + " LIMIT 1")).length)
      throw Error("Migration requires an empty destination");
  await transaction(async (run) => {
    for (const table of tables) {
      const rows = source.prepare("SELECT * FROM " + table).all();
      for (const row of rows) {
        const values = Object.values(row).map((value) =>
          value instanceof Uint8Array ? Buffer.from(value) : value,
        );
        await run(
          "INSERT INTO " +
            table +
            " VALUES (" +
            values.map((_, i) => "$" + (i + 1)).join(",") +
            ")",
          ...values,
        );
      }
      if (rows.length && ["users", "chat"].includes(table))
        await run(
          "SELECT setval('" + table + "_id_seq',max(id)) FROM " + table,
        );
      console.log(table, rows.length);
    }
  });
} finally {
  source.close();
  await close();
}
