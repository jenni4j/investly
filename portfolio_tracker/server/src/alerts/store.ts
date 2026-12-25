import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import type { Bar } from "./evaluate.js";
import type { Rule } from "./rules.js";

export interface AlertRow {
  id: string;
  user_id: string;
  watchlist_id: number;
  ticker: string;
  stock_name: string;
  request_text: string;
  rule: Rule;
  status: "active" | "sent" | "paused";
  armed: boolean;
  last_checked_date: string;
  sent_at: string | null;
  created_at: string;
}

export interface WatchlistItem {
  id: number;
  ticker: string;
  name: string | null;
  price_at_entry: number | null;
}

let admin: SupabaseClient | undefined;

/** Bypasses row-level security: every query for a user must filter by their id. */
export function adminClient(): SupabaseClient {
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!key) throw new Error("SUPABASE_SERVICE_ROLE_KEY is not set");
  admin ??= createClient(process.env.SUPABASE_URL!, key, { auth: { persistSession: false, autoRefreshToken: false } });
  return admin;
}

function unwrap<T>({ data, error }: { data: T; error: { message: string } | null }): T {
  if (error) throw new Error(error.message);
  return data;
}

export async function getWatchlistItem(userId: string, id: number): Promise<WatchlistItem | null> {
  return unwrap(
    await adminClient().from("watchlist").select("id, ticker, name, price_at_entry").eq("user_id", userId).eq("id", id).maybeSingle()
  );
}

export async function listAlerts(userId: string): Promise<AlertRow[]> {
  return unwrap(
    await adminClient().from("alerts").select("*").eq("user_id", userId).order("created_at", { ascending: false })
  ) as AlertRow[];
}

export async function getAlert(userId: string, id: string): Promise<AlertRow | null> {
  return unwrap(await adminClient().from("alerts").select("*").eq("user_id", userId).eq("id", id).maybeSingle());
}

export async function countActiveAlerts(userId: string): Promise<number> {
  const { count, error } = await adminClient()
    .from("alerts")
    .select("id", { count: "exact", head: true })
    .eq("user_id", userId)
    .eq("status", "active");
  if (error) throw new Error(error.message);
  return count ?? 0;
}

export async function insertAlert(
  alert: Pick<AlertRow, "user_id" | "watchlist_id" | "ticker" | "stock_name" | "request_text" | "rule" | "armed" | "last_checked_date">
): Promise<AlertRow> {
  return unwrap(await adminClient().from("alerts").insert(alert).select("*").single()) as AlertRow;
}

export async function reactivateAlert(
  userId: string,
  id: string,
  state: { armed: boolean; last_checked_date: string }
): Promise<AlertRow> {
  return unwrap(
    await adminClient()
      .from("alerts")
      .update({ ...state, status: "active", sent_at: null })
      .eq("user_id", userId)
      .eq("id", id)
      .select("*")
      .single()
  ) as AlertRow;
}

/** False when there was nothing of this user's to delete. */
export async function deleteAlert(userId: string, id: string): Promise<boolean> {
  const rows = unwrap(await adminClient().from("alerts").delete().eq("user_id", userId).eq("id", id).select("id"));
  return !!rows?.length;
}

export async function lastSuccessfulRun(): Promise<string | null> {
  const row = unwrap(
    await adminClient().from("job_runs").select("finished_at").eq("ok", true).order("finished_at", { ascending: false }).limit(1).maybeSingle()
  ) as { finished_at: string } | null;
  return row?.finished_at ?? null;
}

// --- Daily job ---

export interface AlertEvent {
  id: string;
  alert_id: string;
  price_date: string;
  recent_closes: Bar[];
  status: "pending" | "sent";
  attempts: number;
}

export async function activeAlerts(): Promise<AlertRow[]> {
  return unwrap(await adminClient().from("alerts").select("*").eq("status", "active").order("created_at")) as AlertRow[];
}

export async function pendingEvents(): Promise<AlertEvent[]> {
  return unwrap(await adminClient().from("alert_events").select("*").eq("status", "pending")) as AlertEvent[];
}

export async function recordEvent(alertId: string, priceDate: string, recentCloses: Bar[]): Promise<AlertEvent> {
  const events = () => adminClient().from("alert_events");
  unwrap(
    await events().upsert(
      { alert_id: alertId, price_date: priceDate, recent_closes: recentCloses },
      { onConflict: "alert_id,price_date", ignoreDuplicates: true }
    )
  );
  return unwrap(await events().select("*").eq("alert_id", alertId).eq("price_date", priceDate).single()) as AlertEvent;
}

export async function saveProgress(alertId: string, state: { armed: boolean; last_checked_date: string }): Promise<void> {
  unwrap(await adminClient().from("alerts").update(state).eq("id", alertId));
}

export async function markSent(event: AlertEvent): Promise<void> {
  const sent = { status: "sent", sent_at: new Date().toISOString() };
  unwrap(await adminClient().from("alert_events").update({ ...sent, attempts: event.attempts + 1, last_error: null }).eq("id", event.id));
  unwrap(await adminClient().from("alerts").update(sent).eq("id", event.alert_id));
}

export async function markFailed(event: AlertEvent, error: string): Promise<void> {
  unwrap(
    await adminClient().from("alert_events").update({ attempts: event.attempts + 1, last_error: error.slice(0, 500) }).eq("id", event.id)
  );
}

export async function userEmail(userId: string): Promise<string | null> {
  const { data, error } = await adminClient().auth.admin.getUserById(userId);
  if (error) throw new Error(error.message);
  return data.user.email ?? null;
}

export async function startRun(): Promise<number> {
  return (unwrap(await adminClient().from("job_runs").insert({}).select("id").single()) as { id: number }).id;
}

export async function finishRun(id: number, ok: boolean, summary: unknown): Promise<void> {
  unwrap(await adminClient().from("job_runs").update({ finished_at: new Date().toISOString(), ok, summary }).eq("id", id));
}
