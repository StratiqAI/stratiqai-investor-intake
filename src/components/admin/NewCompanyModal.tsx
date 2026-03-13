import { useState } from "react";
import { supabase } from "../../integrations/supabase/client";
import { Loader2, X } from "lucide-react";

interface Props {
  subscriberId: string;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onCreated: () => void;
}

const ORG_TYPES = [
  { value: "family_office", label: "Family Office" },
  { value: "institutional", label: "Institutional" },
  { value: "syndicator", label: "Syndicator" },
  { value: "fund", label: "Fund" },
  { value: "other", label: "Other" },
] as const;

export function NewCompanyModal({ subscriberId, open, onOpenChange, onCreated }: Props) {
  const [name, setName] = useState("");
  const [orgType, setOrgType] = useState<string>("family_office");
  const [aumBand, setAumBand] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    setLoading(true);
    setError("");

    const { error: err } = await supabase
      .from("companies")
      .insert({
        subscriber_id: subscriberId,
        name: name.trim(),
        org_type: orgType,
        approximate_aum_band: aumBand.trim() || null,
      })
      .select()
      .single();

    if (err) {
      setError(err.message || "Failed to create company.");
      setLoading(false);
      return;
    }

    setName("");
    setOrgType("family_office");
    setAumBand("");
    setLoading(false);
    onOpenChange(false);
    onCreated();
  };

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-strat-black/60 p-4">
      <div className="w-full max-w-md rounded-xl border border-stone-200 bg-white shadow-xl">
        <div className="flex items-center justify-between border-b border-stone-200 px-4 py-3">
          <h2 className="text-lg font-semibold text-stone-900">New Company</h2>
          <button
            onClick={() => onOpenChange(false)}
            className="rounded-lg p-1.5 text-stone-500 transition-colors hover:bg-stone-100"
            aria-label="Close"
          >
            <X className="h-5 w-5" />
          </button>
        </div>
        <form onSubmit={handleSubmit} className="space-y-4 px-4 py-4">
          <div>
            <label className="mb-1.5 block text-xs font-medium uppercase tracking-wider text-stone-500">
              Company name *
            </label>
            <input
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="w-full rounded-lg border border-stone-300 bg-white px-3 py-2 text-sm text-stone-900 placeholder:text-stone-400 focus:border-strat-mid focus:ring-strat-mid"
              placeholder="Acme Capital"
              required
              maxLength={200}
            />
          </div>
          <div>
            <label className="mb-1.5 block text-xs font-medium uppercase tracking-wider text-stone-500">
              Org type
            </label>
            <select
              value={orgType}
              onChange={(e) => setOrgType(e.target.value)}
              className="w-full rounded-lg border border-stone-300 bg-white px-3 py-2 text-sm text-stone-900 focus:border-strat-mid focus:ring-strat-mid"
            >
              {ORG_TYPES.map((o) => (
                <option key={o.value} value={o.value}>
                  {o.label}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="mb-1.5 block text-xs font-medium uppercase tracking-wider text-stone-500">
              Approx. AUM band (optional)
            </label>
            <input
              value={aumBand}
              onChange={(e) => setAumBand(e.target.value)}
              className="w-full rounded-lg border border-stone-300 bg-white px-3 py-2 text-sm text-stone-900 placeholder:text-stone-400 focus:border-strat-mid focus:ring-strat-mid"
              placeholder="e.g. $50M–$200M"
            />
          </div>
          {error && <p className="text-sm text-red-600">{error}</p>}
          <button
            type="submit"
            disabled={loading || !name.trim()}
            className="w-full rounded-lg bg-strat-mid px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-strat-mid/90 disabled:opacity-50"
          >
            {loading ? (
              <Loader2 className="mx-auto h-4 w-4 animate-spin" />
            ) : (
              "Create Company"
            )}
          </button>
        </form>
      </div>
    </div>
  );
}
