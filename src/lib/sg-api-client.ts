import { apiBaseUrl, apiEnabled, ApiError } from "@/lib/api-client";

const SG_TOKEN_KEY = "bold_sg_admin_api_token";

export function getSgAdminToken(): string | null {
  if (typeof localStorage === "undefined") return null;
  return localStorage.getItem(SG_TOKEN_KEY);
}

export function setSgAdminToken(token: string): void {
  localStorage.setItem(SG_TOKEN_KEY, token);
}

export function clearSgAdminToken(): void {
  localStorage.removeItem(SG_TOKEN_KEY);
}

export async function sgAdminApiFetch<T>(path: string, init?: RequestInit): Promise<T> {
  const token = getSgAdminToken();
  const headers = new Headers(init?.headers);
  if (!headers.has("Content-Type") && init?.body) headers.set("Content-Type", "application/json");
  if (token) headers.set("Authorization", `Bearer ${token}`);
  const res = await fetch(`${apiBaseUrl()}${path}`, { ...init, headers });
  if (!res.ok) {
    const body = (await res.json().catch(() => null)) as { message?: string | string[] } | null;
    const msg = body?.message;
    const text = Array.isArray(msg) ? msg[0] : typeof msg === "string" ? msg : res.statusText;
    throw new ApiError(res.status, text || "Request failed");
  }
  if (res.status === 204) return undefined as T;
  return res.json() as Promise<T>;
}

export async function sgAdminLogin(username: string, password: string) {
  if (!apiEnabled()) return { ok: false as const, error: "API not configured" };
  try {
    const res = await fetch(`${apiBaseUrl()}/auth/social-games-admin/login`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ username, password }),
    });
    if (!res.ok) {
      const body = (await res.json().catch(() => null)) as { message?: string } | null;
      return { ok: false as const, error: body?.message ?? "Login failed" };
    }
    const data = (await res.json()) as { accessToken: string };
    setSgAdminToken(data.accessToken);
    return { ok: true as const };
  } catch {
    return { ok: false as const, error: "Network error" };
  }
}

export function isSgAdminLoggedIn(): boolean {
  return Boolean(getSgAdminToken());
}