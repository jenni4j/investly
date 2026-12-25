import { useState } from "react";

interface NoteEditorProps {
  id: string;
  initial: string;
  onSave: (text: string) => Promise<void>;
  onClose: () => void;
}

export default function NoteEditor({ id, initial, onSave, onClose }: NoteEditorProps) {
  const [text, setText] = useState(initial);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const save = async () => {
    setBusy(true);
    setError("");
    try {
      await onSave(text);
      onClose();
    } catch (err) {
      console.error(err);
      setError("We couldn't save your note. Please try again.");
      setBusy(false);
    }
  };

  return (
    <div className="max-w-2xl">
      <label className="mb-2 block font-medium" htmlFor={id}>Your note</label>
      <textarea
        id={id}
        autoFocus
        rows={3}
        value={text}
        onChange={(e) => setText(e.target.value)}
        onKeyDown={(e) => { if (e.key === "Escape") onClose(); }}
        className="field border-line bg-white"
      />
      {error && <p role="alert" className="mt-2 text-down">{error}</p>}
      <div className="mt-3 flex gap-2">
        <button className="btn-primary" onClick={() => void save()} disabled={busy}>Save note</button>
        <button className="btn bg-transparent" onClick={onClose} disabled={busy}>Cancel</button>
      </div>
    </div>
  );
}
