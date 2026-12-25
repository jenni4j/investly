import { useState } from "react";
import { alertMessage, previewAlert, type AlertRule, type Preview } from "../lib/alerts";

const EXAMPLES = [
  "It stops dropping for two days in a row",
  "It starts going up",
  "It falls 10% in a week",
  "It reaches its highest price in a year",
];

interface AlertFormProps {
  watchlistId: number;
  stockName: string;
  email: string | null;
  onCreate: (text: string, rule: AlertRule) => Promise<void>;
  onClose: () => void;
}

export default function AlertForm({ watchlistId, stockName, email, onCreate, onClose }: AlertFormProps) {
  const [text, setText] = useState("");
  const [preview, setPreview] = useState<Preview | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const inputId = `alert-${watchlistId}`;

  const run = async (action: () => Promise<void>) => {
    setBusy(true);
    setError("");
    try {
      await action();
    } catch (err) {
      console.error(err);
      setError(alertMessage(err));
    } finally {
      setBusy(false);
    }
  };

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!text.trim() || busy) return;
    setPreview(null);
    void run(async () => setPreview(await previewAlert(watchlistId, text.trim())));
  };

  if (preview?.understood) {
    const { rule, summary, alreadyTrue } = preview;
    return (
      <div className="mt-4 rounded-lg border-2 border-blue-700 bg-blue-50 p-4">
        <p className="font-semibold">Is this right?</p>
        <p className="mt-1 text-lg">
          We'll send an email{email && <> to <strong>{email}</strong></>} when {stockName} <strong>{summary}</strong>.
        </p>
        {alreadyTrue && <p className="mt-2">This is already true today, so we'll email you the next time it happens.</p>}
        {error && <p role="alert" className="mt-2 font-medium text-red-700">{error}</p>}
        <div className="mt-4 flex flex-wrap gap-3">
          <button
            autoFocus
            className="btn-primary"
            disabled={busy}
            onClick={() => void run(async () => { await onCreate(text.trim(), rule); onClose(); })}
          >
            {busy ? "Saving…" : "Yes, set this alert"}
          </button>
          <button className="btn" disabled={busy} onClick={() => { setPreview(null); setError(""); }}>Change it</button>
        </div>
      </div>
    );
  }

  return (
    <form onSubmit={submit} className="mt-4 rounded-lg border border-gray-300 bg-gray-50 p-4">
      <label htmlFor={inputId} className="mb-1 block text-lg font-semibold">Email me when…</label>
      <textarea
        id={inputId}
        autoFocus
        rows={2}
        maxLength={300}
        value={text}
        onChange={(e) => setText(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === "Enter" && !e.shiftKey) submit(e);
          if (e.key === "Escape") onClose();
        }}
        placeholder="Write it in your own words"
        className="field"
      />

      {preview && !preview.understood && <p role="alert" className="mt-2 font-medium text-amber-900">{preview.message}</p>}
      {error && <p role="alert" className="mt-2 font-medium text-red-700">{error}</p>}

      <p className="mt-3 text-gray-700">Or pick an example:</p>
      <div className="mt-1 flex flex-wrap gap-2">
        {EXAMPLES.map((example) => (
          <button key={example} type="button" className="btn font-normal" disabled={busy} onClick={() => setText(example)}>{example}</button>
        ))}
      </div>

      <div className="mt-4 flex flex-wrap gap-3">
        <button className="btn-primary" disabled={busy || !text.trim()}>{busy ? "Reading your request…" : "Next"}</button>
        <button type="button" className="btn" onClick={onClose} disabled={busy}>Cancel</button>
      </div>
    </form>
  );
}
