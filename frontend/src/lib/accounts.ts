import { API_BASE } from "./api";

export interface LocalAccount {
  username: string;
  role: "user" | "developer";
  onboarding_complete: boolean;
}

export interface AccountSession {
  mode: "local" | "sandbox";
  account: LocalAccount | null;
}

async function request(path: string, body?: object): Promise<AccountSession> {
  const response = await fetch(API_BASE + "/api/account/" + path, {
    method: body === undefined ? "GET" : "POST",
    credentials: "include",
    cache: "no-store",
    headers: body === undefined ? undefined : { "Content-Type": "application/json" },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  if (!response.ok) {
    const data = await response.json().catch(() => null);
    if (response.status === 404) throw new Error("Local accounts are disabled on this instance.");
    throw new Error(typeof data?.detail === "string" ? data.detail : "Account request failed. Check your details.");
  }
  return response.json();
}

export const accounts = {
  session: () => request("session"),
  register: (username: string, password: string) => request("register", { username, password }),
  login: (username: string, password: string) => request("login", { username, password }),
  logout: () => request("logout", {}),
  complete: () => request("onboarding", {}),
};

export const ONBOARDING_KEY = "undertow.local.onboarding.v1";

export function markLocalOnboarding(): void {
  try { localStorage.setItem(ONBOARDING_KEY, "complete"); } catch { /* browser storage unavailable */ }
}
