import { useState } from "react";
import { supabase } from "../../integrations/supabase/client";
import { Loader2 } from "lucide-react";

interface Props {
  companyId: string | null;
  subscriberId: string;
  onAdded: () => void;
}

export function AddParticipantForm({ companyId, subscriberId, onAdded }: Props) {
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [role, setRole] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    setLoading(true);
    setError("");

    const { error: err } = await supabase
      .from("participants")
      .insert({
        subscriber_id: subscriberId,
        company_id: companyId || null,
        name: name.trim(),
        email: email.trim() || null,
        role_title: role.trim() || null,
      })
      .select()
      .single();

    if (err) {
      setError(err.message || "Failed to add participant.");
      setLoading(false);
      return;
    }

    setName("");
    setEmail("");
    setRole("");
    setLoading(false);
    onAdded();
  };

  return (
    <div className="rounded-xl border border-stone-200 bg-white p-5 shadow-sm">
      <h3 className="mb-4 text-xs font-medium uppercase tracking-wider text-stone-500">
        Add Participant
      </h3>
      <form
        onSubmit={handleSubmit}
        className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4"
      >
        <input
          value={name}
          onChange={(e) => setName(e.target.value)}
          placeholder="Name *"
          required
          maxLength={200}
          className="rounded-lg border border-stone-300 bg-white px-3 py-2 text-sm text-stone-900 placeholder:text-stone-400 focus:border-strat-mid focus:ring-strat-mid"
        />
        <input
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          placeholder="Email (optional)"
          type="email"
          maxLength={255}
          className="rounded-lg border border-stone-300 bg-white px-3 py-2 text-sm text-stone-900 placeholder:text-stone-400 focus:border-strat-mid focus:ring-strat-mid"
        />
        <input
          value={role}
          onChange={(e) => setRole(e.target.value)}
          placeholder="Role (optional)"
          maxLength={200}
          className="rounded-lg border border-stone-300 bg-white px-3 py-2 text-sm text-stone-900 placeholder:text-stone-400 focus:border-strat-mid focus:ring-strat-mid"
        />
        <button
          type="submit"
          disabled={loading || !name.trim()}
          className="rounded-lg bg-strat-mid px-4 py-2 text-sm font-semibold text-white transition-colors hover:bg-strat-mid/90 disabled:opacity-50"
        >
          {loading ? <Loader2 className="mx-auto h-4 w-4 animate-spin" /> : "Add"}
        </button>
      </form>
      {error && <p className="mt-2 text-sm text-red-600">{error}</p>}
      <p className="mt-2 text-xs text-stone-500">
        Copy the participant&apos;s interview link from the table to share.
      </p>
    </div>
  );
}
