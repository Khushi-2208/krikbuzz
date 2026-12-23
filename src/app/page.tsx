"use client";
import { useEffect, useState, useRef } from "react";
import {
  Activity,
  Send,
  Target,
  Trophy,
  MessagesSquare,
  Sparkles,
  Radio,
  UserRound,
  X,
} from "lucide-react";
import { upcoming } from "../../game.mjs";
type Ball = {
  game: number;
  innings: number;
  over: number;
  ball: number;
  legalBalls: number;
  seq: number;
  total: number;
  wickets: number;
  runRate: string;
  target: number;
  outcome: string | number;
  commentary: string;
  end: boolean;
};
type Message = { id: number; name: string; text: string };
type Rank = { id: number; name: string; points: number };
type Auth = { token: string; user: { name: string; id: number } };
const base = "/api/matches/demo/";
async function request(path: string, body?: object) {
  const session = JSON.parse(sessionStorage.getItem("auth") || "null");
  const response = await fetch(path.startsWith("/") ? path : base + path, {
    method: body ? "POST" : "GET",
    headers: {
      "Content-Type": "application/json",
      Authorization: "Bearer " + session?.token,
    },
    body: JSON.stringify(body),
  });
  const value = await response.json();
  if (!response.ok) {
    if (response.status === 401 && session) {
      sessionStorage.removeItem("auth");
      location.reload();
    }
    throw Error(value.error || "Request failed");
  }
  return value;
}
function merge<T extends { id: number }>(items: T[]) {
  return [...new Map(items.map((item) => [item.id, item])).values()]
    .sort((a, b) => a.id - b.id)
    .slice(-50);
}
function Chip({ value }: { value: Ball["outcome"] }) {
  return (
    <span className="chip" data-run={value}>
      {value}
    </span>
  );
}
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
function LiveScores() {
  const [data, setData] = useState<Scores>();
  useEffect(() => {
    let active = true;
    async function refresh() {
      try {
        const scores = await request("/api/scores");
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
export default function Home() {
  const [balls, setBalls] = useState<Ball[]>([]),
    [online, setOnline] = useState(false),
    [messages, setMessages] = useState<Message[]>([]),
    [board, setBoard] = useState<Rank[]>([]),
    [auth, setAuth] = useState<Auth | null>(null),
    [signup, setSignup] = useState(false),
    [error, setError] = useState(""),
    [answer, setAnswer] = useState(""),
    [pick, setPick] = useState(""),
    [tab, setTab] = useState("Fan chat"),
    [busy, setBusy] = useState(false);
  const dialog = useRef<HTMLDialogElement>(null),
    chat = useRef<HTMLDivElement>(null);
  useEffect(() => {
    let closed = false,
      socket: WebSocket | undefined,
      since = -1,
      timer: ReturnType<typeof setTimeout>;
    function retry() {
      if (!closed) {
        setOnline(false);
        timer = setTimeout(connect, 1500);
      }
    }
    async function connect() {
      try {
        setAuth(JSON.parse(sessionStorage.getItem("auth") || "null"));
        setPick(sessionStorage.getItem("pick") || "");
        if (since < 0)
          since = Math.max(
            0,
            (await request("/api/matches")).matches[0].last.seq - 160,
          );
        if (closed) return;
        socket = new WebSocket(
          (location.protocol === "https:" ? "wss://" : "ws://") +
            location.host +
            "/ws?matchId=demo&since=" +
            since,
        );
        socket.onopen = async () => {
          setOnline(true);
          try {
            const [data, ranks] = await Promise.all([
              request("chat"),
              request("leaderboard"),
            ]);
            setMessages((old) => merge([...data.messages, ...old]));
            setBoard(ranks.leaderboard);
          } catch {
            socket?.close();
          }
        };
        socket.onclose = retry;
        socket.onmessage = (e) => {
          if (closed) return;
          const item = JSON.parse(e.data);
          if (item.type === "ball" && item.seq > since) {
            since = item.seq;
            setBalls((old) => [...old.slice(-159), item]);
          }
          if (item.type === "commentary")
            setBalls((old) =>
              old.map((b) =>
                b.seq === item.seq ? { ...b, commentary: item.commentary } : b,
              ),
            );
          if (item.type === "chat")
            setMessages((old) => merge([...old, item.message]));
          if (item.type === "board") setBoard(item.rows);
        };
      } catch {
        retry();
      }
    }
    connect();
    return () => {
      closed = true;
      clearTimeout(timer);
      socket?.close();
    };
  }, []);
  useEffect(() => {
    if (chat.current) chat.current.scrollTop = chat.current.scrollHeight;
  }, [messages, tab]);
  const b = balls.at(-1);
  if (!b)
    return (
      <main>
        <LiveScores />
        <div role="status">Connecting to the demo…</div>
      </main>
    );
  const next = upcoming(b),
    key = [auth?.user.id, next.game, next.innings, next.over].join("-") + ":";
  const current = balls.filter(
    (x) => x.game === b.game && x.innings === b.innings,
  );
  const india = b.innings === 1;
  function login() {
    setError("");
    dialog.current?.showModal();
  }
  async function run(action: () => Promise<void>, publicAction = false) {
    if (!auth && !publicAction) return login();
    setBusy(true);
    setError("");
    try {
      await action();
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  }
  return (
    <>
      <header>
        <nav>
          <strong>
            <i />
            krikbuzz
          </strong>
          <span className="navlabel">
            <Radio size={17} /> Match centre
          </span>
          <button
            onClick={() => {
              if (auth) {
                sessionStorage.removeItem("auth");
                setAuth(null);
              } else login();
            }}
          >
            <UserRound size={16} />
            {auth ? auth.user.name + " · Sign out" : "Sign in"}
          </button>
        </nav>
      </header>
      <main>
        <LiveScores />
        <div className="heading">
          <h1>India vs Australia</h1>
          <small className={online ? "live" : ""} role="status">
            ● {online ? "SIMULATION" : "RECONNECTING"}
          </small>
        </div>
        <p>
          T20 • Demo match {b.game} &nbsp; / &nbsp; {india ? "1st" : "2nd"}{" "}
          innings
        </p>
        <div className="grid">
          <div>
            <section className="hero">
              <div className="team">
                <span className={india ? "india" : "aus"}>
                  {india ? "☸" : "✦ ⋆"}
                </span>
                {india ? "India" : "Australia"} <em>BAT</em>
              </div>
              <div className="score" aria-live="polite">
                {b.total}
                <span>/{b.wickets}</span>{" "}
                <small>
                  ({Math.floor(b.legalBalls / 6)}.{b.legalBalls % 6} ov)
                </small>
              </div>
              <div className="rate">
                Run rate <b>{b.runRate}</b> &nbsp;{" "}
                {india ? "vs Australia" : "Target " + b.target}
              </div>
              <div className="recent">
                <label>OVER {b.over}</label>
                {current
                  .filter((x) => x.over === b.over)
                  .map((x) => (
                    <Chip key={x.seq} value={x.outcome} />
                  ))}
              </div>
            </section>
            <section>
              <h2>
                <Activity />
                Ball by ball
              </h2>
              <div className="feed">
                {current
                  .slice()
                  .reverse()
                  .map((x) => (
                    <article key={x.seq}>
                      <small>
                        {x.over - 1}.{x.ball}
                      </small>
                      <Chip value={x.outcome} />
                      <div>{x.commentary}</div>
                      <b>
                        {x.total}/{x.wickets}
                      </b>
                    </article>
                  ))}
              </div>
            </section>
          </div>
          <aside>
            <section>
              <h2>
                <Target />
                Predict the over
              </h2>
              <div className="body">
                How many runs in over {next.over}
                {next.innings !== b.innings ? " of the next innings" : ""}?
                <div className="options">
                  {["0-5", "6-10", "11+"].map((bucket) => (
                    <button
                      key={bucket}
                      className={pick === key + bucket ? "selected" : ""}
                      disabled={busy || pick.startsWith(key) || !online}
                      onClick={() =>
                        run(async () => {
                          await request("predictions", { ...next, bucket });
                          setPick(key + bucket);
                          sessionStorage.setItem("pick", key + bucket);
                        })
                      }
                    >
                      {bucket}
                    </button>
                  ))}
                </div>
                <p>
                  {pick.startsWith(key)
                    ? "Prediction locked"
                    : "Exact +10 pts  •  Adjacent +3 pts"}
                </p>
              </div>
            </section>
            <section>
              <div className="tabs">
                {["Fan chat", "Leaderboard"].map((name, i) => (
                  <button
                    key={name}
                    aria-pressed={tab === name}
                    onClick={() => setTab(name)}
                  >
                    {i ? <Trophy /> : <MessagesSquare />}
                    {name}
                  </button>
                ))}
              </div>
              {tab === "Fan chat" ? (
                <>
                  <div className="chat" ref={chat} role="log">
                    {messages.length
                      ? messages.map((m) => (
                          <div key={m.id}>
                            <b>{m.name}</b> {m.text}
                          </div>
                        ))
                      : "Start the conversation about this innings."}
                  </div>
                  <form
                    onSubmit={(e) => {
                      e.preventDefault();
                      const form = e.currentTarget;
                      run(async () => {
                        await request("chat", {
                          text: new FormData(form).get("text"),
                        });
                        form.reset();
                      });
                    }}
                  >
                    <input
                      name="text"
                      required
                      maxLength={300}
                      aria-label="Message"
                      placeholder="Send a message…"
                    />
                    <button disabled={busy} aria-label="Send">
                      <Send />
                    </button>
                  </form>
                </>
              ) : (
                <div className="chat">
                  {board.length
                    ? board.map((r, i) => (
                        <div key={r.id}>
                          {i + 1}. {r.name} <b>{r.points} pts</b>
                        </div>
                      ))
                    : "Rankings appear after the over."}
                </div>
              )}
            </section>
            <section>
              <h2>
                <Sparkles />
                Ask the match
              </h2>
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  const question = new FormData(e.currentTarget).get(
                    "question",
                  );
                  run(async () =>
                    setAnswer((await request("ask", { question })).answer),
                  );
                }}
              >
                <input
                  required
                  name="question"
                  aria-label="Match question"
                  placeholder="Who is the top scorer?"
                />
                <button disabled={busy}>Ask</button>
              </form>
              <div role="status">
                {answer && <div className="body">{answer}</div>}
              </div>
            </section>
          </aside>
        </div>
        {error && (
          <button role="alert" className="error" onClick={() => setError("")}>
            {error} <X />
          </button>
        )}
        <dialog ref={dialog} onClose={() => setError("")}>
          <button
            className="close"
            aria-label="Close"
            onClick={() => dialog.current?.close()}
          >
            <X />
          </button>
          <h2>{signup ? "Create account" : "Sign in"}</h2>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              const data = Object.fromEntries(new FormData(e.currentTarget));
              run(async () => {
                const result = await request(
                  "/api/auth/" + (signup ? "signup" : "login"),
                  data,
                );
                sessionStorage.setItem("auth", JSON.stringify(result));
                setAuth(result);
                dialog.current?.close();
              }, true);
            }}
          >
            {signup && (
              <input
                required
                name="name"
                placeholder="Display name"
                aria-label="Display name"
                maxLength={30}
              />
            )}
            <input
              required
              name="email"
              type="email"
              placeholder="Email"
              aria-label="Email"
            />
            <input
              required
              name="password"
              type="password"
              minLength={6}
              placeholder="Password"
              aria-label="Password"
            />
            {error && <div role="alert">{error}</div>}
            <button disabled={busy}>{signup ? "Sign up" : "Sign in"}</button>
            <button
              type="button"
              onClick={() => {
                setSignup(!signup);
                setError("");
              }}
            >
              {signup ? "Already registered? Sign in" : "New fan? Sign up"}
            </button>
          </form>
        </dialog>
      </main>
    </>
  );
}
