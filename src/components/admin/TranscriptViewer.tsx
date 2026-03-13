import { useEffect, useState } from "react";
import { supabase } from "../../integrations/supabase/client";
import { Loader2, Download, X } from "lucide-react";

interface Message {
  role: "ai" | "user";
  content: string;
}

interface Props {
  participantId: string | null;
  participantName: string;
  onClose: () => void;
}

export function TranscriptViewer({ participantId, participantName, onClose }: Props) {
  const [messages, setMessages] = useState<Message[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!participantId) return;
    setLoading(true);
    supabase
      .from("transcripts")
      .select("*")
      .eq("participant_id", participantId)
      .maybeSingle()
      .then(({ data }) => {
        setMessages((data?.messages as Message[]) ?? []);
        setLoading(false);
      });
  }, [participantId]);

  const downloadMarkdown = () => {
    const md = messages
      .map(
        (msg) =>
          `**${msg.role === "ai" ? "Barbara" : "Participant"}:**\n\n${msg.content}`
      )
      .join("\n\n---\n\n");
    const header = `# Transcript — ${participantName}\n\n`;
    const blob = new Blob([header + md], { type: "text/markdown" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `transcript-${participantName.replace(/\s+/g, "-").toLowerCase()}.md`;
    a.click();
    URL.revokeObjectURL(url);
  };

  if (!participantId) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-strat-black/60 p-4">
      <div className="flex max-h-[85vh] w-full max-w-2xl flex-col rounded-xl border border-stone-200 bg-white shadow-xl">
        <div className="flex items-center justify-between border-b border-stone-200 px-4 py-3">
          <div>
            <h2 className="text-lg font-semibold text-stone-900">
              Transcript — {participantName}
            </h2>
            <p className="text-xs text-stone-500">Read-only view of the interview.</p>
          </div>
          <div className="flex items-center gap-2">
            {messages.length > 0 && !loading && (
              <button
                onClick={downloadMarkdown}
                className="flex items-center gap-1.5 rounded-lg border border-stone-300 px-3 py-1.5 text-xs text-stone-600 transition-colors hover:bg-stone-50"
              >
                <Download className="h-3.5 w-3.5" />
                Download .md
              </button>
            )}
            <button
              onClick={onClose}
              className="rounded-lg p-1.5 text-stone-500 transition-colors hover:bg-stone-100 hover:text-stone-700"
              aria-label="Close"
            >
              <X className="h-5 w-5" />
            </button>
          </div>
        </div>
        <div className="flex-1 overflow-y-auto px-4 py-4">
          {loading ? (
            <div className="flex justify-center py-8">
              <Loader2 className="h-6 w-6 animate-spin text-strat-mid" />
            </div>
          ) : messages.length === 0 ? (
            <p className="py-8 text-center text-sm text-stone-500">
              No transcript available.
            </p>
          ) : (
            <div className="space-y-4">
              {messages.map((msg, i) => (
                <div
                  key={i}
                  className={`flex ${msg.role === "user" ? "justify-end" : "justify-start"}`}
                >
                  <div
                    className={`max-w-[85%] rounded-xl px-4 py-2.5 text-sm ${
                      msg.role === "user"
                        ? "bg-strat-mid text-white"
                        : "bg-stone-100 text-stone-900"
                    }`}
                  >
                    {msg.content}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
