import { NavLink } from "react-router-dom";
import { useAuth } from "../context/useAuth";
import { FEATURES } from "../config/features";

const TABS = [
  { label: "Home", path: "/", show: FEATURES.home },
  { label: "Watchlist", path: "/watchlist", show: true },
  { label: "Portfolios", path: "/portfolio", show: FEATURES.portfolios },
  { label: "Industry", path: "/industry", show: FEATURES.industry },
  { label: "Charts", path: "/charts", show: FEATURES.charts },
].filter((tab) => tab.show);

export default function Navbar() {
  const { logout } = useAuth();

  return (
    <nav className="border-b border-line bg-white">
      <div className="mx-auto flex max-w-7xl flex-wrap items-center gap-x-6 px-4 sm:px-6">
        <span className="mr-4 hidden text-xl font-bold tracking-tight sm:block">Investly</span>
        {TABS.map((tab) => (
          <NavLink
            key={tab.path}
            to={tab.path}
            end={tab.path === "/"}
            className={({ isActive }) =>
              `border-b-2 py-4 font-semibold transition-colors hover:text-ink ${isActive ? "border-accent text-accent" : "border-transparent text-muted"}`
            }
          >
            {tab.label}
          </NavLink>
        ))}
        <button onClick={() => void logout()} className="ml-auto py-4 font-semibold text-muted transition-colors hover:text-ink">
          Log out
        </button>
      </div>
    </nav>
  );
}
