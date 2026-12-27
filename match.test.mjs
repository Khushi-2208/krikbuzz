import test from "node:test";
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { once } from "node:events";
import { deliver, points } from "./game.mjs";
import WebSocket from "ws";
test("extras, overs, chase, points", () => {
  let b = deliver({}, "Wd");
  assert.equal(b.legalBalls, 0);
  for (let i = 0; i < 6; i++) b = deliver(b, 1);
  assert.equal(b.overRuns, 7);
  assert.equal(deliver(b, 0).over, 2);
  assert.equal(deliver({ ...b, innings: 2, target: 9 }, 2).end, true);
  assert.deepEqual(
    ["0-5", "6-10", "11+"].map((p) => points(p, 11)),
    [0, 3, 10],
  );
});
test("production API and 50 live clients", { timeout: 45000 }, async (t) => {
  const child = spawn(
    process.execPath,
    [
      "--input-type=module",
      "-e",
      `
    import {query} from "./database.mjs";
    await import("./server.mjs");
    process.once("message", async email=>{
      await query("UPDATE users SET role='admin' WHERE email=$1",email);
      process.send("promoted");
    });
  `,
    ],
    {
      env: {
        ...process.env,
        PORT: "39187",
        DATABASE_URL: "",
        PGLITE_PATH: "memory://",
        CRICKET_API_KEY: "",
        GEMINI_API_KEY: "",
      },
      stdio: ["ignore", "pipe", "inherit", "ipc"],
    },
  );
  t.after(() => child.kill());
  while (!String(await once(child.stdout, "data")).includes("Krikbuzz on")) {}
  const origin = "http://127.0.0.1:39187";
  let token = "";
  async function call(path, data, status = 200) {
    const res = await fetch(
      origin +
        "/api/" +
        (path.includes("/") || path === "health" || path === "matches"
          ? path
          : "matches/demo/" + path),
      {
        method: data ? "POST" : "GET",
        headers: {
          "Content-Type": "application/json",
          Authorization: "Bearer " + token,
        },
        body: JSON.stringify(data),
      },
    );
    const json = await res.json();
    assert.equal(res.status, status, JSON.stringify(json));
    return json;
  }
  assert.equal((await fetch(origin)).status, 200);
  assert.equal((await call("auth/session")).user, null);
  token = "forged";
  assert.equal((await call("auth/session")).user, null);
  token = "";
  assert.deepEqual(await call("health"), { status: "ok" });
  for (const path of ["simulate", "predictions", "chat", "ask"])
    await call(path, {}, 401);
  const user = { email: "test@example.org", name: "Fan", password: "testing" };
  const signup = await call("auth/signup", user);
  assert.ok(signup.token);
  assert.equal(signup.user.email, user.email);
  token = signup.token;
  await call("simulate", {}, 403);
  const login = await call("auth/login", {
    email: user.email,
    password: user.password,
  });
  assert.deepEqual(login.user, signup.user);
  assert.ok(login.token);
  token = login.token;
  await call("simulate", {}, 403);
  const m = (await call("matches")).matches[0];
  assert.equal(m.id, "demo");
  const pick = { innings: m.next.innings, over: m.next.over, bucket: "0-5" };
  await call("predictions", { ...pick, bucket: "12+" }, 400);
  await call("predictions", pick);
  await call("predictions", pick, 409);
  await call("predictions", { ...pick, over: 1 }, 409);
  for (const bucket of ["6-10", "11+"]) {
    token = (
      await call("auth/signup", {
        ...user,
        email: bucket + "@example.org",
        name: bucket,
      })
    ).token;
    await call("predictions", { ...pick, bucket });
  }
  const room = "chat?room=1";
  const message = await call(room, { text: "Great catch" });
  await call(room, { choice: 0 });
  await call(room, { choice: 1 });
  await call(room, { mid: message.id });
  await call(room, { mid: message.id });
  const feed = await call(room);
  assert.equal(feed.messages[0].likes, 1);
  assert.equal(feed.online, 1);
  assert.deepEqual(feed.votes, [{ choice: 1, n: 1 }]);
  assert.equal((await call("chat?room=2")).messages.length, 0);
  assert.equal((await call("chat")).messages.length, 0);
  token = login.token;
  await call("chat", { text: "idiot" }, 422);
  for (let i = 0; i < 4; i++) await call("chat", { text: "hey" });
  await call("chat", { text: "hey" }, 429);
  assert.match((await call("ask", { question: "score" })).answer, /\d+\/\d+/);
  function stream(since, count) {
    return new Promise((resolve, reject) => {
      const socket = new WebSocket(
        "ws://127.0.0.1:39187/ws?matchId=demo&since=" + since,
      );
      t.after(() => socket.terminate());
      socket.on("error", reject);
      socket.on("message", (data) => {
        const b = JSON.parse(data);
        if (b.type !== "ball") return;
        if (b.seq !== ++since) return reject(Error("gap"));
        if (!--count) {
          socket.close();
          resolve(Date.now() - b.time);
        }
      });
    });
  }
  const delays = await Promise.all(
    Array.from({ length: 50 }, () => stream(m.last.seq, 2)),
  );
  console.log("Max second delivery latency", Math.max(...delays), "ms");
  assert.ok(Math.max(...delays) < 1000);
  await stream(m.last.seq, 2);
  const promoted = once(child, "message");
  child.send(user.email);
  await promoted;
  let ball;
  for (let i = 0; i < 50; i++) {
    ball = await call("simulate", {});
    assert.equal(ball.type, "ball");
    if (ball.over === pick.over && ball.legal && ball.ball === 6) break;
  }
  const { leaderboard } = await call("leaderboard");
  assert.equal(leaderboard.length, 3);
  for (const row of leaderboard)
    assert.equal(
      row.points,
      points(row.name === "Fan" ? pick.bucket : row.name, ball.overRuns),
    );
  const { balls } = await call("balls?since=" + m.last.seq);
  assert.ok(balls.at(-1).seq >= ball.seq);
  balls.forEach((item, i) => assert.equal(item.seq, m.last.seq + i + 1));
  await stream(m.last.seq, balls.length + 1);
  const session = await call("auth/session");
  assert.equal(session.user.id, signup.user.id);
  assert.ok(session.remainingMs > 0);
  const logout = await fetch(origin + "/api/auth/session", {
    method: "DELETE",
    headers: { Authorization: "Bearer " + token },
  });
  assert.equal(logout.status, 200);
  assert.equal((await call("auth/session")).user, null);
  await call("simulate", {}, 401);
});
