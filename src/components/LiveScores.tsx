"use client";
import { useState, useEffect } from "react";
import { Radio } from "lucide-react";
type Scores = {
  status: string;
  updated?: number;
  matches: {
    id: string;
    name: string;
    status: string;
    score: { inning: string; r: number; w: number; o: number }[];
  }[];
};
export function LiveScores() {
  const [data, setData] = useState<Scores>();
  useEffect(() => {
    let active = true;
    async function refresh() {
      try {
        const res = await fetch("/api/scores");
        if (!res.ok) throw Error();
        const scores = await res.json();
        if (active) setData(scores);
      } catch {
        if (active)
          setData((old) => ({
            ...old,
            matches: old?.matches || [],
            status: "unavailable",
          }));
      }
    }
    refresh();
    const timer = setInterval(refresh, 30000);
    return () => {
      active = false;
      clearInterval(timer);
    };
  }, []);
  return (
    <section className="real">
      <h2>
        <Radio />
        Live cricket{" "}
        <small>
          {data?.updated
            ? "Updated " + new Date(data.updated).toLocaleTimeString()
            : "CricketData"}
        </small>
      </h2>
      {!data ? (
        <div className="body">Checking for matches…</div>
      ) : (
        <>
          {data.status === "disabled" ? (
            <div className="body">
              Set CRICKET_API_KEY in .env.local to connect real scores.
            </div>
          ) : data.status === "unavailable" ? (
            <div className="body" role="alert">
              Scores unavailable. Check your CricketData key and quota. Any
              scores shown are from the last successful update.
            </div>
          ) : !data.matches.length ? (
            <div className="body">No matches in progress on CricketData.</div>
          ) : null}
          {data.matches.length > 0 && (
            <div className="cards">
              {data.matches.map((m) => (
                <div key={m.id}>
                  <b>{m.name}</b>
                  {m.score.map((x, i) => (
                    <div key={i}>
                      {x.inning}{" "}
                      <strong>
                        {x.r}/{x.w} ({x.o} ov)
                      </strong>
                    </div>
                  ))}
                  <p>{m.status}</p>
                </div>
              ))}
            </div>
          )}
        </>
      )}
    </section>
  );
}
