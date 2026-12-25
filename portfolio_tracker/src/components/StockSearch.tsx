import { useEffect, useId, useState } from "react";
import { BASE_URL } from "../lib/api";

interface Result {
  symbol: string;
  name: string;
  exchange: string;
}

type Status = "idle" | "loading" | "done" | "error";

export default function StockSearch({ onSelect }: { onSelect: (r: Result) => void }) {
  const listId = useId();
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<Result[]>([]);
  const [status, setStatus] = useState<Status>("idle");
  const [active, setActive] = useState(-1);

  const term = query.trim();

  useEffect(() => {
    if (term.length < 2) return;

    // Aborting on every change means an old, slow search can't replace newer results.
    const controller = new AbortController();
    const timeout = setTimeout(async () => {
      setStatus("loading");
      try {
        const res = await fetch(`${BASE_URL}/api/search?q=${encodeURIComponent(term)}`, {
          signal: controller.signal,
        });
        if (!res.ok) throw new Error(`Search failed (${res.status})`);
        const data = (await res.json()) as Result[];
        if (controller.signal.aborted) return;
        setResults(data);
        setActive(-1);
        setStatus("done");
      } catch (err) {
        if (controller.signal.aborted) return;
        console.error(err);
        setResults([]);
        setStatus("error");
      }
    }, 300);

    return () => {
      clearTimeout(timeout);
      controller.abort();
    };
  }, [term]);

  const reset = () => {
    setQuery("");
    setResults([]);
    setStatus("idle");
    setActive(-1);
  };

  const handleChange = (value: string) => {
    setQuery(value);
    if (value.trim().length < 2) {
      setResults([]);
      setStatus("idle");
      setActive(-1);
    }
  };

  const choose = (result: Result) => {
    onSelect(result);
    reset();
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === "Escape") return reset();
    if (!results.length) return;
    if (e.key === "ArrowDown") {
      e.preventDefault();
      setActive((i) => (i + 1) % results.length);
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setActive((i) => (i <= 0 ? results.length - 1 : i - 1));
    } else if (e.key === "Enter") {
      e.preventDefault();
      choose(results[Math.max(active, 0)]);
    }
  };

  return (
    <div className="relative w-full">
      <input
        className="w-full border px-3 py-2 rounded"
        placeholder="Search stocks..."
        aria-label="Search for a stock by company name or symbol"
        role="combobox"
        aria-expanded={results.length > 0}
        aria-controls={listId}
        aria-autocomplete="list"
        aria-activedescendant={active >= 0 ? `${listId}-${active}` : undefined}
        autoComplete="off"
        value={query}
        onChange={(e) => handleChange(e.target.value)}
        onKeyDown={handleKeyDown}
      />

      {results.length > 0 && (
        <ul id={listId} role="listbox" className="absolute bg-white border rounded shadow w-full mt-1 z-10">
          {results.map((r, i) => (
            <li
              key={r.symbol}
              id={`${listId}-${i}`}
              role="option"
              aria-selected={i === active}
              className={`px-3 py-2 cursor-pointer hover:bg-gray-100 ${i === active ? "bg-gray-100" : ""}`}
              onClick={() => choose(r)}
            >
              <div className="font-semibold">{r.symbol}</div>
              <div className="text-sm text-gray-600">{r.name}</div>
            </li>
          ))}
        </ul>
      )}

      {status === "loading" && <div className="absolute right-3 top-3 text-sm">…</div>}
      {status === "done" && results.length === 0 && (
        <p className="mt-1 text-sm text-gray-600">No stocks found for “{term}”.</p>
      )}
      {status === "error" && (
        <p role="alert" className="mt-1 text-sm text-red-700">Search isn't working right now. Please try again.</p>
      )}
    </div>
  );
}
