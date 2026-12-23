let cached = { matches: [], updated: 0 },
  pending,
  refresh = 0;
export async function scores() {
  const key = process.env.CRICKET_API_KEY;
  if (!key) return { matches: [], status: "disabled" };
  if (Date.now() < refresh) return cached;
  if (!pending)
    pending = load(key).finally(() => {
      pending = null;
    });
  return pending;
}
async function load(key) {
  const params = new URLSearchParams({ apikey: key, offset: "0" });
  try {
    const res = await fetch(
      "https://api.cricapi.com/v1/currentMatches?" + params,
      { signal: AbortSignal.timeout(8000) },
    );
    const json = await res.json();
    if (!res.ok || json.status !== "success" || !Array.isArray(json.data))
      throw Error();
    const matches = json.data
      .filter((m) => m.matchStarted && !m.matchEnded)
      .map((m) => ({
        id: m.id,
        name: m.name,
        status: m.status,
        score: (m.score || []).map(({ inning, r, w, o }) => ({
          inning,
          r,
          w,
          o,
        })),
      }));
    cached = { matches, updated: Date.now(), status: "ok" };
  } catch {
    cached = { ...cached, status: "unavailable" };
  }
  refresh =
    Date.now() +
    Math.max(15, Number(process.env.CRICKET_REFRESH_SECONDS) || 900) * 1000;
  return cached;
}
let cooldown = 0;
export async function ai(system, input) {
  const key = process.env.GEMINI_API_KEY;
  if (!key || Date.now() < cooldown) return "";
  const model = encodeURIComponent(
    process.env.GEMINI_MODEL || "gemini-3.1-flash-lite",
  );
  try {
    const res = await fetch(
      "https://generativelanguage.googleapis.com/v1beta/models/" +
        model +
        ":generateContent",
      {
        method: "POST",
        headers: { "Content-Type": "application/json", "x-goog-api-key": key },
        body: JSON.stringify({
          systemInstruction: { parts: [{ text: system }] },
          contents: [
            { role: "user", parts: [{ text: JSON.stringify(input) }] },
          ],
          generationConfig: { temperature: 0, maxOutputTokens: 256 },
        }),
        signal: AbortSignal.timeout(5000),
      },
    );
    if (!res.ok) {
      cooldown = Date.now() + 60000;
      return "";
    }
    return (
      (await res.json()).candidates?.[0]?.content?.parts
        ?.find((p) => !p.thought)
        ?.text?.trim() || ""
    );
  } catch {
    return "";
  }
}
