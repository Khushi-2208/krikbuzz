import next from "next";
import express from "express";
import { createServer } from "node:http";
import { query, transaction, initialize } from "./database.mjs";
import { scores, ai } from "./providers.mjs";
import { randomBytes, scrypt, timingSafeEqual, createHash } from "node:crypto";
import { promisify } from "node:util";
import { WebSocketServer } from "ws";
import { deliver, upcoming, points, buckets } from "./game.mjs";

await initialize();
const random = () => randomBytes(32).toString("hex"),
  digest = (t) => createHash("sha256").update(t).digest("hex");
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
    "SELECT users.id,name,coalesce(sum(points),0)::int points FROM picks JOIN users ON users.id=uid GROUP BY uid ORDER BY points DESC,uid LIMIT 50",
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
const app = express(),
  api = express.Router();
app.use("/api", express.json({ limit: "8kb" }), api);
api.use((req, res, next) => {
  res.set("Cache-Control", "no-store");
  req.body ??= {};
  next();
});
const fail = (res, status, error) => res.status(status).json({ error });
api.get("/health", (_, res) => res.json({ status: "ok" }));
api.post(["/auth/signup", "/auth/login"], async (req, res) => {
  const { email, password, name } = req.body,
    signup = req.path.endsWith("signup");
  if (
    typeof email !== "string" ||
    !/^\S+@\S+\.\S+$/.test(email) ||
    typeof password !== "string" ||
    password.length < 6 ||
    (signup && (typeof name !== "string" || !name.trim() || name.length > 30))
  )
    return fail(res, 400, "Check email, name and password (6+ characters)");
  const mail = email.toLowerCase(),
    find = async () =>
      (await query("SELECT * FROM users WHERE email=$1", mail))[0];
  let u = await find();
  const salt = u?.salt || random(),
    hash = await promisify(scrypt)(password, salt, 64);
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
    if (!u) return fail(res, 409, "Email already registered");
  } else if (!u || !timingSafeEqual(hash, u.hash))
    return fail(res, 401, "Invalid credentials");
  const token = random();
  await query(
    "INSERT INTO sessions VALUES($1,$2,$3)",
    digest(token),
    u.id,
    Date.now() + 86400000,
  );
  res.json({
    token,
    user: { id: u.id, name: u.name, email: mail, role: u.role },
  });
});
api.get("/scores", async (_, res) => res.json(await scores()));
api.get("/matches", (_, res) =>
  res.json({
    matches: [
      { id: "demo", teams: ["India", "Australia"], last, next: upcoming(last) },
    ],
  }),
);
const match = express.Router();
api.use("/matches/demo", match);
match.get("/balls", async (req, res) => {
  const since = Number(req.query.since ?? 0);
  if (!Number.isSafeInteger(since) || since < 0)
    return fail(res, 400, "Invalid sequence");
  res.json({ balls: await history(since) });
});
match.get("/leaderboard", async (_, res) =>
  res.json({ leaderboard: await board() }),
);
match.get("/chat", async (_, res) =>
  res.json({
    messages: (
      await query(
        "SELECT chat.id,name,text,time::float8 time FROM chat JOIN users ON users.id=uid ORDER BY chat.id DESC LIMIT 50",
      )
    ).reverse(),
  }),
);
match.use(async (req, res, next) => {
  const token = req.headers.authorization?.match(/^Bearer (\S+)$/i)?.[1];
  req.user =
    token &&
    (
      await query(
        "SELECT users.* FROM sessions JOIN users ON users.id=uid WHERE sessions.hash=$1 AND expires>$2",
        digest(token),
        Date.now(),
      )
    )[0];
  if (!req.user) return fail(res, 401, "Sign in to continue");
  next();
});
match.post("/simulate", async (req, res) =>
  req.user.role === "admin"
    ? res.json(await serialize(tick))
    : fail(res, 403, "Admin only"),
);
match.post("/predictions", (req, res) =>
  serialize(async () => {
    const { innings, over, bucket, game } = req.body,
      n = upcoming(last);
    if (!buckets.includes(bucket)) return fail(res, 400, "Invalid bucket");
    if (
      innings !== n.innings ||
      over !== n.over ||
      (game !== undefined && game !== n.game)
    )
      return fail(res, 409, "Prediction window closed");
    if (
      !(
        await query(
          "INSERT INTO picks VALUES($1,$2,$3,$4,$5,NULL) ON CONFLICT DO NOTHING RETURNING uid",
          req.user.id,
          n.game,
          innings,
          over,
          bucket,
        )
      ).length
    )
      return fail(res, 409, "Already predicted");
    res.json({ ...n, bucket });
  }),
);
const attempts = new Map();
match.post("/chat", async (req, res) => {
  const { text } = req.body,
    { id, name } = req.user,
    time = Date.now();
  if (typeof text !== "string" || !text.trim() || text.length > 300)
    return fail(res, 400, "Enter 1–300 characters");
  const recent = (attempts.get(id) || []).filter((t) => time - t < 10000);
  if (recent.length >= 5)
    return fail(res, 429, "Slow down. Try again in 10 seconds.");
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
    return fail(res, 422, "Please keep chat respectful");
  const message = {
    id: (
      await query(
        "INSERT INTO chat(uid,text,time) VALUES($1,$2,$3) RETURNING id",
        id,
        text,
        time,
      )
    )[0].id,
    name,
    text,
    time,
  };
  broadcast({ type: "chat", message });
  res.json(message);
});
match.post("/ask", async (req, res) => {
  const { question } = req.body;
  if (typeof question !== "string" || !question.trim() || question.length > 300)
    return fail(res, 400, "Enter a short question");
  const intent = await ai(
    "Classify only current innings questions into one exact key: top (leading batter), score, rate (current run rate), wickets, overs, target, last (last delivery), unknown (everything else including future predictions).",
    question,
  );
  const b = last,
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
  const facts = {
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
  res.json({
    answer:
      (Object.hasOwn(facts, key) && facts[key]) ||
      "I can’t answer that from the recorded deliveries.",
  });
});
api.use((_, res) => fail(res, 404, "Not found"));
const port = Number(process.env.PORT || 3000);
const site = next({ dev: process.argv.includes("--dev"), port });
await site.prepare();
const handle = site.getRequestHandler();
const server = createServer((req, res) =>
  req.url.startsWith("/api/") ? app(req, res) : handle(req, res),
);
server.on("upgrade", (req, socket, head) => {
  const url = new URL(req.url, "http://localhost");
  if (url.pathname !== "/ws")
    return site.getUpgradeHandler()(req, socket, head);
  const since = Number(url.searchParams.get("since") || 0);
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
        for (const b of rows) ws.send(JSON.stringify(b));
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
