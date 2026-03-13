/**
 * Edge-case test for Barbara intake: vague answers, mixed required/preferred,
 * imprecise numbers, corrections, refusals, fuzzy motivation.
 * Usage: node scripts/test-barbara-edge.mjs <participant_id>
 */

import { readFileSync } from "fs";
import { resolve, dirname } from "path";
import { fileURLToPath } from "url";

const __dirname = dirname(fileURLToPath(import.meta.url));
const root = resolve(__dirname, "..");
const envPath = resolve(root, ".env");

function loadEnv() {
  try {
    const raw = readFileSync(envPath, "utf8");
    const env = {};
    for (const line of raw.split("\n")) {
      const m = line.match(/^([^#=]+)=(.*)$/);
      if (m) env[m[1].trim()] = m[2].trim().replace(/^["']|["']$/g, "");
    }
    return env;
  } catch (e) {
    console.error("Could not load .env:", e.message);
    process.exit(1);
  }
}

const env = loadEnv();
const baseUrl = env.VITE_SUPABASE_URL || process.env.VITE_SUPABASE_URL;
const anonKey = env.VITE_SUPABASE_ANON_KEY || process.env.VITE_SUPABASE_ANON_KEY;
if (!baseUrl || !anonKey) {
  console.error("Set VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY in .env or env.");
  process.exit(1);
}

const participantId = process.argv[2];
if (!participantId) {
  console.error("Usage: node scripts/test-barbara-edge.mjs <participant_id>");
  process.exit(1);
}

const apiUrl = `${baseUrl.replace(/\/$/, "")}/functions/v1/investor-intake-chat`;
const headers = {
  "Content-Type": "application/json",
  Authorization: `Bearer ${anonKey}`,
  apikey: anonKey,
};

async function post(body) {
  const res = await fetch(apiUrl, { method: "POST", headers, body: JSON.stringify(body) });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error || `HTTP ${res.status}`);
  return data;
}

// Edge cases: vague role, preferences-only, imprecise numbers, geographic exception, correction, short refusal, fuzzy motivation
const userMessages = [
  "We're kind of a family office but we also allocate for a couple of outside families. It's a bit of everything.",
  "We're pretty flexible on asset type. We like multifamily the most, would look at industrial. Office and retail we'd rather not. No strict must-haves.",
  "Geographically we're open to a lot. We don't want California — actually wait, we'd consider San Diego. And we're not interested in the Northeast.",
  "We don't have a hard number. Something in the high teens for IRR would be nice, maybe 1.8x to 2.2x equity multiple. We're more value-add than core.",
  "Check size really depends on the deal. Usually somewhere between 500k and 2 million but we've gone higher.",
  "We have some dry powder, not a fixed amount. Probably deploy over the next year or so. We do both LP and direct — whatever fits the deal.",
  "I run the book, my CIO does the first cut. We can move fast if we like something, maybe a couple weeks.",
  "We're not in a huge rush. Just keeping our options open and want to see what's out there. We've looked at a few things that didn't fit.",
  "That's all I've got.",
];

async function run() {
  console.log("Edge-case test — participant:", participantId);
  const startData = await post({ participant_id: participantId, action: "start" });
  console.log("Start:", startData.status, "—", startData.message?.slice(0, 80) + "...");

  for (let i = 0; i < userMessages.length; i++) {
    const msg = userMessages[i];
    const data = await post({ participant_id: participantId, action: "message", message: msg });
    console.log(`Message ${i + 1} →`, data.status, "| Barbara:", data.message?.slice(0, 60) + (data.message?.length > 60 ? "…" : ""));
    if (data.status === "completed") {
      console.log("(Barbara closed the interview.)");
      break;
    }
  }

  console.log("Ending interview...");
  const endData = await post({ participant_id: participantId, action: "end" });
  console.log("End:", endData.status, "| Extraction:", endData.extraction?.success ? "OK" : endData.extraction?.error || "—");
  console.log("\nDone. Check admin dashboard for transcript and extraction.");
}

run().catch((e) => {
  console.error(e);
  process.exit(1);
});
