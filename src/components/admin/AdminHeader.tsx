import { Link, useNavigate } from "react-router-dom";
import { useAuth } from "../../contexts/AuthContext";

export function AdminHeader() {
  const { user, signOut } = useAuth();
  const navigate = useNavigate();

  const handleSignOut = async () => {
    await signOut();
    navigate("/admin");
  };

  return (
    <header className="shrink-0 border-b border-strat-dark/30 bg-strat-black px-4 py-3">
      <div className="mx-auto flex max-w-6xl items-center justify-between">
        <div className="flex items-center gap-4">
          <Link to="/admin/dashboard" className="flex items-center gap-3">
            <img
              src="/stratiqai-logo.png"
              alt=""
              className="h-8 w-auto"
              onError={(e) => {
                (e.target as HTMLImageElement).style.display = "none";
                const fallback = (e.target as HTMLImageElement).nextElementSibling;
                if (fallback) (fallback as HTMLElement).classList.remove("hidden");
              }}
            />
            <span className="hidden text-lg font-semibold text-strat-light">StratiqAI</span>
          </Link>
          <span className="rounded bg-strat-dark/60 px-2 py-0.5 text-xs font-medium uppercase tracking-wider text-strat-light/90">
            Admin
          </span>
        </div>
        <div className="flex items-center gap-4">
          <span className="text-sm text-strat-muted">{user?.email}</span>
          <button
            onClick={handleSignOut}
            className="rounded-lg px-3 py-1.5 text-sm text-strat-muted transition-colors hover:bg-strat-dark/50 hover:text-white"
          >
            Sign Out
          </button>
        </div>
      </div>
    </header>
  );
}
