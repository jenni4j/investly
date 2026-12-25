import { BASE_URL } from "./api";
import { supabase } from "./supabaseClient";

export interface Alert {
  id: string;
  watchlistId: number;
  requestText: string;
  /** Reads after the stock's name, e.g. "closes at $400.00 or higher". */
  summary: string;
  status: "active" | "sent" | "paused";
  sentAt: string | null;
}

/** Built by the server and handed back unchanged when the alert is saved. */
export type AlertRule = Record<string, unknown>;

export type Preview =
  | { understood: true; rule: AlertRule; summary: string; alreadyTrue: boolean }
  | { understood: false; message: string };

/** An error whose message is written for the user. */
export class AlertError extends Error {}

const GENERIC = "Something went wrong. Please try again in a few minutes.";

async function request<T>(method: "GET" | "POST" | "DELETE", path = "", body?: unknown): Promise<T> {
  const { data } = await supabase.auth.getSession();
  let res: Response;
  try {
    res = await fetch(`${BASE_URL}/api/alerts${path}`, {
      method,
      headers: {
        Authorization: `Bearer ${data.session?.access_token ?? ""}`,
        ...(body === undefined ? {} : { "Content-Type": "application/json" }),
      },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
  } catch (err) {
    console.error(err);
    throw new AlertError("We couldn't connect. Please check your internet and try again.");
  }
  if (res.status === 204) return undefined as T;
  const json = await res.json().catch(() => null);
  if (!res.ok || json === null) throw new AlertError(json?.error ?? GENERIC);
  return json as T;
}

export const alertMessage = (err: unknown) => (err instanceof AlertError ? err.message : GENERIC);

export const listAlerts = () => request<{ alerts: Alert[]; email: string | null; lastCheckedAt: string | null }>("GET");
export const previewAlert = (watchlistId: number, text: string) => request<Preview>("POST", "/preview", { watchlistId, text });
export const createAlert = (watchlistId: number, text: string, rule: AlertRule) =>
  request<{ alert: Alert }>("POST", "", { watchlistId, text, rule }).then((r) => r.alert);
export const reactivateAlert = (id: string) => request<{ alert: Alert }>("POST", `/${id}/reactivate`, {}).then((r) => r.alert);
export const deleteAlert = (id: string) => request<void>("DELETE", `/${id}`);
