import { useEffect, useState, useCallback } from "react";
import { supabase } from "../integrations/supabase/client";
import { AdminHeader } from "../components/admin/AdminHeader";
import { StatusBadge } from "../components/admin/StatusBadge";
import { ParticipantTable } from "../components/admin/ParticipantTable";
import { AddParticipantForm } from "../components/admin/AddParticipantForm";
import { TranscriptViewer } from "../components/admin/TranscriptViewer";
import { NewCompanyModal } from "../components/admin/NewCompanyModal";
import { NewIndividualModal } from "../components/admin/NewIndividualModal";
import { Plus, Loader2, Users, ChevronDown, Link, UserPlus } from "lucide-react";

interface Participant {
  id: string;
  name: string;
  role_title: string | null;
  interview_status: string;
  email: string | null;
  company_id: string | null;
  extraction_status?: string | null;
}

interface Company {
  id: string;
  name: string;
  org_type: string;
  approximate_aum_band: string | null;
  created_at: string;
}

export default function AdminDashboard() {
  const [subscriberId, setSubscriberId] = useState<string | null>(null);
  const [companies, setCompanies] = useState<Company[]>([]);
  const [participants, setParticipants] = useState<Participant[]>([]);
  const [exchangeCounts, setExchangeCounts] = useState<Record<string, number>>({});
  const [loading, setLoading] = useState(true);
  const [modalOpen, setModalOpen] = useState(false);
  const [individualModalOpen, setIndividualModalOpen] = useState(false);
  const [transcriptPid, setTranscriptPid] = useState<string | null>(null);
  const [openCompanies, setOpenCompanies] = useState<Record<string, boolean>>({});

  const fetchData = useCallback(async () => {
    setLoading(true);

    const { data: subRow } = await supabase
      .from("stratiqai_subscribers")
      .select("id")
      .single();

    if (subRow?.id) setSubscriberId(subRow.id);
    else {
      setLoading(false);
      return;
    }

    const [companyRes, participantRes] = await Promise.all([
      supabase
        .from("companies")
        .select("*")
        .order("created_at", { ascending: false }),
      supabase.from("participants").select("*"),
    ]);

    if (companyRes.error || participantRes.error) {
      setLoading(false);
      return;
    }

    const comps = (companyRes.data as Company[]) ?? [];
    const parts = (participantRes.data as Participant[]) ?? [];
    setCompanies(comps);
    setParticipants(parts);

    if (parts.length > 0) {
      const { data: transcripts } = await supabase
        .from("transcripts")
        .select("participant_id, total_exchanges, extraction_status")
        .in("participant_id", parts.map((p) => p.id));

      const counts: Record<string, number> = {};
      const extractionMap: Record<string, string | null> = {};
      transcripts?.forEach(
        (t: {
          participant_id: string;
          total_exchanges: number | null;
          extraction_status: string | null;
        }) => {
          counts[t.participant_id] = t.total_exchanges ?? 0;
          extractionMap[t.participant_id] = t.extraction_status ?? null;
        }
      );
      setExchangeCounts(counts);
      parts.forEach((p) => {
        (p as Participant).extraction_status = extractionMap[p.id] ?? null;
      });
      setParticipants([...parts]);
    }

    setLoading(false);
  }, []);

  useEffect(() => {
    fetchData();
  }, [fetchData]);

  const toggleCompany = (id: string) => {
    setOpenCompanies((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  const getCompanyParticipants = (companyId: string) =>
    participants.filter((p) => p.company_id === companyId);

  const getUnassignedParticipants = () =>
    participants.filter((p) => p.company_id == null);

  const getCompanyProgress = (companyId: string) => {
    const parts = getCompanyParticipants(companyId);
    if (parts.length === 0) return { total: 0, completed: 0 };
    const completed = parts.filter(
      (p) => p.interview_status === "completed"
    ).length;
    return { total: parts.length, completed };
  };

  const transcriptParticipantName =
    participants.find((p) => p.id === transcriptPid)?.name ?? "";

  const copyOnboardingLink = (companyId: string) => {
    const url = `${window.location.origin}/?company=${companyId}`;
    navigator.clipboard.writeText(url);
  };

  return (
    <div className="flex min-h-screen flex-col bg-stone-100">
      <AdminHeader />
      <main className="flex-1 px-4 py-8">
        <div className="mx-auto max-w-6xl">
          <div className="mb-6 flex items-center justify-between">
            <h1 className="text-2xl font-semibold text-stone-900">Investors</h1>
            <div className="flex items-center gap-2">
              <button
                onClick={() => setIndividualModalOpen(true)}
                disabled={!subscriberId}
                className="flex items-center gap-2 rounded-lg border border-stone-300 bg-white px-4 py-2 text-sm font-semibold text-stone-700 shadow-sm transition-colors hover:bg-stone-50 disabled:opacity-50"
              >
                <UserPlus className="h-4 w-4" />
                New individual
              </button>
              <button
                onClick={() => setModalOpen(true)}
                disabled={!subscriberId}
                className="flex items-center gap-2 rounded-lg bg-strat-mid px-4 py-2 text-sm font-semibold text-white shadow-sm transition-colors hover:bg-strat-mid/90 disabled:opacity-50"
              >
                <Plus className="h-4 w-4" />
                New company
              </button>
            </div>
          </div>

          {loading ? (
            <div className="flex justify-center py-16">
              <Loader2 className="h-8 w-8 animate-spin text-strat-mid" />
            </div>
          ) : companies.length === 0 && getUnassignedParticipants().length === 0 ? (
            <p className="py-16 text-center text-stone-500">
              No investors yet. Add a company or an individual to get started.
            </p>
          ) : (
            <div className="space-y-3">
              {companies.map((company) => {
                const { total, completed } = getCompanyProgress(company.id);
                const isOpen = openCompanies[company.id] ?? false;

                return (
                  <div
                    key={company.id}
                    className="overflow-hidden rounded-xl border border-stone-200 bg-white shadow-sm"
                  >
                    <button
                      type="button"
                      onClick={() => toggleCompany(company.id)}
                      className="flex w-full items-center justify-between px-5 py-4 text-left transition-colors hover:bg-stone-50"
                    >
                      <div className="flex items-center gap-3">
                        <ChevronDown
                          className={`h-4 w-4 shrink-0 text-stone-500 transition-transform ${
                            isOpen ? "rotate-0" : "-rotate-90"
                          }`}
                        />
                        <div>
                          <div className="flex items-center gap-2.5">
                            <span className="font-medium text-stone-900">
                              {company.name}
                            </span>
                            <StatusBadge type="company" value={company.org_type} />
                          </div>
                          <div className="mt-1 flex items-center gap-3 text-xs text-stone-500">
                            {company.approximate_aum_band && (
                              <span>{company.approximate_aum_band}</span>
                            )}
                            <span className="flex items-center gap-1">
                              <Users className="h-3 w-3" />
                              {total} participant{total !== 1 ? "s" : ""}
                            </span>
                            <span>
                              {completed}/{total} completed
                            </span>
                            <span>
                              {new Date(company.created_at).toLocaleDateString()}
                            </span>
                          </div>
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          copyOnboardingLink(company.id);
                        }}
                        className="flex items-center gap-1.5 rounded-lg border border-stone-300 px-3 py-1.5 text-xs text-stone-600 transition-colors hover:bg-stone-100"
                        title="Copy link (optional; share participant links from table)"
                      >
                        <Link className="h-3.5 w-3.5" />
                        Copy link
                      </button>
                    </button>

                    {isOpen && (
                      <div className="border-t border-stone-200 bg-stone-50/50 px-5 py-4 space-y-4">
                        <ParticipantTable
                          participants={getCompanyParticipants(company.id)}
                          exchangeCounts={exchangeCounts}
                          onViewTranscript={setTranscriptPid}
                          onUpdated={fetchData}
                        />
                        {subscriberId && (
                          <AddParticipantForm
                            companyId={company.id}
                            subscriberId={subscriberId}
                            onAdded={fetchData}
                          />
                        )}
                      </div>
                    )}
                  </div>
                );
              })}

              <div className="overflow-hidden rounded-xl border border-stone-200 bg-white shadow-sm">
                <button
                  type="button"
                  onClick={() =>
                    setOpenCompanies((prev) => ({
                      ...prev,
                      _none: !prev._none,
                    }))
                  }
                  className="flex w-full items-center justify-between px-5 py-4 text-left transition-colors hover:bg-stone-50"
                >
                  <div className="flex items-center gap-3">
                    <ChevronDown
                      className={`h-4 w-4 shrink-0 text-stone-500 transition-transform ${
                        openCompanies._none ? "rotate-0" : "-rotate-90"
                      }`}
                    />
                    <div>
                      <span className="font-medium text-stone-900">
                        Individual investors (no company)
                      </span>
                      <div className="mt-1 text-xs text-stone-500">
                        {getUnassignedParticipants().length} participant
                        {getUnassignedParticipants().length !== 1 ? "s" : ""}
                      </div>
                    </div>
                  </div>
                </button>
                {openCompanies._none && (
                  <div className="border-t border-stone-200 bg-stone-50/50 px-5 py-4 space-y-4">
                    <ParticipantTable
                      participants={getUnassignedParticipants()}
                      exchangeCounts={exchangeCounts}
                      onViewTranscript={setTranscriptPid}
                      onUpdated={fetchData}
                    />
                    {subscriberId && (
                      <AddParticipantForm
                        companyId={null}
                        subscriberId={subscriberId}
                        onAdded={fetchData}
                      />
                    )}
                  </div>
                )}
              </div>
            </div>
          )}
        </div>
      </main>

      {subscriberId && (
        <>
          <NewCompanyModal
            subscriberId={subscriberId}
            open={modalOpen}
            onOpenChange={setModalOpen}
            onCreated={fetchData}
          />
          <NewIndividualModal
            subscriberId={subscriberId}
            open={individualModalOpen}
            onOpenChange={setIndividualModalOpen}
            onCreated={fetchData}
          />
        </>
      )}

      <TranscriptViewer
        participantId={transcriptPid}
        participantName={transcriptParticipantName}
        onClose={() => setTranscriptPid(null)}
      />
    </div>
  );
}
