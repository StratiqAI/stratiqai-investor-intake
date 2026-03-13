/**
 * StratiqAI investor intake extraction.
 * Reads transcript, calls Claude (Sonnet) with strict JSON schema, deletes prior extraction for participant, inserts into extraction tables.
 * Idempotent per transcript (extraction_status claim).
 */
import type { SupabaseClient } from "@supabase/supabase-js";

const DEBUG = Deno.env.get("DEBUG") !== "false";
function debug(label: string, ...args: unknown[]) {
  if (DEBUG) console.log(`[extraction] ${label}`, ...args);
}

const EXTRACTION_TABLES = [
  "experience",
  "investment_criteria",
  "geographic_locations",
  "investor_asset_types",
  "capital_availability",
  "decision_process",
  "key_quotes",
  "motivation",
];

function toNum(v: unknown): number | null {
  if (v == null || v === "") return null;
  const n = Number(v);
  return Number.isFinite(n) ? n : null;
}

const EXTRACTION_PROMPT = `You are a structured data extraction engine. You will be given a full interview transcript between Barbara (AI) and a CRE investor. Extract ALL factual information into the following JSON schema.

IMPORTANT: Use only the allowed enum values where specified. If unknown, use null. Do not invent values.

Return a single JSON object with these keys:

{
  "participant_update": {
    "role_classification": "capital_allocator" | "principal" | "family_office" | "institutional" | "lp" | "other" | null,
    "role_title": string | null,
    "years_in_cre": number | null,
    "aum_band": string | null
  },
  "experience": {
    "asset_types": string[],
    "geographic_focus": string[],
    "years_in_cre": number | null,
    "typical_hold_period": string | null,
    "typical_deal_size_band": string | null,
    "prior_roles": string[]
  },
  "investment_criteria": {
    "target_irr_min": number | null,
    "target_irr_max": number | null,
    "equity_multiple_min": number | null,
    "risk_tolerance": "core" | "value_add" | "opportunistic" | "other" | null,
    "min_check_size": number | null,
    "max_check_size": number | null,
    "preferred_structures": string[],
    "required_asset_types": string[],
    "preferred_asset_types": string[],
    "required_regions": string[],
    "preferred_regions": string[]
  },
  "geographic_locations": [
    {
      "region_or_msa": string,
      "requirement_level": "required" | "preferred" | "excluded",
      "notes": string | null
    }
  ],
  "asset_types": [
    {
      "asset_type": string,
      "sub_type": string | null,
      "min_size": number | null,
      "max_size": number | null,
      "requirement_level": "required" | "preferred",
      "notes": string | null
    }
  ],
  "capital_availability": {
    "dry_powder_band": string | null,
    "timeline_to_deploy": string | null,
    "co_invest_preference": string | null,
    "lp_preference": string | null
  },
  "decision_process": {
    "who_decides": string[],
    "typical_timeline_days": number | null,
    "key_drivers": string[]
  },
  "key_quotes": [
    { "quote": string, "context": string | null, "significance": string | null }
  ],
  "motivation": {
    "trigger_event": string | null,
    "urgency_level": string | null,
    "what_they_need": string | null,
    "previous_attempts": string[]
  },
  "narrative_insights": string | null
}

Rules:
- Extract only what was stated or clearly implied. Do not fabricate.
- For arrays use [] when none mentioned, not null.
- required_asset_types / preferred_asset_types and required_regions / preferred_regions must be populated from "must have" vs "nice to have" answers.
- narrative_insights: 2–4 sentences on anything important that doesn't fit above. Null only if everything is captured in structured fields.
- Return ONLY the JSON object. No markdown, no explanation.`;

