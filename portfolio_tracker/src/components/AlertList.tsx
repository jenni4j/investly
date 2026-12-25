import { useState } from "react";
import { Bell, MailCheck } from "lucide-react";
import { alertMessage, type Alert } from "../lib/alerts";
import { formatDate } from "../lib/utils";

interface AlertListProps {
  alerts: Alert[];
  stockName: string;
  onReactivate: (id: string) => Promise<void>;
  onDelete: (id: string) => Promise<void>;
}

export default function AlertList({ alerts, stockName, onReactivate, onDelete }: AlertListProps) {
  const [busyId, setBusyId] = useState<string | null>(null);
  const [error, setError] = useState("");

  if (!alerts.length) return null;

  const run = async (id: string, action: (id: string) => Promise<void>) => {
    setBusyId(id);
    setError("");
    try {
      await action(id);
    } catch (err) {
      console.error(err);
      setError(alertMessage(err));
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div className="mt-4">
      <h3 className="font-semibold">Email alerts</h3>
      <ul className="mt-2 space-y-3">
        {alerts.map((alert) => {
          const watching = alert.status === "active";
          const Icon = watching ? Bell : MailCheck;
          return (
            <li key={alert.id} className={`rounded-lg p-4 ${watching ? "bg-blue-50" : "bg-gray-100"}`}>
              <p className="flex items-center gap-2 font-semibold">
                <Icon className="h-5 w-5" aria-hidden="true" />
                {watching ? "Watching" : alert.sentAt ? `Sent on ${formatDate(new Date(alert.sentAt).toLocaleDateString("en-CA"))}` : "Turned off"}
              </p>
              <p className="mt-1">{watching ? "We'll email you when" : "You asked for an email when"} {stockName} {alert.summary}.</p>
              <div className="mt-3 flex flex-wrap gap-3">
                {!watching && (
                  <button className="btn-primary" disabled={busyId !== null} onClick={() => void run(alert.id, onReactivate)}>Turn back on</button>
                )}
                <button
                  className="btn"
                  disabled={busyId !== null}
                  onClick={() => { if (confirm("Delete this email alert?")) void run(alert.id, onDelete); }}
                >
                  Delete alert
                </button>
              </div>
            </li>
          );
        })}
      </ul>
      {error && <p role="alert" className="mt-2 font-medium text-red-700">{error}</p>}
    </div>
  );
}
