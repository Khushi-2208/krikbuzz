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
  const child = spawn(process.execPath, ["server.mjs"], {
    env: {
      ...process.env,
      PORT: "39187",
      DATABASE_URL: "",
      PGLITE_PATH: "memory://",
      CRICKET_API_KEY: "",
      GEMINI_API_KEY: "",
    },
    stdio: ["ignore", "pipe", "inherit"],
  });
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
  assert.equal((await call("health")).status, "ok");
  const user = { email: "test@example.org", name: "Fan", password: "testing" };
  await call("auth/signup", user);
  token = (await call("auth/login", user)).token;
  await call("simulate", {}, 403);
  const m = (await call("matches")).matches[0];
  const pick = { ...m.next, bucket: "0-5" };
  await call("predictions", pick);
  await call("predictions", pick, 409);
  await call("predictions", { ...pick, over: 1 }, 409);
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
  assert.ok((await call("balls?since=" + m.last.seq)).balls.length >= 2);
});
