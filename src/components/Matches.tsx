import { useEffect, useState } from "react";
import { motion, animate } from "framer-motion";
import { ArrowUpRight, Radio, ChevronRight, MapPin } from "lucide-react";
export const teams = [
  "India",
  "Australia",
  "England",
  "South Africa",
  "Pakistan",
  "New Zealand",
];
export const codes = ["IND", "AUS", "ENG", "SA", "PAK", "NZ"];
export const squads = [
  "Gill Kohli Sharma Jaiswal Pant Pandya Jadeja Axar Kuldeep Shami Bumrah Rahul",
  "Head Marsh Smith Inglis Maxwell Green Carey Cummins Starc Zampa Hazlewood Warner",
  "Salt Buttler Root Brook Duckett Stokes Curran Woakes Archer Rashid Wood Bairstow",
  "Markram DeKock Bavuma Klaasen Miller Stubbs Jansen Maharaj Rabada Ngidi Nortje Hendricks",
  "Rizwan Babar Ayub Salman Shakeel Fakhar Shadab Nawaz Afridi Naseem Rauf Iftikhar",
  "Conway Allen Williamson Mitchell Ravindra Phillips Latham Santner Henry Ferguson Boult Young",
].map((s) => s.split(" "));
export const matches = [
  {
    a: 0,
    b: 1,
    title: "2nd T20I · Australia tour of India",
    venue: "Wankhede Stadium, Mumbai",
    r: 168,
    w: 3,
    n: 92,
    target: 203,
  },
  {
    a: 2,
    b: 3,
    title: "1st ODI · South Africa tour of England",
    venue: "Lord’s, London",
    r: 245,
    w: 5,
    n: 241,
    target: 302,
  },
  {
    a: 4,
    b: 5,
    title: "3rd T20I · New Zealand tour of Pakistan",
    venue: "Gaddafi Stadium, Lahore",
    r: 112,
    w: 2,
    n: 74,
    target: 179,
  },
  {
    a: 0,
    b: 2,
    title: "1st T20I · Tomorrow, 19:00 IST",
    venue: "Eden Gardens, Kolkata",
    r: 0,
    w: 0,
    n: 0,
    target: 0,
  },
  {
    a: 1,
    b: 5,
    title: "2nd T20I · Friday, 13:30 IST",
    venue: "Melbourne Cricket Ground",
    r: 0,
    w: 0,
    n: 0,
    target: 0,
  },
  {
    a: 3,
    b: 4,
    title: "1st T20I · Pakistan tour of South Africa",
    venue: "Newlands, Cape Town",
    r: 181,
    w: 4,
    n: 117,
    target: 181,
  },
];
export function Flag({ id }: { id: number }) {
  return (
    <span
      className="flag"
      style={{
        backgroundImage:
          "url(/" + ["in", "au", "gb-eng", "za", "pk", "nz"][id] + ".svg)",
      }}
    />
  );
}
export const overs = (n: number) => Math.floor(n / 6) + "." + (n % 6);
export function ScoreCounter({ n }: { n: number }) {
  const [v, set] = useState(0);
  useEffect(() => {
    const c = animate(0, n, {
      duration: 0.65,
      onUpdate: (x) => set(Math.round(x)),
    });
    return () => c.stop();
  }, [n]);
  return <strong>{v}</strong>;
}
export function fixture(i: number, t: number) {
  const m = matches[i],
    limit = i === 1 ? 300 : 120,
    balls = [1, 0, 4, 2, 1, 6, 0, 1, 2, 0, 4, 1];
  const recent = Array.from({ length: 6 }, (_, j) => balls[(j + t + i) % 12]);
  const r =
      m.r +
      Array.from({ length: t }, (_, j) => balls[(6 + j + i) % 12]).reduce(
        (a, b) => a + b,
        0,
      ),
    n = m.n + t;
  return { ...m, limit, r, n, recent, need: m.target - r, left: limit - n };
}
export function MatchTicker({ tick }: { tick: number }) {
  return (
    <div className="strip">
      <div className="wrap flex items-center">
        <a className="live" href="#matches">
          <Radio size={20} /> LIVE DEMO
        </a>
        <div className="tape">
          {matches.slice(0, 3).map((m, i) => {
            const { r, n } = fixture(i, tick);
            return (
              <a key={i} href={"#match" + i}>
                <Flag id={m.a} />
                {codes[m.a]}{" "}
                <b>
                  {r}/{m.w}
                </b>
                <small>({overs(n)})</small>
                <small>vs</small>
                <Flag id={m.b} />
                {codes[m.b]} <b>{m.target - 1}/7</b>
              </a>
            );
          })}
        </div>
        <a href="#matches" aria-label="All matches">
          <ChevronRight />
        </a>
      </div>
    </div>
  );
}
type Props = { i: number; tick: number; full?: boolean };
export function LiveScoreboard({ i, tick, full }: Props) {
  const { a, b, r, n, w, target, limit, left, need, recent } = fixture(
    i,
    i < 3 ? tick : 0,
  );
  return (
    <>
      {[a, b].map((id, j) => (
        <div className="teamline" key={id}>
          <Flag id={id} />
          {teams[id]}
          {target > 0 && (
            <>
              <strong key={j ? 0 : r}>
                {j ? target - 1 : r}/{j ? 7 : w}
              </strong>
              <small>({j ? limit / 6 : overs(n)})</small>
            </>
          )}
        </div>
      ))}
      {target > 0 && (
        <>
          <progress max={limit} value={n} />
          <p>
            {need > 0
              ? codes[a] + " need " + need + " runs from " + left + " balls"
              : teams[a] + " won by " + (10 - w) + " wickets"}
          </p>
          {full && (
            <>
              <div className="row">
                CRR {((6 * r) / n).toFixed(2)}{" "}
                {need > 0 && " · RRR " + ((6 * need) / left).toFixed(2)}
                <div className="balls">
                  {recent.map((v, k) => (
                    <span data-v={v} key={k}>
                      {v}
                    </span>
                  ))}
                </div>
              </div>
              <p>
                Batting · {squads[a][0]} & {squads[a][1]}
                <br />
                Bowling · {squads[b][10]}
              </p>
              {i < 3 && (
                <>
                  <div className="row">
                    Win probability · {codes[a]} {probability(i, tick)}%{" "}
                    <span>
                      {codes[b]} {100 - probability(i, tick)}%
                    </span>
                  </div>
                  <progress value={probability(i, tick)} max="100" />
                  <p>
                    {overs(n)} · {squads[b][10]} to {squads[a][0]} —{" "}
                    {
                      [
                        "Dot ball",
                        "Quick single",
                        "Two through cover",
                        "",
                        "Four through the gap",
                        "",
                        "Six over long-on",
                      ][recent[5]]
                    }
                    .
                  </p>
                </>
              )}
            </>
          )}
        </>
      )}
    </>
  );
}
export function probability(i: number, t: number) {
  const m = fixture(i, t);
  return Math.min(
    99,
    Math.max(
      1,
      Math.round(50 + (m.r / m.n - m.need / m.left) * 40 + (5 - m.w) * 4),
    ),
  );
}
export function MatchCard({ i, tick, full }: Props) {
  const m = matches[i];
  return (
    <motion.article
      whileHover={{ y: -3, rotateX: 1 }}
      className={"panel match m" + i}
    >
      <div className="row">
        <small>{m.title}</small>
        {i < 3 ? (
          <span className="live">
            <i />
            LIVE
          </span>
        ) : (
          <small>{i === 5 ? "Final" : "Upcoming"}</small>
        )}
      </div>
      <LiveScoreboard i={i} tick={tick} full={full} />
      <div className="row rule">
        <small>
          <MapPin size={14} />
          {m.venue}
        </small>
        <a href={full ? "#chat" + i : "#match" + i}>
          {full ? "Fan room" : "View match"}
          <ArrowUpRight size={16} />
        </a>
      </div>
    </motion.article>
  );
}
export function FeaturedMatch(props: Props) {
  return (
    <div className="featured">
      <MatchCard {...props} full />
    </div>
  );
}
