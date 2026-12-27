import { useState } from "react";
import { BarChart, Bar, ResponsiveContainer, XAxis, Tooltip } from "recharts";
import { matches, probability, codes, squads, Flag } from "./Matches";
import { request } from "@/lib/client";
import { Sparkles } from "lucide-react";
export function PredictionCard({ i, tick }: { i: number; tick: number }) {
  const [text, set] = useState(""),
    p = probability(i, tick),
    { a, b, target } = matches[i];
  return (
    <article className="panel prediction">
      <div className="row">
        <h3>
          <Sparkles /> {codes[a]} vs {codes[b]}
        </h3>
        <small>Demo forecast</small>
      </div>
      <div className="flex items-center gap-5 my-5">
        <div
          className="ring"
          style={{ background: "conic-gradient(#38d9ff " + p + "%,#243644 0)" }}
        >
          <strong>{p}%</strong>
        </div>
        <div>
          <h3>{codes[p >= 50 ? a : b]} favoured</h3>
          <p>
            {codes[a]} {p}% · {codes[b]} {100 - p}%
          </p>
        </div>
      </div>
      <p>
        Projected first innings · {target - 10}–{target + 7}
        <br />
        Top bat · {squads[a][0]} ({[68, 85, 56][i]} runs)
        <br />
        Top bowler · {squads[b][10]} (3 wickets)
        <br />
        Last 10 · {codes[a]} {6 - i} – {4 + i} {codes[b]}
      </p>
      <small>Run-rate estimate · Accuracy unverified</small>
      <div className="rule">
        <button
          disabled={text === "Analysing…"}
          onClick={async () => {
            if (!sessionStorage.auth) {
              location.hash = "login";
              return;
            }
            set("Analysing…");
            try {
              set(
                (await request("/api/forecast?id=" + i, {})).forecast ||
                  "AI provider unavailable",
              );
            } catch {
              set("Forecast unavailable");
            }
          }}
        >
          <Sparkles size={16} /> AI opening snapshot
        </button>
      </div>
      {text && <p>{text}</p>}
    </article>
  );
}
const players = squads.flatMap((s, t) =>
  s.map((name, i) => ({
    name,
    t,
    runs: Math.round((13 - i) * (31 + ((i * 7 + t * 13) % 15))),
    wickets: Math.floor(i * 1.45) + ((i + t * 3) % 6),
    average: (45 - i * 3 + t).toFixed(1),
    strike: 127 + ((i * 13 + t * 9) % 39),
    economy: (7.1 + ((i + t) % 9) / 5).toFixed(2),
  })),
);
export function PlayerStats({ player }: { player?: string }) {
  const [key, set] = useState<"runs" | "wickets">("runs"),
    [pair, pick] = useState([player || "Gill", "Head"]);
  return (
    <div className="pair">
      <section className="panel">
        <div className="row">
          <h3>World T20 · Sample</h3>
          <select
            aria-label="Leaders"
            value={key}
            onChange={(e) =>
              set(e.target.value === "runs" ? "runs" : "wickets")
            }
          >
            <option value="runs">Runs</option>
            <option value="wickets">Wickets</option>
          </select>
        </div>
        <ResponsiveContainer width="100%" height={255}>
          <BarChart
            data={[...players].sort((a, b) => b[key] - a[key]).slice(0, 5)}
          >
            <XAxis dataKey="name" tick={{ fontSize: 11, fill: "#ddd" }} />
            <Tooltip
              contentStyle={{ background: "#111813" }}
              cursor={{ fill: "#ffffff0a" }}
            />
            <Bar dataKey={key} radius={[6, 6, 0, 0]} fill="#b6ff4a" />
          </BarChart>
        </ResponsiveContainer>
      </section>
      <section className="panel">
        <h3>Player comparison</h3>
        <div className="grid grid-cols-2 gap-3 mt-5">
          {pair.map((n, i) => {
            const p = players.find((x) => x.name === n) || players[i];
            return (
              <div key={i}>
                <select
                  aria-label={"Player " + (i + 1)}
                  value={n}
                  onChange={(e) =>
                    pick(pair.map((v, j) => (j === i ? e.target.value : v)))
                  }
                >
                  {players.map((x) => (
                    <option key={x.name}>{x.name}</option>
                  ))}
                </select>
                <p>
                  {p.runs} runs · {p.wickets} wkts
                  <br />
                  Avg {p.average} · SR {p.strike}
                  <br />
                  Economy {p.economy}
                </p>
                <Flag id={p.t} /> {codes[p.t]} · {70 - p.t * 4}% wins
              </div>
            );
          })}
        </div>
        <small className="rule">
          Sample head-to-head records in Predictions
        </small>
      </section>
    </div>
  );
}