export async function extractAndStore(
  supabase: SupabaseClient,
  anthropicApiKey: string,
  participantId: string,
  subscriberId: string,
  companyId: string | null,
  transcriptId: string,
  messages: Array<{ role: string; content: string }>
): Promise<{ success: boolean; skipped?: boolean; error?: string }> {
  debug("extractAndStore", { participantId, subscriberId, transcriptId, messageCount: messages.length });
  try {
    const { data: transcript } = await supabase
      .from("transcripts")
      .select("extraction_status")
      .eq("id", transcriptId)
      .single();

    if (transcript?.extraction_status === "completed" || transcript?.extraction_status === "in_progress") {
      debug("skipped: already", transcript.extraction_status);
      return { success: true, skipped: true };
    }

    const { data: claimed, error: claimErr } = await supabase
      .from("transcripts")
      .update({ extraction_status: "in_progress" })
      .eq("id", transcriptId)
      .is("extraction_status", null)
      .select("id")
      .single();

    if (claimErr || !claimed) {
      debug("skipped: could not claim", transcriptId);
      return { success: true, skipped: true };
    }

    const transcriptText = messages
      .map((m) => `${m.role.toUpperCase()}: ${m.content}`)
      .join("\n\n");

    const response = await fetch("https://api.anthropic.com/v1/messages", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-api-key": anthropicApiKey,
        "anthropic-version": "2023-06-01",
      },
      body: JSON.stringify({
        model: "claude-sonnet-4-20250514",
        max_tokens: 8192,
        system: EXTRACTION_PROMPT,
        messages: [
          { role: "user", content: `Extract structured data from this investor intake transcript:\n\n${transcriptText}` },
        ],
      }),
    });

    if (!response.ok) {
      const err = await response.text();
      debug("Claude API error", response.status, err.slice(0, 500));
      await supabase.from("transcripts").update({ extraction_status: null }).eq("id", transcriptId);
      return { success: false, error: "Extraction API failed: " + err };
    }

    const data = await response.json();
    const rawText = data.content
      ?.filter((b: { type: string }) => b.type === "text")
      .map((b: { text: string }) => b.text)
      .join("") || "";

    let extracted: Record<string, unknown>;
    try {
      const cleaned = rawText.replace(/```json\n?/g, "").replace(/```\n?/g, "").trim();
      extracted = JSON.parse(cleaned);
    } catch (parseErr) {
      debug("parse failed", String(parseErr));
      await supabase.from("transcripts").update({ extraction_status: null }).eq("id", transcriptId);
      return { success: false, error: "Failed to parse extraction JSON" };
    }

    for (const table of EXTRACTION_TABLES) {
      await supabase.from(table).delete().eq("participant_id", participantId);
    }

    const errors: string[] = [];

    if (extracted.participant_update || extracted.narrative_insights) {
      const pu = (extracted.participant_update || {}) as Record<string, unknown>;
      const updateFields: Record<string, unknown> = {};
      if (pu.role_classification != null) updateFields.role_classification = pu.role_classification;
      if (pu.role_title != null) updateFields.role_title = pu.role_title;
      const yearsInCre = toNum(pu.years_in_cre);
      if (yearsInCre != null) updateFields.years_in_cre = yearsInCre;
      if (pu.aum_band != null) updateFields.aum_band = pu.aum_band;
      if (extracted.narrative_insights != null) updateFields.narrative_insights = extracted.narrative_insights;
      if (Object.keys(updateFields).length > 0) {
        const { error } = await supabase.from("participants").update(updateFields).eq("id", participantId);
        if (error) errors.push("participants: " + error.message);
      }
    }

    if (extracted.experience) {
      const e = extracted.experience as Record<string, unknown>;
      const { error } = await supabase.from("experience").insert({
        participant_id: participantId,
        subscriber_id: subscriberId,
        asset_types: e.asset_types || [],
        geographic_focus: e.geographic_focus || [],
        years_in_cre: toNum(e.years_in_cre),
        typical_hold_period: e.typical_hold_period || null,
        typical_deal_size_band: e.typical_deal_size_band || null,
        prior_roles: e.prior_roles || [],
      });
      if (error) errors.push("experience: " + error.message);
    }

    if (extracted.investment_criteria) {
      const ic = extracted.investment_criteria as Record<string, unknown>;
      const { error } = await supabase.from("investment_criteria").insert({
        participant_id: participantId,
        subscriber_id: subscriberId,
        target_irr_min: toNum(ic.target_irr_min),
        target_irr_max: toNum(ic.target_irr_max),
        equity_multiple_min: toNum(ic.equity_multiple_min),
        risk_tolerance: ic.risk_tolerance || null,
        min_check_size: toNum(ic.min_check_size),
        max_check_size: toNum(ic.max_check_size),
        preferred_structures: ic.preferred_structures || [],
        required_asset_types: ic.required_asset_types || [],
        preferred_asset_types: ic.preferred_asset_types || [],
        required_regions: ic.required_regions || [],
        preferred_regions: ic.preferred_regions || [],
      });
      if (error) errors.push("investment_criteria: " + error.message);
    }

    if (Array.isArray(extracted.geographic_locations) && extracted.geographic_locations.length > 0) {
      const rows = (extracted.geographic_locations as Record<string, unknown>[]).map((g) => ({
        participant_id: participantId,
        subscriber_id: subscriberId,
        region_or_msa: g.region_or_msa || "",
        requirement_level: g.requirement_level || "preferred",
        notes: g.notes || null,
      }));
      const { error } = await supabase.from("geographic_locations").insert(rows);
      if (error) errors.push("geographic_locations: " + error.message);
    }

    if (Array.isArray(extracted.asset_types) && extracted.asset_types.length > 0) {
      const rows = (extracted.asset_types as Record<string, unknown>[]).map((a) => ({
        participant_id: participantId,
        subscriber_id: subscriberId,
        asset_type: a.asset_type || "",
        sub_type: a.sub_type || null,
        min_size: toNum(a.min_size),
        max_size: toNum(a.max_size),
        requirement_level: a.requirement_level || "preferred",
        notes: a.notes || null,
      }));
      const { error } = await supabase.from("investor_asset_types").insert(rows);
      if (error) errors.push("investor_asset_types: " + error.message);
    }

    if (extracted.capital_availability) {
      const ca = extracted.capital_availability as Record<string, unknown>;
      const { error } = await supabase.from("capital_availability").insert({
        participant_id: participantId,
        subscriber_id: subscriberId,
        dry_powder_band: ca.dry_powder_band || null,
        timeline_to_deploy: ca.timeline_to_deploy || null,
        co_invest_preference: ca.co_invest_preference || null,
        lp_preference: ca.lp_preference || null,
      });
      if (error) errors.push("capital_availability: " + error.message);
    }

    if (extracted.decision_process) {
      const dp = extracted.decision_process as Record<string, unknown>;
      const { error } = await supabase.from("decision_process").insert({
        participant_id: participantId,
        subscriber_id: subscriberId,
        who_decides: dp.who_decides || [],
        typical_timeline_days: toNum(dp.typical_timeline_days),
        key_drivers: dp.key_drivers || [],
      });
      if (error) errors.push("decision_process: " + error.message);
    }

    if (Array.isArray(extracted.key_quotes) && extracted.key_quotes.length > 0) {
      const rows = (extracted.key_quotes as Record<string, unknown>[]).map((q) => ({
        participant_id: participantId,
        subscriber_id: subscriberId,
        quote: q.quote || "",
        context: q.context || null,
        significance: q.significance || null,
      }));
      const { error } = await supabase.from("key_quotes").insert(rows);
      if (error) errors.push("key_quotes: " + error.message);
    }

    if (extracted.motivation) {
      const m = extracted.motivation as Record<string, unknown>;
      const { error } = await supabase.from("motivation").insert({
        participant_id: participantId,
        subscriber_id: subscriberId,
        trigger_event: m.trigger_event || null,
        urgency_level: m.urgency_level || null,
        what_they_need: m.what_they_need || null,
        previous_attempts: m.previous_attempts || [],
      });
      if (error) errors.push("motivation: " + error.message);
    }

    if (errors.length > 0) {
      await supabase.from("transcripts").update({ extraction_status: null }).eq("id", transcriptId);
      return { success: false, error: errors.join("; ") };
    }

    await supabase.from("transcripts").update({ extraction_status: "completed" }).eq("id", transcriptId);
    debug("extraction completed", transcriptId);
    return { success: true };
  } catch (err) {
    debug("extraction failed", err);
    await supabase.from("transcripts").update({ extraction_status: null }).eq("id", transcriptId);
    return { success: false, error: (err as Error).message };
  }
}
