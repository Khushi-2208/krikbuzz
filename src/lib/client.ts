export type Auth = {
  token: string;
  user: { name: string; id: number; role: "admin" | "fan" };
};
const base = "/api/matches/demo/";
export async function request(path: string, body?: object) {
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
