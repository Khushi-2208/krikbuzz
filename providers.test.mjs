import test from "node:test";
import assert from "node:assert/strict";
import { scores, ai } from "./providers.mjs";
test("live score cache filters completed fixtures and Gemini returns text", async (t) => {
  process.env.CRICKET_API_KEY = "test";
  process.env.GEMINI_API_KEY = "test";
  let count = 0;
  t.mock.method(globalThis, "fetch", async (url, opts) => {
    if (url.includes("generativelanguage")) {
      assert.equal(opts.headers["x-goog-api-key"], "test");
      return Response.json({
        candidates: [{ content: { parts: [{ text: "top" }] } }],
      });
    }
    count++;
    return Response.json({
      status: "success",
      data: [
        { matchStarted: true, matchEnded: true },
        {
          matchStarted: true,
          matchEnded: false,
          score: [{ inning: "India", r: 121, w: 3, o: 15 }],
        },
      ],
    });
  });
  const [data] = await Promise.all([scores(), scores()]);
  assert.equal(count, 1);
  assert.equal(data.matches.length, 1);
  assert.equal(data.matches[0].score[0].r, 121);
  assert.equal(await ai("classifier", "leader"), "top");
});
