import { useState, useRef } from "react";
import { Copy, Eye, ClipboardList, Loader2, Sparkles, RotateCcw } from "lucide-react";
import { StatusBadge } from "./StatusBadge";
import { supabase } from "../../integrations/supabase/client";
import { endInterview } from "../../lib/api";

interface Participant {
  id: string;
  name: string;
  role_title: string | null;
  interview_status: string;
  email: string | null;
  company_id: string | null;
  extraction_status?: string | null;
}

interface Props {
  participants: Participant[];
  exchangeCounts: Record<string, number>;
  onViewTranscript: (participantId: string) => void;
  onUpdated?: () => void;
}

type EditableField = "name" | "role_title" | "email";

function InlineEdit({
  value,
  placeholder,
  field,
  participantId,
  onSaved,
}: {
  value: string | null;
  placeholder: string;
  field: EditableField;
  participantId: string;
  onSaved?: () => void;
}) {
  const [editing, setEditing] = useState(false);
  const [localValue, setLocalValue] = useState(value ?? "");
  const [saving, setSaving] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);

  const startEdit = () => {
    setLocalValue(value ?? "");
    setEditing(true);
    setTimeout(() => inputRef.current?.focus(), 0);
  };

  const save = async () => {
    const trimmed = localValue.trim();
    const newVal = trimmed || null;
    if (newVal === (value ?? null)) {
      setEditing(false);
      return;
    }
    setSaving(true);
    const { error } = await supabase
      .from("participants")
      .update({ [field]: newVal })
      .eq("id", participantId);

    if (error) {
      setSaving(false);
      setEditing(false);
      return;
    }
    setSaving(false);
    setEditing(false);
    onSaved?.();
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === "Enter") save();
    if (e.key === "Escape") setEditing(false);
  };

  if (editing) {
    return (
      <div className="flex items-center gap-1">
        <input
          ref={inputRef}
          value={localValue}
          onChange={(e) => setLocalValue(e.target.value)}
          onBlur={save}
          onKeyDown={handleKeyDown}
          className="min-w-[60px] rounded border border-stone-300 bg-white px-1.5 py-0.5 text-sm outline-none focus:ring-2 focus:ring-strat-mid"
          maxLength={200}
        />
        {saving && <Loader2 className="h-3 w-3 animate-spin text-gray-400" />}
      </div>
    );
  }

  return (
    <span
      onClick={startEdit}
      className="cursor-pointer rounded px-1 py-0.5 hover:bg-stone-100"
      title="Click to edit"
    >
      {value || <span className="italic text-stone-400">{placeholder}</span>}
    </span>
  );
}

