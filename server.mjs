import next from "next";
import { createServer } from "node:http";
import { query, transaction, initialize } from "./database.mjs";
import { scores, ai } from "./providers.mjs";
import { WebSocketServer } from "ws";
import { deliver, points, buckets } from "./game.mjs";

const port = Number(process.env.PORT || 3000);
const site = next({ dev: process.argv.includes("--dev"), port });
await Promise.all([site.prepare(), initialize()]);

const hub = new WebSocketServer({ noServer: true, maxPayload: 1024 });
function broadcast(event) {
  const data = JSON.stringify(event);
  for (const ws of hub.clients)
    if (ws.readyState === 1) {
      if (ws.queue) ws.queue.push(data);
      else ws.send(data);
    }
}
const history = async (since, until = last.seq) =>
  (
    await query(
      "SELECT data FROM balls WHERE seq>$1 AND seq<=$2 ORDER BY seq",
      since,
      until,
    )
  ).map((r) => r.data);
let last = (await query("SELECT data FROM balls ORDER BY seq DESC LIMIT 1"))[0]
  ?.data;
const board = () =>
  query(
    "SELECT users.id,name,coalesce(sum(points),0)::int points FROM picks JOIN users ON users.id=uid GROUP BY users.id,name ORDER BY points DESC,users.id LIMIT 50",
  );
let pending = Promise.resolve();
function serialize(fn) {
  const result = pending.then(fn);
  pending = result.catch(() => {});
  return result;
}
const lines = new Map();
async function narrate(b) {
  const line =
    lines.get(b.outcome) ||
    (await ai(
      "Write one short cricket commentary sentence only about this delivery. Use only given facts. No scores or player names. W=wicket, Wd=wide, Nb=no ball.",
      { outcome: b.outcome, runs: b.runs },
    ));
  if (!line || line.length > 140 || /[\n\d]/.test(line)) return;
  lines.set(b.outcome, line);
  b.commentary = b.batter + " • " + line;
  await query(
    "UPDATE balls SET data=$1 WHERE seq=$2",
    JSON.stringify(b),
    b.seq,
  );
  broadcast({ type: "commentary", seq: b.seq, commentary: b.commentary });
}
async function tick() {
  const outcomes = [
    0,
    0,
    0,
    1,
    1,
    1,
    1,
    2,
    2,
    3,
    4,
    4,
    6,
    "W",
    "Wd",
    "Nb",
    0,
    1,
    2,
    0,
  ];
  const b = deliver(
    last || {},
    outcomes[Math.floor(Math.random() * outcomes.length)],
  );
  b.inningsBalls = last && !last.end ? (last.inningsBalls || last.seq) + 1 : 1;
  const done = b.end || (b.legal && b.ball === 6);
  await transaction(async (run) => {
    await run("INSERT INTO balls VALUES($1,$2)", b.seq, JSON.stringify(b));
    if (done) {
      for (const bucket of buckets)
        await run(
          "UPDATE picks SET points=$1 WHERE game=$2 AND innings=$3 AND overNo=$4 AND bucket=$5",
          points(bucket, b.overRuns),
          b.game,
          b.innings,
          b.over,
          bucket,
        );
      if (b.end)
        await run(
          "DELETE FROM picks WHERE game=$1 AND innings=$2 AND points IS NULL",
          b.game,
          b.innings,
        );
    }
  });
  last = b;
  broadcast(b);
  void narrate(b).catch(() => console.warn("Commentary update failed"));
  if (done) broadcast({ type: "board", rows: await board() });
  return b;
}

// Next bundles route handlers independently. Share the live process state with them.
process.krikbuzz = {
  query,
  history,
  board,
  broadcast,
  serialize,
  tick,
  ai,
  scores,
  current: () => last,
};
const handle = site.getRequestHandler();
const server = createServer((req, res) => handle(req, res));
server.on("upgrade", (req, socket, head) => {
  const url = new URL(req.url, "http://localhost");
  if (url.pathname !== "/ws")
    return site.getUpgradeHandler()(req, socket, head);
  const recent = url.searchParams.get("since") === "recent";
  const since = recent
    ? Math.max(0, last.seq - 160)
    : Number(url.searchParams.get("since") || 0);
  if (
    url.searchParams.get("matchId") !== "demo" ||
    !Number.isSafeInteger(since) ||
    since < 0 ||
    since > last.seq
  )
    return socket.destroy();
  hub.handleUpgrade(req, socket, head, (ws) => {
    ws.on("error", () => ws.terminate());
    const until = last.seq;
    ws.queue = [];
    history(since, until)
      .then((rows) => {
        if (recent) ws.send(JSON.stringify({ type: "history", balls: rows }));
        else for (const b of rows) ws.send(JSON.stringify(b));
        for (const data of ws.queue) ws.send(data);
        delete ws.queue;
      })
      .catch(() => ws.terminate());
  });
});
if (!last) await tick();
setInterval(
  () =>
    serialize(tick).catch(() => console.warn("Delivery transaction failed")),
  2500,
);
server.listen(port, () => console.log("Krikbuzz on http://localhost:" + port));
