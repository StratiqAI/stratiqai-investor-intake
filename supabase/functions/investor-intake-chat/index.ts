/**
 * investor-intake-chat — StratiqAI Edge Function for Barbara (investor intake).
 * Actions: start | message | end. Resolves subscriber from participant; company_id may be null.
 */
import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "@supabase/supabase-js";
import { SYSTEM_PROMPT, buildOpeningMessage } from "./system-prompt.ts";
import { extractAndStore } from "./extraction.ts";

const DEBUG = Deno.env.get("DEBUG") !== "false";
function debug(label: string, ...args: unknown[]) {
  if (DEBUG) console.log(`[investor-intake-chat] ${label}`, ...args);
}

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

function jsonResponse(data: unknown, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: { ...corsHeaders, "Content-Type": "application/json" },
  });
}

function errorResponse(message: string, status = 400) {
  return jsonResponse({ error: message }, status);
}

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  if (req.method !== "POST") return errorResponse("Method not allowed", 405);

  try {
    const supabase = createClient(
      Deno.env.get("SUPABASE_URL") ?? "",
      Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? ""
    );
    const anthropicApiKey = Deno.env.get("ANTHROPIC_API_KEY");
    if (!anthropicApiKey) return errorResponse("ANTHROPIC_API_KEY not configured", 500);

    const body = await req.json();
    const { participant_id, message, action } = body;
    if (!participant_id) return errorResponse("participant_id is required");

    const { data: participant, error: pErr } = await supabase
      .from("participants")
      .select("*, companies(*)")
      .eq("id", participant_id)
      .single();

    if (pErr || !participant) {
      debug("participant not found", participant_id, pErr?.message);
      return errorResponse("Participant not found", 404);
    }

    const subscriberId = participant.subscriber_id;
    const companyId = participant.company_id ?? null;

    const { data: transcript } = await supabase
      .from("transcripts")
      .select("*")
      .eq("participant_id", participant_id)
      .order("created_at", { ascending: false })
      .limit(1)
      .single();

    if (action === "start") {
      if (transcript?.messages?.length > 0) {
        const last = transcript.messages[transcript.messages.length - 1];
        return jsonResponse({
          message: last?.content ?? "",
          transcript_id: transcript.id,
          status: "already_started",
        });
      }

      let hasContext = false;
      if (companyId) {
        const { data: ctx } = await supabase
          .from("organization_context")
          .select("context_text")
          .eq("company_id", companyId)
          .order("created_at", { ascending: false })
          .limit(1)
          .single();
        hasContext = !!ctx?.context_text;
      }

      const openingMessage = buildOpeningMessage(participant.name, hasContext);
      const messages = [{ role: "assistant", content: openingMessage, timestamp: new Date().toISOString() }];

      const { data: newTranscript, error: tErr } = await supabase
        .from("transcripts")
        .insert({ participant_id, messages, total_exchanges: 1 })
        .select()
        .single();

      if (tErr) return errorResponse("Failed to create transcript: " + tErr.message, 500);

      await supabase
        .from("participants")
        .update({ interview_status: "in_progress", interview_started_at: new Date().toISOString() })
        .eq("id", participant_id);

      return jsonResponse({
        message: openingMessage,
        transcript_id: newTranscript.id,
        status: "started",
      });
    }

    if (action === "end") {
      if (!transcript) return errorResponse("No active transcript to end.", 400);
      if (transcript.extraction_status === "completed") {
        return jsonResponse({
          message: "Interview already completed and data extracted.",
          transcript_id: transcript.id,
          extraction: { success: true, skipped: true },
          status: "completed",
        });
      }

      await supabase
        .from("participants")
        .update({ interview_status: "completed", interview_completed_at: new Date().toISOString() })
        .eq("id", participant_id);

      const extractionResult = await extractAndStore(
        supabase,
        anthropicApiKey,
        participant_id,
        subscriberId,
        companyId,
        transcript.id,
        transcript.messages
      );

      return jsonResponse({
        message: "Interview completed and data extracted.",
        transcript_id: transcript.id,
        extraction: extractionResult,
        status: "completed",
      });
    }

    if (!message) return errorResponse("message is required for chat");
    if (!transcript) return errorResponse("No active transcript. Call with action: 'start' first.", 400);

    const updatedMessages = [
      ...transcript.messages,
      { role: "user", content: message, timestamp: new Date().toISOString() },
    ];
    const claudeMessages = updatedMessages.map((m: { role: string; content: string }) => ({ role: m.role, content: m.content }));

    let systemPromptFull = SYSTEM_PROMPT;
    if (companyId) {
      const { data: ctx } = await supabase
        .from("organization_context")
        .select("context_text")
        .eq("company_id", companyId)
        .order("created_at", { ascending: false })
        .limit(1)
        .single();
      if (ctx?.context_text) {
        systemPromptFull += `\n\n## CROSS-PARTICIPANT CONTEXT FOR THIS ORGANIZATION\n\n${ctx.context_text}`;
      }
    }
    systemPromptFull += `\n\n## CURRENT PARTICIPANT\nName: ${participant.name}`;
    if (participant.role_title) systemPromptFull += `\nRole: ${participant.role_title}`;
    if (participant.companies?.name) systemPromptFull += `\nCompany: ${participant.companies.name}`;
    else if (!companyId) systemPromptFull += "\nCompany: Individual investor (no company)";

    const claudeResponse = await fetch("https://api.anthropic.com/v1/messages", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-api-key": anthropicApiKey,
        "anthropic-version": "2023-06-01",
      },
      body: JSON.stringify({
        model: "claude-haiku-4-5-20251001",
        max_tokens: 1024,
        system: systemPromptFull,
        messages: claudeMessages,
      }),
    });

    if (!claudeResponse.ok) {
      const err = await claudeResponse.text();
      debug("Claude API error", claudeResponse.status, err.slice(0, 500));
      return errorResponse("AI service error: " + err, 502);
    }

    const claudeData = await claudeResponse.json();
    const assistantMessage =
      claudeData.content
        ?.filter((b: { type: string }) => b.type === "text")
        .map((b: { text: string }) => b.text)
        .join("\n") || "I'm sorry, I couldn't generate a response.";

    const finalMessages = [
      ...updatedMessages,
      { role: "assistant", content: assistantMessage, timestamp: new Date().toISOString() },
    ];
    const assistantExchanges = finalMessages.filter((m: { role: string }) => m.role === "assistant").length;

    await supabase
      .from("transcripts")
      .update({ messages: finalMessages, total_exchanges: assistantExchanges })
      .eq("id", transcript.id);

    const lowerMsg = assistantMessage.toLowerCase();
    const isClosing =
      assistantExchanges >= 10 &&
      lowerMsg.includes("thank") &&
      (lowerMsg.includes("next steps") || lowerMsg.includes("opportunities") || lowerMsg.includes("match"));

    if (isClosing) {
      await supabase
        .from("participants")
        .update({ interview_status: "completed", interview_completed_at: new Date().toISOString() })
        .eq("id", participant_id);
      const extractResult = await extractAndStore(
        supabase,
        anthropicApiKey,
        participant_id,
        subscriberId,
        companyId,
        transcript.id,
        finalMessages
      );
      if (!extractResult.success) debug("Auto-extraction failed", extractResult.error);
    }

    return jsonResponse({
      message: assistantMessage,
      transcript_id: transcript.id,
      exchange_count: assistantExchanges,
      status: isClosing ? "completed" : "in_progress",
    });
  } catch (err) {
    debug("unhandled error", err);
    return errorResponse("Internal server error: " + (err as Error).message, 500);
  }
});
