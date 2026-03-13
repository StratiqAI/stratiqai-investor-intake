import { useState, useRef, useEffect, useCallback } from "react";
import { ArrowUp, Loader2 } from "lucide-react";
import { startInterview, sendMessage, endInterview, type ChatMessage } from "../lib/api";

type AppStatus = "entry" | "chat" | "completed";

export default function Chat() {
  const [status, setStatus] = useState<AppStatus>("entry");
  const [participantId, setParticipantId] = useState("");
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [inputValue, setInputValue] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [isTyping, setIsTyping] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const autoStarted = useRef(false);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, isTyping]);

  useEffect(() => {
    const pid = new URLSearchParams(window.location.search).get("pid");
    if (pid && !autoStarted.current) {
      autoStarted.current = true;
      setParticipantId(pid);
      handleStart(pid);
    }
  }, []);

  const handleStart = useCallback(
    async (pid?: string) => {
      const id = pid || participantId.trim();
      if (!id) return;
      setError(null);
      setIsLoading(true);
      try {
        const data = await startInterview(id);
        setParticipantId(id);
        setMessages([{ role: "ai", content: data.message }]);
        setStatus(data.status === "completed" ? "completed" : "chat");
      } catch (e) {
        setError(e instanceof Error ? e.message : "Failed to start");
      } finally {
        setIsLoading(false);
      }
    },
    [participantId]
  );

  const handleSend = useCallback(async () => {
    const msg = inputValue.trim();
    if (!msg || isTyping || !participantId) return;
    setInputValue("");
    setMessages((prev) => [...prev, { role: "user", content: msg }]);
    setIsTyping(true);
    setError(null);
    try {
      const data = await sendMessage(participantId, msg);
      setMessages((prev) => [...prev, { role: "ai", content: data.message }]);
      if (data.status === "completed") setStatus("completed");
    } catch (e) {
      setError(e instanceof Error ? e.message : "Send failed");
    } finally {
      setIsTyping(false);
    }
  }, [participantId, inputValue, isTyping]);

  const handleEnd = useCallback(async () => {
    if (!participantId || isTyping) return;
    setIsLoading(true);
    setError(null);
    try {
      await endInterview(participantId);
      setStatus("completed");
    } catch (e) {
      setError(e instanceof Error ? e.message : "End interview failed");
    } finally {
      setIsLoading(false);
    }
  }, [participantId, isTyping]);

  if (status === "entry") {
    return (
      <div className="flex min-h-screen flex-col bg-strat-black">
        <div className="mx-auto flex w-full max-w-md flex-1 flex-col justify-center px-4 py-8">
          <div className="mb-8 flex justify-center">
            <img
              src="/stratiqai-logo.png"
              alt="StratiqAI"
              className="h-10 w-auto"
              onError={(e) => {
                (e.target as HTMLImageElement).style.display = "none";
                const fallback = (e.target as HTMLImageElement).nextElementSibling;
                if (fallback) (fallback as HTMLElement).classList.remove("hidden");
              }}
            />
            <span className="hidden text-2xl font-semibold text-strat-light">StratiqAI</span>
          </div>
          <h1 className="text-xl font-semibold text-white">Investor Intake</h1>
          <p className="mt-1 text-sm text-strat-muted">Barbara will ask about your investment criteria so we can match you to opportunities.</p>
          <div className="mt-6">
            <label className="block text-sm font-medium text-strat-muted">Participant ID</label>
            <input
              type="text"
              value={participantId}
              onChange={(e) => setParticipantId(e.target.value)}
              placeholder="Paste participant UUID"
              className="mt-1 w-full rounded-lg border border-strat-dark/60 bg-strat-dark/30 px-3 py-2.5 text-sm text-white placeholder:text-strat-muted focus:border-strat-mid focus:ring-strat-mid"
              disabled={isLoading}
            />
            {error && <p className="mt-2 text-sm text-red-400">{error}</p>}
            <button
              onClick={() => handleStart()}
              disabled={!participantId.trim() || isLoading}
              className="mt-4 flex w-full items-center justify-center rounded-lg bg-strat-mid px-4 py-2.5 text-sm font-medium text-white hover:bg-strat-mid/90 disabled:opacity-50"
            >
              {isLoading ? <Loader2 className="h-4 w-4 animate-spin" /> : "Start interview"}
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="mx-auto flex min-h-screen max-w-2xl flex-col bg-strat-black">
      <header className="border-b border-strat-dark/40 bg-strat-dark/20 px-4 py-3">
        <div className="flex items-center gap-2">
          <img src="/stratiqai-logo.png" alt="" className="h-6 w-auto" onError={(e) => { (e.target as HTMLImageElement).style.display = "none"; }} />
          <h1 className="text-lg font-semibold text-white">Investor Intake — Barbara</h1>
        </div>
        <p className="mt-0.5 text-xs text-strat-muted">Participant: {participantId.slice(0, 8)}…</p>
      </header>

      <div className="flex-1 overflow-y-auto px-4 py-4">
        {messages.map((m, i) => (
          <div
            key={i}
            className={`mb-3 flex ${m.role === "user" ? "justify-end" : "justify-start"}`}
          >
            <div
              className={`max-w-[85%] rounded-xl px-3 py-2 text-sm ${
                m.role === "user"
                  ? "bg-strat-mid text-white"
                  : "bg-strat-dark/40 text-strat-light"
              }`}
            >
              {m.content}
            </div>
          </div>
        ))}
        {isTyping && (
          <div className="flex justify-start">
            <div className="rounded-xl bg-strat-dark/40 px-3 py-2">
              <Loader2 className="h-4 w-4 animate-spin text-strat-light" />
            </div>
          </div>
        )}
        <div ref={messagesEndRef} />
      </div>

      {error && (
        <div className="border-t border-red-500/40 bg-red-500/10 px-4 py-2 text-sm text-red-300">
          {error}
        </div>
      )}

      {status === "completed" ? (
        <div className="border-t border-strat-dark/40 px-4 py-4 text-center text-sm text-strat-muted">
          Interview complete. Your criteria have been saved for matching.
        </div>
      ) : (
        <div className="border-t border-strat-dark/40 px-4 py-3">
          <div className="flex gap-2">
            <textarea
              value={inputValue}
              onChange={(e) => setInputValue(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter" && !e.shiftKey) {
                  e.preventDefault();
                  handleSend();
                }
              }}
              placeholder="Type your message..."
              rows={1}
              className="min-h-[40px] flex-1 resize-none rounded-lg border border-strat-dark/60 bg-strat-dark/30 px-3 py-2 text-sm text-white placeholder:text-strat-muted focus:border-strat-mid focus:ring-strat-mid"
              disabled={isTyping}
            />
            <button
              onClick={handleSend}
              disabled={!inputValue.trim() || isTyping}
              className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-strat-mid text-white hover:bg-strat-mid/90 disabled:opacity-50"
            >
              <ArrowUp className="h-4 w-4" />
            </button>
          </div>
          <button
            onClick={handleEnd}
            disabled={isTyping || isLoading}
            className="mt-2 text-xs text-strat-muted underline hover:text-strat-light disabled:opacity-50"
          >
            End interview
          </button>
        </div>
      )}
    </div>
  );
}
