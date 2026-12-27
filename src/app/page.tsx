"use client";
import { useEffect, useState, useRef } from "react";
import {
  Activity,
  ArrowRight,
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
import { AdminControls } from "@/components/AdminControls";
import AnimatedLoader from "./loading";
import Platform from "@/components/Platform";
import { LiveScores } from "@/components/LiveScores";
import { type Auth, request, storedToken } from "@/lib/client";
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
export default function Home() {
  const [auth, setAuth] = useState<Auth | null | undefined>(null),
    [page, setPage] = useState("home"),
    [busy, setBusy] = useState(false),
    [error, setError] = useState("");
  async function run(action: () => Promise<void>) {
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

  const destination = useRef("dashboard");
  useEffect(() => {
    let version = 0;
    let expiry: ReturnType<typeof setTimeout>;
    async function sync() {
      const check = ++version;
      clearTimeout(expiry);
      const path = location.hash.slice(1);
      const next =
        /^(home|dashboard|community|chat[0-5]|match[0-5]|matches|arena|stats(-[a-zA-Z]+)?|predictions|settings|profile|login|signup|room)$/.test(
          path,
        )
          ? path
          : "home";
      const form = next === "login" || next === "signup";
      const gated = !form && next !== "home";
      if (gated) destination.current = next;
      if (next === "home") destination.current = "dashboard";
      const token = storedToken();
      if (token) {
        try {
          const { user, remainingMs } = await request("/api/auth/session");
          if (check !== version || token !== storedToken()) return;
          if (user && remainingMs > 0) {
            setAuth({ user, token });
            setPage(form ? destination.current : next);
            if (form) history.replaceState(null, "", "#" + destination.current);
            expiry = setTimeout(() => {
              if (token === storedToken()) sessionStorage.removeItem("auth");
              void sync();
            }, remainingMs);
            return;
          }
          sessionStorage.removeItem("auth");
        } catch {
          if (check !== version) return;
          setError("Could not verify your session. Please sign in again.");
        }
      }
      setAuth(null);
      if (gated) history.replaceState(null, "", "#login");
      setPage(gated ? "login" : next);
    }
    function navigate() {
      window.scrollTo(0, 0);
      setError("");
      void sync();
    }
    navigate();
    window.addEventListener("hashchange", navigate);
    window.addEventListener("focus", sync);
    window.addEventListener("pageshow", sync);
    return () => {
      ++version;
      clearTimeout(expiry);
      window.removeEventListener("hashchange", navigate);
      window.removeEventListener("focus", sync);
      window.removeEventListener("pageshow", sync);
    };
  }, []);
  function logout() {
    const token = storedToken();
    sessionStorage.removeItem("auth");
    setAuth(null);
    setPage("home");
    location.hash = "home";
    if (token)
      void fetch("/api/auth/session", {
        method: "DELETE",
        headers: { Authorization: "Bearer " + token },
        keepalive: true,
      }).catch(() => setError("Server sign-out failed."));
  }
  const signup = page === "signup";
  if (!signup && page !== "login") {
    if (page !== "home" && !auth) return <AnimatedLoader />;
    if (page === "room" && auth)
      return (
        <div className="legacy">
          <a href="#dashboard">← Dashboard</a>
          <Centre auth={auth} signOut={logout} />
        </div>
      );
    return <Platform page={page} auth={auth} logout={logout} />;
  }
  return (
    <div className="ground">
      <a href="#home">← Back to home</a>
      <nav>
        <strong>
          <i />
          krikbuzz
        </strong>
      </nav>
      <main className="gate">
        <div className="pitch">
          <div className="kicker">
            <Radio size={18} /> CRICKET MATCH CENTRE
          </div>
          <h1>
            Every ball.
            <br />
            <span>Every roar.</span>
          </h1>
          <p>
            Follow live scores, predict the next over and join the fan chat.
          </p>
        </div>
        <section key={page} className="access">
          <h2>{signup ? "Create account" : "Welcome back"}</h2>
          <p>
            {signup
              ? "Join the Krikbuzz fan community."
              : "Sign in to access your cricket dashboard."}
          </p>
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

                location.replace("#" + destination.current);
              });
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
              autoComplete="email"
              placeholder="Email address"
              aria-label="Email"
            />
            <input
              required
              name="password"
              type="password"
              autoComplete={signup ? "new-password" : "current-password"}
              minLength={6}
              placeholder="Password"
              aria-label="Password"
            />
            {error && <div role="alert">{error}</div>}
            <button disabled={busy}>
              {busy ? "Please wait..." : signup ? "Create account" : "Sign in"}{" "}
              <ArrowRight size={18} />
            </button>
            <button
              disabled={busy}
              type="button"
              onClick={() => {
                location.hash = signup ? "login" : "signup";
                setError("");
              }}
            >
              {signup ? "Already registered? Sign in" : "New fan? Sign up"}
            </button>
          </form>
        </section>
      </main>
    </div>
  );
}
function Centre({ auth, signOut }: { auth: Auth; signOut: () => void }) {
  async function run(action: () => Promise<void>) {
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

  const [balls, setBalls] = useState<Ball[]>([]),
    [online, setOnline] = useState(false),
    [messages, setMessages] = useState<Message[]>([]),
    [board, setBoard] = useState<Rank[]>([]),
    [error, setError] = useState(""),
    [answer, setAnswer] = useState(""),
    [pick, setPick] = useState(""),
    [tab, setTab] = useState("Fan chat"),
    [busy, setBusy] = useState(false);
  const chat = useRef<HTMLDivElement>(null);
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
        setPick(sessionStorage.getItem("pick") || "");
        if (closed) return;
        socket = new WebSocket(
          (location.protocol === "https:" ? "wss://" : "ws://") +
            location.host +
            "/ws?matchId=demo&since=" +
            (since < 0 ? "recent" : since),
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
          if (item.type === "history") {
            since = item.balls.at(-1)?.seq ?? 0;
            setBalls(item.balls);
            return;
          }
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
      <>
        <header>
          <nav>
            <strong>
              <i />
              krikbuzz
            </strong>
            <button onClick={signOut}>Sign out</button>
          </nav>
        </header>
        <main>
          <LiveScores />
          <div className="waiting" role="status">
            <i /> Connecting to the simulation...
          </div>
        </main>
      </>
    );
  const next = upcoming(b),
    key = [auth?.user.id, next.game, next.innings, next.over].join("-") + ":";
  const current = balls.filter(
    (x) => x.game === b.game && x.innings === b.innings,
  );
  const india = b.innings === 1;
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
          <button onClick={signOut}>
            <UserRound size={16} />
            {auth.user.name} / Sign out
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
              <div key={b.seq} className="score" aria-live="polite">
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
              <progress
                aria-label="Innings progress"
                max={120}
                value={b.legalBalls}
              />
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
            {auth?.user.role === "admin" && (
              <AdminControls
                online={online}
                send={async () => (await request("simulate", {})).seq}
              />
            )}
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
      </main>
    </>
  );
}
