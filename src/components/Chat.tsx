import { useState, useEffect, useRef } from "react";
import { request, type Auth } from "@/lib/client";
import { matches, codes } from "./Matches";
import { Send } from "lucide-react";
import { Button } from "./ui/button";
type Feed = {
  online: number;
  topics: { room: number; n: number }[];
  messages: {
    id: number;
    name: string;
    time: number;
    text: string;
    likes: number;
  }[];
  votes: { choice: number; n: number }[];
};
export default function CricketChat({
  id,
  auth,
}: {
  id: number;
  auth?: Auth | null;
}) {
  const [feed, set] = useState<Feed>({
      online: 0,
      topics: [],
      messages: [],
      votes: [],
    }),
    [status, notify] = useState(""),
    [online, connect] = useState(false);
  const log = useRef<HTMLDivElement>(null),
    path = "chat?room=" + id,
    m = matches[id];
  useEffect(() => {
    let active = true;
    async function poll() {
      try {
        const result = await request(path);
        if (active) {
          set(result);
          connect(true);
        }
      } catch {
        if (active) connect(false);
      }
    }
    poll();
    const timer = setInterval(poll, 2500);
    return () => {
      active = false;
      clearInterval(timer);
    };
  }, [path]);
  const last = feed.messages.at(-1)?.id;
  useEffect(() => {
    if (log.current) log.current.scrollTop = log.current.scrollHeight;
  }, [last]);
  async function post(data: object) {
    if (!auth) {
      notify("Log in to vote or react.");
      return;
    }
    try {
      await request(path, data);
      set(await request(path));
      notify(
        "choice" in data ? "Vote saved" : "mid" in data ? "Reaction saved" : "",
      );
      return true;
    } catch (e) {
      notify((e as Error).message);
    }
  }
  return (
    <section className="panel fan">
      <div className="row">
        <select
          aria-label="Match room"
          value={id}
          onChange={(e) => (location.hash = "chat" + e.target.value)}
        >
          {matches.map(({ a, b }, i) => (
            <option key={i} value={i}>
              {codes[a]} vs {codes[b]}
            </option>
          ))}
        </select>
        <small>{online ? "● " + feed.online + " online" : "Connecting…"}</small>
      </div>
      {feed.topics.length > 0 && (
        <small className="rule">
          Trending{" "}
          {feed.topics.map((t) => (
            <a key={t.room} href={"#chat" + t.room}>
              #{codes[matches[t.room].a]}v{codes[matches[t.room].b]} ({t.n})
            </a>
          ))}
        </small>
      )}
      <p>
        Fan poll · Who wins? #{codes[m.a]}v{codes[m.b]}
      </p>
      <div className="tabs">
        {[m.a, m.b].map((t, j) => (
          <button key={t} onClick={() => post({ choice: j })}>
            {codes[t]} · {feed.votes.find((v) => v.choice === j)?.n || 0}
          </button>
        ))}
      </div>
      <div role="log" ref={log}>
        {!last && (
          <p>Open the discussion. Who’s your pick for player of the match?</p>
        )}
        {feed.messages.map((x) => (
          <div className="message" key={x.id}>
            <span className="avatar">{x.name[0]}</span>
            <div>
              <b>{x.name}</b>{" "}
              <small>{new Date(x.time).toLocaleTimeString()}</small>
              <br />
              {x.text}
            </div>
            <button onClick={() => post({ mid: x.id })}>🔥 {x.likes}</button>
          </div>
        ))}
      </div>
      {status && <small role="status">{status}</small>}
      {auth ? (
        <form
          className="flex gap-2"
          onSubmit={async (e) => {
            e.preventDefault();
            const f = e.currentTarget;
            if (await post({ text: new FormData(f).get("text") })) f.reset();
          }}
        >
          <input
            required
            maxLength={300}
            name="text"
            placeholder="Message the room"
          />
          <Button size="icon" aria-label="Send">
            <Send size={18} />
          </Button>
        </form>
      ) : (
        <a className="btn" href="#login">
          Log in to chat
        </a>
      )}
    </section>
  );
}
