type Ball = ReturnType<typeof import("../../game.mjs").deliver> & {
  inningsBalls?: number;
};
type Runtime = {
  query: typeof import("../../database.mjs").query;
  current: () => Ball;
  history: (since: number) => Promise<Ball[]>;
  board: () => Promise<unknown[]>;
  broadcast: (event: object) => void;
  serialize: <T>(task: () => Promise<T>) => Promise<T>;
  tick: () => Promise<Ball>;
  ai: (instruction: string, input: unknown) => Promise<string>;
  scores: () => Promise<unknown>;
};
export function runtimeState() {
  const state = (process as NodeJS.Process & { krikbuzz?: Runtime }).krikbuzz;
  if (!state) throw Error("Start the application via npm run dev or npm start");
  return state;
}
export function query(sql: string, ...args: unknown[]) {
  return runtimeState().query(sql, ...args);
}
