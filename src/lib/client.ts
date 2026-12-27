export type Auth = {
  token: string;
  user: { name: string; id: number; role: "admin" | "fan" };
};
const base = "/api/matches/demo/";
export function storedToken(): string | null {
  try {
    const token = JSON.parse(sessionStorage.getItem("auth") || "null")?.token;
    if (typeof token === "string" && token) return token;
  } catch {
    // A malformed session must not prevent a fresh sign-in.
  }
  sessionStorage.removeItem("auth");
  return null;
}
export async function request(path: string, body?: object) {
  const token = storedToken();
  const response = await fetch(path.startsWith("/") ? path : base + path, {
    method: body ? "POST" : "GET",
    headers: {
      "Content-Type": "application/json",
      ...(token ? { Authorization: "Bearer " + token } : {}),
    },
    body: JSON.stringify(body),
  });
  const value = await response.json();
  if (!response.ok) {
    if (response.status === 401 && token && token === storedToken()) {
      sessionStorage.removeItem("auth");
      location.reload();
    }
    throw Error(value.error || "Request failed");
  }
  return value;
}
