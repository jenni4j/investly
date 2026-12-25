import { useEffect, useRef, useState } from "react";
import { MessageSquare, X, SendHorizonal } from "lucide-react";
import { supabase } from "../lib/supabaseClient";
import { BASE_URL } from "../lib/api";

interface Message {
  role: "user" | "assistant";
  content: string;
}

export default function AgentPanel() {
  const [open, setOpen] = useState(false);
  const [messages, setMessages] = useState<Message[]>([]);
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const bottomRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (open) bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, loading, open]);

  const sendMessage = async () => {
    const text = input.trim();
    if (!text || loading) return;

    const updated: Message[] = [...messages, { role: "user", content: text }];
    setMessages(updated);
    setInput("");
    setLoading(true);

    try {
      const { data: { session } } = await supabase.auth.getSession();
      const res = await fetch(`${BASE_URL}/api/agent`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${session?.access_token ?? ""}`,
        },
        body: JSON.stringify({ messages: updated }),
      });
      if (!res.ok) throw new Error(`Benji request failed (${res.status})`);
      const data = await res.json();
      setMessages([...updated, { role: "assistant", content: data.text ?? "No response." }]);
    } catch {
      setMessages([...updated, { role: "assistant", content: "Something went wrong. Please try again." }]);
    } finally {
      setLoading(false);
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      sendMessage();
    }
  };

  return (
    <div className="fixed bottom-6 right-6 z-50 flex flex-col items-end gap-3">

      {/* Chat panel */}
      {open && (
        <div className="w-[calc(100vw-48px)] max-w-[380px] h-[min(520px,calc(100vh-120px))] bg-white rounded-2xl shadow-2xl border border-gray-200 flex flex-col overflow-hidden">

          {/* Header */}
          <div className="flex items-center justify-between px-4 py-3 bg-gray-50 border-b border-gray-200">
            <span className="text-lg font-bold text-gray-900">Benji, your assistant</span>
            <button onClick={() => setOpen(false)} aria-label="Close" className="flex h-11 w-11 items-center justify-center rounded-lg text-gray-700 hover:bg-gray-200">
              <X className="w-6 h-6" />
            </button>
          </div>

          {/* Messages */}
          <div className="flex-1 overflow-y-auto px-4 py-4 space-y-3">
            {messages.length === 0 && (
              <p className="mt-8 text-center text-gray-700">
                Ask me about a stock or your watchlist. For example: “How is Apple doing?”
              </p>
            )}

            {messages.map((m, i) => (
              <div key={i} className={`flex ${m.role === "user" ? "justify-end" : "justify-start"}`}>
                <div
                  className={`max-w-[80%] px-3 py-2 rounded-2xl whitespace-pre-wrap ${
                    m.role === "user"
                      ? "bg-[#eef4ff] text-gray-800 rounded-br-sm"
                      : "bg-gray-100 text-gray-800 rounded-bl-sm"
                  }`}
                >
                  {m.content}
                </div>
              </div>
            ))}

            {loading && (
              <div className="flex justify-start">
                <div className="bg-gray-100 px-3 py-2 rounded-2xl rounded-bl-sm text-gray-700">
                  Thinking...
                </div>
              </div>
            )}

            <div ref={bottomRef} />
          </div>

          {/* Input */}
          <div className="border-t border-gray-200 px-3 py-2">
            <div className="flex items-end gap-2 border border-gray-200 rounded-xl px-3 py-2 focus-within:ring-1 focus-within:ring-blue-300 focus-within:border-blue-300">
              <textarea
                className="flex-1 resize-none py-2 outline-none max-h-24 bg-transparent"
                rows={1}
                placeholder="Type your question"
                aria-label="Your question for Benji"
                value={input}
                onChange={(e) => setInput(e.target.value)}
                onKeyDown={handleKeyDown}
                autoFocus
              />
              <button
                onClick={sendMessage}
                disabled={!input.trim() || loading}
                aria-label="Send"
                className="flex h-11 w-11 items-center justify-center text-blue-700 hover:text-blue-900 disabled:text-gray-400"
              >
                <SendHorizonal className="w-6 h-6" />
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Toggle button */}
      <button
        onClick={() => setOpen(!open)}
        className="flex min-h-14 items-center gap-2 rounded-full bg-gray-900 px-5 text-lg font-semibold text-white shadow-lg hover:bg-gray-700"
      >
        {open ? <X className="w-5 h-5" aria-hidden="true" /> : <MessageSquare className="w-5 h-5" aria-hidden="true" />}
        {open ? "Close" : "Ask Benji"}
      </button>

    </div>
  );
}