export function ParticipantTable({
  participants,
  exchangeCounts,
  onViewTranscript,
  onUpdated,
}: Props) {
  const [toast, setToast] = useState("");
  const [extractingPid, setExtractingPid] = useState<string | null>(null);
  const [resettingPid, setResettingPid] = useState<string | null>(null);

  const copyLink = (p: Participant) => {
    const url = `${window.location.origin}/?pid=${p.id}`;
    navigator.clipboard.writeText(url);
    setToast("Link copied!");
    setTimeout(() => setToast(""), 2000);
  };

  const copyAllLinks = () => {
    const text = participants
      .map((p) => `${p.name}: ${window.location.origin}/?pid=${p.id}`)
      .join("\n");
    navigator.clipboard.writeText(text);
    setToast("All links copied!");
    setTimeout(() => setToast(""), 2000);
  };

  const runExtraction = async (p: Participant) => {
    setExtractingPid(p.id);
    try {
      await endInterview(p.id);
      setToast("Extraction completed");
      setTimeout(() => setToast(""), 2000);
      onUpdated?.();
    } catch (e) {
      setToast((e as Error).message);
      setTimeout(() => setToast(""), 4000);
    } finally {
      setExtractingPid(null);
    }
  };

  const resetExtractionStatus = async (p: Participant) => {
    const status = p.extraction_status ?? null;
    if (status !== "completed" && status !== "in_progress") return;
    setResettingPid(p.id);
    try {
      const { error } = await supabase
        .from("transcripts")
        .update({ extraction_status: null })
        .eq("participant_id", p.id);
      if (error) throw error;
      setToast("Extraction status reset");
      setTimeout(() => setToast(""), 2000);
      onUpdated?.();
    } catch (e) {
      setToast((e as Error).message);
      setTimeout(() => setToast(""), 4000);
    } finally {
      setResettingPid(null);
    }
  };

  if (participants.length === 0) {
    return (
      <p className="py-8 text-center text-sm text-stone-500">
        No participants yet. Add one below.
      </p>
    );
  }

  return (
    <div className="space-y-3">
      {toast && (
        <p className="rounded-lg bg-strat-light/20 px-3 py-2 text-sm text-strat-dark">{toast}</p>
      )}
      <div className="flex items-center justify-between">
        <h3 className="text-xs font-medium uppercase tracking-wider text-stone-500">
          Participants ({participants.length})
        </h3>
        <button
          onClick={copyAllLinks}
          className="flex items-center gap-1.5 rounded-lg px-2.5 py-1 text-xs text-stone-500 transition-colors hover:bg-stone-100 hover:text-stone-700"
        >
          <ClipboardList className="h-3.5 w-3.5" />
          Copy all links
        </button>
      </div>
      <div className="overflow-hidden rounded-lg border border-stone-200">
        <table className="w-full text-left text-sm">
          <thead className="bg-stone-50">
            <tr>
              <th className="px-3 py-2 font-medium text-stone-700">Name</th>
              <th className="px-3 py-2 font-medium text-stone-700">Email</th>
              <th className="px-3 py-2 font-medium text-stone-700">Role</th>
              <th className="px-3 py-2 font-medium text-stone-700">Status</th>
              <th className="px-3 py-2 text-right font-medium text-stone-700">Exchanges</th>
              <th className="px-3 py-2 text-right font-medium text-stone-700">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-stone-200">
            {participants.map((p) => (
              <tr key={p.id} className="hover:bg-stone-50/80">
                <td className="px-3 py-2">
                  <InlineEdit
                    value={p.name}
                    placeholder="Name"
                    field="name"
                    participantId={p.id}
                    onSaved={onUpdated}
                  />
                </td>
                <td className="px-3 py-2">
                  <InlineEdit
                    value={p.email}
                    placeholder="Email"
                    field="email"
                    participantId={p.id}
                    onSaved={onUpdated}
                  />
                </td>
                <td className="px-3 py-2">
                  <InlineEdit
                    value={p.role_title}
                    placeholder="Role"
                    field="role_title"
                    participantId={p.id}
                    onSaved={onUpdated}
                  />
                </td>
                <td className="px-3 py-2">
                  <StatusBadge type="interview" value={p.interview_status} />
                </td>
                <td className="px-3 py-2 text-right text-gray-500">
                  {exchangeCounts[p.id] ?? 0}
                </td>
                <td className="px-3 py-2">
                  <div className="flex justify-end gap-1">
                    <button
                      onClick={() => copyLink(p)}
                      className="rounded-lg p-1.5 text-stone-500 transition-colors hover:bg-stone-200 hover:text-stone-700"
                      title="Copy interview link"
                    >
                      <Copy className="h-3.5 w-3.5" />
                    </button>
                    <button
                      onClick={() => onViewTranscript(p.id)}
                      className="rounded-lg p-1.5 text-stone-500 transition-colors hover:bg-stone-200 hover:text-stone-700"
                      title="View transcript"
                      disabled={p.interview_status === "pending"}
                    >
                      <Eye className="h-3.5 w-3.5" />
                    </button>
                    <button
                      onClick={() => runExtraction(p)}
                      disabled={p.interview_status === "pending"}
                      className="rounded-lg p-1.5 text-stone-500 transition-colors hover:bg-stone-200 hover:text-stone-700 disabled:opacity-50"
                      title="Run extraction"
                    >
                      {extractingPid === p.id ? (
                        <Loader2 className="h-3.5 w-3.5 animate-spin" />
                      ) : (
                        <Sparkles className="h-3.5 w-3.5" />
                      )}
                    </button>
                    <button
                      onClick={() => resetExtractionStatus(p)}
                      disabled={
                        (p.extraction_status ?? null) !== "completed" &&
                        (p.extraction_status ?? null) !== "in_progress"
                      }
                      className="rounded-lg p-1.5 text-stone-500 transition-colors hover:bg-stone-200 hover:text-stone-700 disabled:opacity-50"
                      title="Reset extraction status"
                    >
                      {resettingPid === p.id ? (
                        <Loader2 className="h-3.5 w-3.5 animate-spin" />
                      ) : (
                        <RotateCcw className="h-3.5 w-3.5" />
                      )}
                    </button>
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
