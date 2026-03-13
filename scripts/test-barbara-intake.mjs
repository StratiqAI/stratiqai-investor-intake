/**
 * Test Barbara intake: start → send messages (simulated investor) → end.
 * Reads .env from repo root for VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY.
 * Usage: node scripts/test-barbara-intake.mjs <participant_id>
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
  console.error("Usage: node scripts/test-barbara-intake.mjs <participant_id>");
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

// Simulated investor answers — one question at a time, covering experience → criteria → capital → decision → motivation
const userMessages = [
  "I'm a principal investing my own capital and a small family office. We focus on multifamily and industrial in the Sun Belt, typical check size $1–3M.",
  "Multifamily is required — we only do multifamily and industrial. Industrial is preferred but we’ll look at it. We’re not interested in office or retail.",
  "Geographically we need Texas, Florida, Georgia, and North Carolina. We prefer Atlanta and Dallas-Fort Worth. We exclude California and the Northeast.",
  "We target 15–18% IRR and around 2x equity multiple. We’re value-add, not core. Hold period usually 3–5 years.",
  "We have about $5–10M dry powder and want to deploy in the next 6–12 months. We prefer direct co-invest, not LP.",
  "I make the final call; my partner does the first pass on deals. We usually decide within two weeks if we have the materials.",
  "We’re looking because we just sold a couple of assets and want to put that capital back to work. We need better deal flow — we’re tired of seeing stuff too late.",
  "No, that covers it. Thanks.",
];

async function run() {
  console.log("Starting interview for participant:", participantId);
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
