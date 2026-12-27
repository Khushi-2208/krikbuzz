import { useEffect, useState } from "react";
import { motion, useScroll, useTransform } from "framer-motion";
import {
  ArrowRight,
  ArrowUpRight,
  Gamepad2,
  Radio,
  Menu,
  X,
  Search,
  Bell,
  Settings,
  ChartNoAxesCombined,
  LayoutDashboard,
  Users,
  Sparkles,
  UserRound,
  ChevronRight,
  House,
} from "lucide-react";
import * as Dialog from "@radix-ui/react-dialog";
import {
  MatchCard,
  MatchTicker,
  FeaturedMatch,
  ScoreCounter,
  matches,
  teams,
  codes,
  squads,
} from "./Matches";
import { LiveScores } from "./LiveScores";
import { PredictionCard, PlayerStats } from "./Stats";
import SimulationArena from "./Arena";
import CricketChat from "./Chat";
import type { Auth } from "@/lib/client";
const links = [
  "Home",
  "Live Matches",
  "Simulation",
  "Predictions",
  "Community",
  "Statistics",
  "Dashboard",
  "Profile",
  "Settings",
  "Shared match room",
];
const paths = [
  "home",
  "matches",
  "arena",
  "predictions",
  "community",
  "stats",
  "dashboard",
  "profile",
  "settings",
  "room",
];
const icons = [
  House,
  Radio,
  Gamepad2,
  Sparkles,
  Users,
  ChartNoAxesCombined,
  LayoutDashboard,
  UserRound,
  Settings,
  Radio,
];
type Props = { page: string; auth?: Auth | null; logout: () => void };
function Logo() {
  return (
    <a href="#home" className="logo">
      <svg viewBox="0 0 48 40" width="44" fill="currentColor" aria-hidden>
        <path d="M10 2H22L12 38H0ZM25 2H32L21 14ZM35 2H48L27 20L39 38H24L15 21Z" />
      </svg>
      krikbuzz
    </a>
  );
}
function Sidebar({ page, close }: { page: string; close?: () => void }) {
  return (
    <div className="side">
      {[6, 1, 2, 3, 4, 5, 7, 8, 9].map((i) => {
        const Icon = icons[i];
        return (
          <a
            onClick={close}
            key={i}
            className={page === paths[i] ? "active" : ""}
            href={"#" + paths[i]}
          >
            <Icon size={18} />
            {i === 6 ? "Overview" : links[i]}
          </a>
        );
      })}
    </div>
  );
}
function Navbar({ page, auth }: Props) {
  const [modal, set] = useState(""),
    [q, query] = useState("");
  const results = [
    ...links.map((l, i) => [l, paths[i]]),
    ...matches.map((m, i) => [
      teams[m.a] + " vs " + teams[m.b] + " · " + m.title,
      "match" + i,
    ]),
    ...squads.flatMap((s, i) =>
      s.map((n) => [n + " · " + teams[i], "stats-" + n]),
    ),
  ].filter(([l]) => l.toLowerCase().includes(q.toLowerCase()));
  return (
    <>
      <header className="top">
        <nav className="wrap">
          <Logo />
          <div className="links">
            {paths.slice(0, 6).map((path, i) => (
              <a
                className={page === path ? "active" : ""}
                key={path}
                href={"#" + path}
              >
                {links[i]}
                {i === 1 && <i />}
                {page === path && <motion.span layoutId="underline" />}
              </a>
            ))}
          </div>
          <div className="actions">
            <button aria-label="Search" onClick={() => set("Search")}>
              <Search size={20} />
            </button>
            {page !== "home" && (
              <button
                aria-label="Notifications"
                onClick={() => set("Notifications")}
              >
                <Bell size={19} />
              </button>
            )}
            {auth ? (
              <a className="avatar" href="#profile">
                {auth.user.name[0]}
              </a>
            ) : (
              <a className="login" href="#login">
                Log in
              </a>
            )}
            <a className="btn compact" href="#dashboard">
              Dashboard <ArrowUpRight size={17} />
            </a>
            <button
              className="burger"
              aria-label="Menu"
              onClick={() => set("Menu")}
            >
              <Menu />
            </button>
          </div>
        </nav>
      </header>
      <Dialog.Root open={!!modal} onOpenChange={() => set("")}>
        <Dialog.Portal>
          <Dialog.Overlay className="overlay" />
          <Dialog.Content className="modal panel" aria-describedby={undefined}>
            <div className="row">
              <Dialog.Title>{modal}</Dialog.Title>
              <Dialog.Close>
                <X />
              </Dialog.Close>
            </div>
            {modal === "Menu" ? (
              <Sidebar page={page} close={() => set("")} />
            ) : modal === "Search" ? (
              <>
                <input
                  placeholder="Search teams, players or pages"
                  value={q}
                  onChange={(e) => query(e.target.value)}
                />
                {!results.length && <p>No results</p>}
                {results.slice(0, 15).map(([l, p]) => (
                  <a
                    className="rule"
                    key={l}
                    href={"#" + p}
                    onClick={() => set("")}
                  >
                    {l}
                  </a>
                ))}
              </>
            ) : (
              <>
                <p>Demo match alerts</p>
                {matches.slice(0, 3).map((m, i) => (
                  <a
                    className="rule"
                    key={i}
                    href={"#match" + i}
                    onClick={() => set("")}
                  >
                    {teams[m.a]} chasing {m.target} against {teams[m.b]}
                  </a>
                ))}
              </>
            )}
          </Dialog.Content>
        </Dialog.Portal>
      </Dialog.Root>
      <div className="bottom">
        {[0, 1, 2, 4, 6].map((i) => {
          const I = icons[i];
          return (
            <a
              className={page === paths[i] ? "active" : ""}
              href={"#" + paths[i]}
              key={i}
            >
              <I size={18} />
              {links[i].split(" ")[0]}
            </a>
          );
        })}
      </div>
    </>
  );
}
function Hero() {
  const { scrollY } = useScroll(),
    y = useTransform(scrollY, [0, 750], [0, 85]);
  return (
    <section className="hero">
      <motion.div style={{ y }} className="photo" />
      <div className="orb" />
      <motion.div
        className="wrap"
        initial={{ opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.55 }}
      >
        <div className="eyebrow">
          <em /> THE ULTIMATE CRICKET EXPERIENCE
        </div>
        <h1>
          Beyond the
          <br />
          <span>boundaries.</span>
        </h1>
        <p>
          Experience every run, every wicket, every prediction.
          <br />
          Your ultimate cricket universe starts here.
        </p>
        <div className="flex gap-3 flex-wrap">
          <a className="btn" href="#matches">
            <Radio size={20} />
            Explore live matches
          </a>
          <a className="btn glass" href="#arena">
            <Gamepad2 size={21} />
            Enter the arena
          </a>
        </div>
      </motion.div>
    </section>
  );
}
function Section({
  title,
  link,
  children,
}: {
  title: string;
  link?: string;
  children: React.ReactNode;
}) {
  return (
    <motion.section
      initial={{ y: 16 }}
      whileInView={{ y: 0 }}
      viewport={{ once: true }}
      className="block"
    >
      <div className="row heading">
        <h2>
          <em />
          {title}
        </h2>
        {link && (
          <a href={"#" + link}>
            View all <ArrowRight size={17} />
          </a>
        )}
      </div>
      {children}
    </motion.section>
  );
}
export default function Platform(props: Props) {
  const { page, auth, logout } = props,
    home = page === "home",
    dash = page === "dashboard",
    id = Number(page.match(/\d$/)?.[0] || 0) % 6;
  const [filter, set] = useState(0),
    [tick, update] = useState(0),
    [pause, stop] = useState(false);
  useEffect(() => {
    const timer = setInterval(() => {
      if (!pause) update((t) => Math.min(t + 1, 15));
    }, 14000);
    return () => clearInterval(timer);
  }, [pause]);
  const cards = (ids: number[], full = false) => (
    <div className={"gridcards " + (home ? "slider" : "")}>
      {ids.map((i) => (
        <MatchCard key={i} i={i} tick={tick} full={full} />
      ))}
    </div>
  );
  const chat = <CricketChat key={id} id={id} auth={auth} />;
  return (
    <>
      <Navbar {...props} />
      <motion.main
        key={page}
        initial={{ opacity: 0.7 }}
        animate={{ opacity: 1 }}
      >
        {home && (
          <>
            <Hero />
            <MatchTicker tick={tick} />
          </>
        )}
        <div className={"wrap " + (home ? "" : "workspace")}>
          {!home && (
            <aside>
              <Sidebar page={page} />
            </aside>
          )}
          <div className="content">
            {dash && (
              <>
                <h2>Good evening, cricket fan!</h2>
                <p>Stay connected with every moment of the game.</p>
                <div
                  className="metrics"
                  aria-label="Demo fixtures and fan rooms"
                >
                  {["Live matches", "Upcoming", "Completed", "Fan rooms"].map(
                    (l, i) => (
                      <a
                        key={l}
                        href={i === 3 ? "#community" : "#matches"}
                        onClick={() => set((i + 1) % 4)}
                      >
                        <ScoreCounter n={[3, 2, 1, 6][i]} />
                        {l}
                      </a>
                    ),
                  )}
                </div>
                <LiveScores compact />
                <Section title="Featured match · Demo" link="matches">
                  <div className="pair">
                    <FeaturedMatch i={0} tick={tick} />
                    {chat}
                  </div>
                </Section>
              </>
            )}
            {(home || dash) && (
              <>
                <Section title="Live matches" link="matches">
                  {cards([0, 1, 2])}
                  <small className="note">
                    Simulated scores · Sample fixtures
                  </small>
                </Section>
                <Section title="Upcoming matches" link="matches">
                  {cards([3, 4])}
                </Section>
              </>
            )}
            {page === "matches" && (
              <>
                <h2>Match centre</h2>
                <LiveScores />
                <Section title="Demo fixtures">
                  <div className="tabs">
                    {["All", "Live", "Upcoming", "Completed"].map((l, i) => (
                      <button
                        key={l}
                        className={filter === i ? "selected" : ""}
                        onClick={() => set(i)}
                      >
                        {l}
                      </button>
                    ))}
                  </div>
                  {cards(
                    [[0, 1, 2, 3, 4, 5], [0, 1, 2], [3, 4], [5]][filter],
                    true,
                  )}
                </Section>
              </>
            )}
            {page.startsWith("match") && page !== "matches" && (
              <>
                <h2>Match details</h2>
                <p>
                  Simulation · {codes[matches[id].a]} vs {codes[matches[id].b]}
                </p>
                <FeaturedMatch i={id} tick={tick} />
                {id < 3 && <PredictionCard i={id} tick={tick} />}
              </>
            )}
            {home && (
              <Section title="Simulation arena">
                <div className="promo panel">
                  <h2>Your XI. Your rules.</h2>
                  <p>
                    Pick your side, call the toss and play it out ball by ball.
                  </p>
                  <a className="btn" href="#arena">
                    Enter the arena <ChevronRight />
                  </a>
                </div>
              </Section>
            )}
            {page === "arena" && <SimulationArena />}
            {(home || page === "predictions" || dash) && (
              <Section
                title="AI predictions"
                link={home ? "predictions" : undefined}
              >
                <div className="gridcards">
                  {(home || dash ? [0] : [0, 1, 2]).map((i) => (
                    <PredictionCard key={i} i={i} tick={tick} />
                  ))}
                </div>
              </Section>
            )}
            {(home || page.startsWith("stats")) && (
              <Section
                title="Player & team statistics"
                link={home ? "stats" : undefined}
              >
                <PlayerStats player={page.split("-")[1]} />
              </Section>
            )}
            {(home || page === "community" || page.startsWith("chat")) && (
              <Section
                title="Cricket community"
                link={home ? "community" : undefined}
              >
                {chat}
                <a className="rule" href="#room">
                  Shared simulator, over predictions & leaderboard{" "}
                  <ArrowRight />
                </a>
              </Section>
            )}
            {page === "profile" && (
              <section className="panel">
                <h2>{auth?.user.name || "Guest profile"}</h2>
                <p>
                  {auth?.user.role ||
                    "Join the fan community to chat and compete."}
                </p>
                {auth ? (
                  <button className="btn" onClick={logout}>
                    Log out
                  </button>
                ) : (
                  <>
                    <a href="#login" className="btn">
                      Log in
                    </a>{" "}
                    <a href="#signup">Create account</a>
                  </>
                )}
              </section>
            )}
            {page === "settings" && (
              <section className="panel">
                <h2>Settings</h2>
                <label>
                  <input
                    type="checkbox"
                    checked={pause}
                    onChange={(e) => stop(e.target.checked)}
                  />{" "}
                  Pause demo score updates
                </label>
                <button className="rule" onClick={() => update(0)}>
                  Reset demo scores
                </button>
              </section>
            )}
          </div>
        </div>
      </motion.main>
      <footer className="wrap">
        <Logo />
        <a href="#matches">Live matches</a>
        <a href="#community">Community</a>
        <a href="#settings">Settings</a>
        <a href="https://www.instagram.com/icc/">ICC Instagram ↗</a>
        <a href="https://www.youtube.com/@ICC">ICC YouTube ↗</a>
      </footer>
    </>
  );
}
