import { useCallback, useEffect, useState } from "react";
import { createAlert, deleteAlert, listAlerts, reactivateAlert, type Alert, type AlertRule } from "../lib/alerts";

export function useAlerts() {
  const [alerts, setAlerts] = useState<Alert[]>([]);
  const [email, setEmail] = useState<string | null>(null);
  const [lastCheckedAt, setLastCheckedAt] = useState<string | null>(null);
  const [status, setStatus] = useState<"loading" | "ready" | "error">("loading");

  const load = useCallback(
    () =>
      listAlerts()
        .then((data) => {
          setAlerts(data.alerts);
          setEmail(data.email);
          setLastCheckedAt(data.lastCheckedAt);
          setStatus("ready");
        })
        .catch((err) => {
          console.error(err);
          setStatus("error");
        }),
    []
  );

  useEffect(() => { void load(); }, [load]);

  const retry = () => {
    setStatus("loading");
    void load();
  };

  const create = async (watchlistId: number, text: string, rule: AlertRule) => {
    const alert = await createAlert(watchlistId, text, rule);
    setAlerts((prev) => [alert, ...prev]);
  };

  const reactivate = async (id: string) => {
    const alert = await reactivateAlert(id);
    setAlerts((prev) => prev.map((a) => (a.id === id ? alert : a)));
  };

  const remove = async (id: string) => {
    await deleteAlert(id);
    setAlerts((prev) => prev.filter((a) => a.id !== id));
  };

  return { alerts, email, lastCheckedAt, status, retry, create, reactivate, remove };
}

export type AlertsApi = ReturnType<typeof useAlerts>;
