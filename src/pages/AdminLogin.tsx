import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { useAuth } from "../contexts/AuthContext";
import { hasSupabaseConfig } from "../integrations/supabase/client";
import { Loader2, AlertCircle } from "lucide-react";

function getLoginErrorMessage(err: unknown): string {
  const msg = err instanceof Error ? err.message : String(err);
  if (msg.toLowerCase().includes("failed to fetch") || msg.toLowerCase().includes("network")) {
    return "Can't reach Supabase. Check .env has VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY, restart the dev server, and that the URL is correct (e.g. https://YOUR-PROJECT.supabase.co).";
  }
  return msg || "Invalid credentials";
}

export default function AdminLogin() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const { signIn, session } = useAuth();
  const navigate = useNavigate();

  if (session) {
    navigate("/admin/dashboard", { replace: true });
    return null;
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError("");
    try {
      await signIn(email, password);
      navigate("/admin/dashboard");
    } catch (err: unknown) {
      setError(getLoginErrorMessage(err));
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="flex min-h-screen items-center justify-center bg-strat-black px-6 sm:px-8">
      <div className="w-full max-w-md space-y-8 text-center">
        <div className="flex flex-col items-center gap-4">
          <img
            src="/stratiqai-logo.png"
            alt="StratiqAI"
            className="h-20 w-auto sm:h-24"
            onError={(e) => {
              (e.target as HTMLImageElement).style.display = "none";
              const fallback = (e.target as HTMLImageElement).nextElementSibling;
              if (fallback) (fallback as HTMLElement).classList.remove("hidden");
            }}
          />
          <span className="hidden text-3xl font-semibold text-strat-light sm:text-4xl">StratiqAI</span>
          <div className="space-y-1">
            <h1 className="text-xl font-semibold tracking-tight text-white">
              Investor Intake
            </h1>
            <p className="text-sm text-strat-muted">Admin sign in</p>
          </div>
        </div>

        <div className="rounded-xl border border-strat-dark/50 bg-strat-dark/20 p-6 shadow-xl">
          {!hasSupabaseConfig && (
            <div className="mb-4 rounded-lg border border-amber-500/40 bg-amber-500/10 px-4 py-3 text-sm text-amber-200">
              Add VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY to a <code className="rounded bg-amber-500/20 px-1">.env</code> file (see .env.example), then restart the dev server.
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4 text-left">
            <div>
              <label className="mb-1.5 block text-xs font-medium uppercase tracking-wider text-strat-muted">
                Email
              </label>
              <input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="w-full rounded-lg border border-strat-dark/60 bg-strat-black/50 px-4 py-3 text-sm text-white placeholder:text-strat-muted focus:border-strat-mid focus:ring-strat-mid"
                placeholder="admin@example.com"
                required
              />
            </div>
            <div>
              <label className="mb-1.5 block text-xs font-medium uppercase tracking-wider text-strat-muted">
                Password
              </label>
              <input
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="w-full rounded-lg border border-strat-dark/60 bg-strat-black/50 px-4 py-3 text-sm text-white placeholder:text-strat-muted focus:border-strat-mid focus:ring-strat-mid"
                placeholder="••••••••"
                required
              />
            </div>

            {error && (
              <div className="flex items-center gap-2 rounded-lg border border-red-500/40 bg-red-500/10 px-4 py-3 text-sm text-red-200">
                <AlertCircle className="h-4 w-4 shrink-0" />
                {error}
              </div>
            )}

            <button
              type="submit"
              disabled={loading}
              className="w-full rounded-lg bg-strat-mid px-6 py-3 text-sm font-semibold text-white transition-colors hover:bg-strat-mid/90 disabled:opacity-50"
            >
              {loading ? (
                <Loader2 className="mx-auto h-5 w-5 animate-spin" />
              ) : (
                "Sign In"
              )}
            </button>
          </form>
        </div>
      </div>
    </div>
  );
}
