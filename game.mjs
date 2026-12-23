export const buckets = ["0-5", "6-10", "11+"];
export function points(p, r) {
  return [10, 3, 0][
    Math.abs(buckets.indexOf(p) - (r < 6 ? 0 : r <= 10 ? 1 : 2))
  ];
}
const teams = [
  [
    "A. Roy",
    "V. Shah",
    "S. Rao",
    "R. Gill",
    "K. Patel",
    "M. Das",
    "A. Jain",
    "D. Singh",
    "N. Kumar",
    "P. Dev",
    "B. Raj",
  ],
  [
    "J. Gray",
    "T. King",
    "M. Reed",
    "S. Bell",
    "A. Green",
    "L. Day",
    "B. Lee",
    "O. Wood",
    "P. Holt",
    "H. Fox",
    "D. Hill",
  ],
];
export function deliver(prev = {}, outcome) {
  let {
    innings = 1,
    game = 1,
    legalBalls = 0,
    total = 0,
    wickets = 0,
    pair = [0, 1],
    target = null,
    seq = 0,
  } = prev;
  if (prev.end) {
    if (innings === 1) {
      innings = 2;
      target = total + 1;
    } else {
      game++;
      innings = 1;
      target = null;
    }
    legalBalls = total = wickets = 0;
    pair = [0, 1];
  }
  const batter = teams[innings - 1][pair[0]],
    over = Math.floor(legalBalls / 6) + 1,
    ball = (legalBalls % 6) + 1;
  const legal = !["Wd", "Nb"].includes(outcome),
    wicket = outcome === "W",
    runs = legal ? (wicket ? 0 : outcome) : 1;
  total += runs;
  if (legal) legalBalls++;
  if (wicket) pair = [++wickets + 1, pair[1]];
  else if (legal && runs % 2) pair = [pair[1], pair[0]];
  if (legal && legalBalls % 6 === 0) pair = [...pair].reverse();
  const end =
    wickets === 10 || legalBalls === 120 || (!!target && total >= target);
  const line =
    {
      W: "Out! The wicket falls.",
      Wd: "Wide, one extra.",
      Nb: "No ball, one extra.",
      0: "Dot ball.",
      4: "Four! Away to the boundary.",
      6: "Six! Over the rope.",
    }[outcome] || runs + " " + (runs === 1 ? "run." : "runs.");
  return {
    type: "ball",
    matchId: "demo",
    seq: seq + 1,
    game,
    innings,
    target,
    over,
    ball,
    batter,
    pair,
    legal,
    legalBalls,
    runs,
    outcome,
    wicket,
    total,
    wickets,
    end,
    runRate: (legalBalls ? (total * 6) / legalBalls : 0).toFixed(2),
    overRuns:
      (prev.over === over && prev.innings === innings ? prev.overRuns : 0) +
      runs,
    commentary: batter + " • " + line,
    time: Date.now(),
  };
}
export function upcoming(b) {
  if (b.end)
    return {
      game: b.game + Number(b.innings === 2),
      innings: 3 - b.innings,
      over: 1,
    };
  if (b.over === 20)
    return {
      game: b.game + Number(b.innings === 2),
      innings: 3 - b.innings,
      over: 1,
    };
  return { game: b.game, innings: b.innings, over: b.over + 1 };
}
