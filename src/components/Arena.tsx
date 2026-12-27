import { useEffect, useState } from "react";
import { AreaChart, ResponsiveContainer, Area, YAxis } from "recharts";
import { teams, codes, squads, overs, Flag } from "./Matches";
import { Button } from "./ui/button";
const initial = {
  inn: 0,
  r: 0,
  n: 0,
  w: 0,
  falls: [] as number[],
  totals: [0, 0],
  pair: [0, 1],
  history: [] as { chance: number; line: string; event: string }[],
  done: false,
};
export default function SimulationArena() {
  const [ids, choose] = useState([0, 1]),
    [xi, edit] = useState(squads),
    [options, change] = useState(["T20", "Balanced", "Clear"]),
    [toss, flip] = useState(-1),
    [first, bat] = useState(-1),
    [running, run] = useState(false),
    [s, set] = useState(initial),
    [speed, pace] = useState(900);
  const [format, pitch, weather] = options,
    test = format === "Test",
    limit = format === "T20" ? 120 : test ? 540 : 300,
    last = s.inn === (test ? 3 : 1);
  const side = (Math.max(0, first) + s.inn) % 2,
    a = ids[side],
    b = ids[1 - side],
    bowler = xi[b][10 - (Math.floor(s.n / 6) % 5)],
    target = last
      ? s.totals[1 - side] - s.totals[side] + 1 + (s.done ? s.r : 0)
      : 0;
  const latest = s.history.at(-1);
  useEffect(() => {
    if (!running || s.done) return;
    const timer = setTimeout(
      () => {
        const wicket =
          Math.random() <
          (test ? 0.021 : 0.044) +
            (pitch === "Green" ? 0.02 : 0) +
            (weather === "Overcast" ? 0.012 : 0);
        const pool = [
          0,
          0,
          0,
          1,
          1,
          1,
          1,
          2,
          2,
          4,
          6,
          ...(pitch === "Flat" ? [4, 6] : []),
          ...(test ? [0, 0, 0, 0, 1] : format === "ODI" ? [0, 0] : []),
        ];
        const runs = wicket ? 0 : pool[Math.floor(Math.random() * pool.length)],
          r = s.r + runs,
          w = s.w + Number(wicket),
          n = s.n + 1;
        const pair = wicket ? [w + 1, s.pair[1]] : [...s.pair];
        if (runs % 2) pair.reverse();
        if (n % 6 === 0) pair.reverse();
        const end = w === 10 || n === limit || (last && r >= target),
          totals = [...s.totals];
        if (end) totals[side] += r;
        const done =
          end &&
          (last || (test && s.inn === 2 && totals[side] < totals[1 - side]));
        const chance = done
          ? totals[0] === totals[1]
            ? 50
            : totals[0] > totals[1]
              ? 100
              : 0
          : Math.max(
              1,
              Math.min(
                99,
                Math.round(
                  50 +
                    (side ? -1 : 1) *
                      (last
                        ? ((limit - n) * (test ? 0.8 : 1.4) - (target - r)) *
                            0.6 +
                          (5 - w) * 4
                        : (r - n * (test ? 0.82 : 1.3)) * 0.4 - w * 2),
                ),
              ),
            );
        const event = done
          ? totals[0] === totals[1]
            ? "Match tied"
            : teams[ids[totals[0] > totals[1] ? 0 : 1]] + " win!"
          : end
            ? "Innings break"
            : wicket
              ? "Wicket!"
              : runs === 6
                ? "Six!"
                : runs === 4
                  ? "Four!"
                  : runs + " run" + (runs === 1 ? "" : "s");
        const line =
          overs(n) +
          " · " +
          bowler +
          " to " +
          xi[a][s.pair[0]] +
          " · " +
          (wicket
            ? "Bowled"
            : runs === 4
              ? "Driven through cover"
              : runs === 6
                ? "Over long-on"
                : runs
                  ? "Worked to leg for " + runs
                  : "Dot ball") +
          " · " +
          codes[a] +
          " " +
          r +
          "/" +
          w;
        const history = [...s.history, { chance, event, line }];
        set(
          end && !done
            ? { ...initial, totals, inn: s.inn + 1, history }
            : {
                ...s,
                r,
                w,
                n,
                pair,
                history,
                done,
                totals,
                falls: wicket ? [...s.falls, r] : s.falls,
              },
        );
        if (done) run(false);
      },
      latest?.event === "Innings break" ? 1600 : speed,
    );
    return () => clearTimeout(timer);
  }, [
    running,
    s,
    speed,
    a,
    bowler,
    xi,
    ids,
    last,
    limit,
    side,
    target,
    pitch,
    weather,
    format,
    test,
    latest,
  ]);
  return (
    <>
      <h2>Simulation arena</h2>
      <p>
        {format} · {pitch} pitch · {weather}
        {test ? " · 90-over declaration per innings" : ""}
      </p>
      {first < 0 ? (
        <section className="panel setup">
          <div className="pair">
            {ids.map((id, j) => (
              <div key={j}>
                <h3>
                  <Flag id={id} />
                  Team {j + 1}
                </h3>
                <select
                  disabled={toss >= 0}
                  value={id}
                  onChange={(e) =>
                    choose(ids.map((v, i) => (i === j ? +e.target.value : v)))
                  }
                >
                  {teams.map((t, k) => (
                    <option value={k} key={t} disabled={k === ids[1 - j]}>
                      {t}
                    </option>
                  ))}
                </select>
                <details>
                  <summary>Playing XI & batting order</summary>
                  {xi[id].slice(0, 11).map((name, k) => (
                    <label key={k}>
                      {k + 1}
                      <select
                        value={name}
                        onChange={(e) => {
                          const next = [...xi[id]],
                            pos = next.indexOf(e.target.value);
                          next[pos] = name;
                          next[k] = e.target.value;
                          edit(xi.map((x, i) => (i === id ? next : x)));
                        }}
                      >
                        {xi[id].map((n) => (
                          <option key={n}>{n}</option>
                        ))}
                      </select>
                    </label>
                  ))}
                </details>
              </div>
            ))}
          </div>
          <div className="tabs my-6">
            {[
              ["T20", "ODI", "Test"],
              ["Balanced", "Green", "Flat"],
              ["Clear", "Overcast"],
            ].map((list, j) => (
              <label key={j}>
                {["Format", "Pitch", "Weather"][j]}{" "}
                <select
                  value={options[j]}
                  onChange={(e) =>
                    change(
                      options.map((x, i) => (i === j ? e.target.value : x)),
                    )
                  }
                >
                  {list.map((l) => (
                    <option key={l}>{l}</option>
                  ))}
                </select>
              </label>
            ))}
          </div>
          {toss < 0 ? (
            <Button onClick={() => flip(Math.round(Math.random()))}>
              Flip coin
            </Button>
          ) : (
            <div className="tabs">
              {teams[ids[toss]]} won the toss{" "}
              <Button onClick={() => bat(toss)}>Bat</Button>
              <Button onClick={() => bat(1 - toss)}>Bowl</Button>
            </div>
          )}
        </section>
      ) : (
        <>
          <section className="field panel">
            <div className="row">
              <h3>
                <Flag id={a} />
                {codes[a]} vs {codes[b]}
              </h3>
              Innings {s.inn + 1}
            </div>
            <h1 key={s.n}>
              {s.r}/{s.w}
            </h1>
            {overs(s.n)} overs ·{" "}
            {last && s.done
              ? "Target " + target + " · Final"
              : last
                ? "Target " +
                  target +
                  " · RRR " +
                  (
                    (Math.max(0, target - s.r) * 6) /
                    Math.max(1, limit - s.n)
                  ).toFixed(2)
                : "CRR " + ((s.r * 6) / Math.max(1, s.n)).toFixed(2)}
            {s.done && (
              <p>
                {codes[ids[0]]} {s.totals[0]} · {codes[ids[1]]} {s.totals[1]}
              </p>
            )}
            <div className="crease">
              {latest && <i key={s.history.length} />}
            </div>
            <h2
              key={latest?.line}
              className={
                s.done
                  ? "winner"
                  : latest?.event === "Wicket!"
                    ? "red"
                    : latest?.event === "Six!"
                      ? "six"
                      : latest?.event === "Four!"
                        ? "four"
                        : ""
              }
            >
              {latest?.event || "Ready"}
            </h2>
            {!s.done && (
              <p>
                {xi[a][s.pair[0]]}* & {xi[a][s.pair[1]]} · Bowling {bowler}
              </p>
            )}
            Partnership {s.r - (s.falls.at(-1) || 0)} · Fall of wickets{" "}
            {s.falls.join(", ") || "—"}
          </section>
          <div className="tabs my-5">
            <Button disabled={s.done} onClick={() => run(!running)}>
              {s.done
                ? "Full time"
                : running
                  ? "Pause"
                  : latest
                    ? "Resume"
                    : "Start"}
            </Button>
            <Button
              variant="outline"
              onClick={() => {
                run(false);
                set(initial);
                flip(-1);
                bat(-1);
              }}
            >
              Restart
            </Button>
            <select
              aria-label="Playback speed"
              value={speed}
              onChange={(e) => pace(+e.target.value)}
            >
              <option value={900}>1×</option>
              <option value={180}>5×</option>
              <option value={35}>25×</option>
            </select>
          </div>
          <div className="pair">
            <section className="panel">
              <h3>
                {codes[ids[0]]} win chance · {latest?.chance ?? 50}%
              </h3>
              <ResponsiveContainer width="100%" height={180}>
                <AreaChart data={s.history}>
                  <YAxis domain={[0, 100]} hide />
                  <Area
                    dataKey="chance"
                    stroke="#b6ff4a"
                    fill="#567933"
                    isAnimationActive={false}
                  />
                </AreaChart>
              </ResponsiveContainer>
            </section>
            <section className="panel commentary">
              <h3>Ball by ball</h3>
              {s.history
                .slice()
                .reverse()
                .map((x) => (
                  <p key={x.line}>{x.line}</p>
                ))}
            </section>
          </div>
        </>
      )}
    </>
  );
}
