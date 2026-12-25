import { NavLink } from "react-router-dom";
import Logo from "./Logo";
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
    <nav>
      <div className="mx-auto flex max-w-7xl flex-wrap items-center gap-x-2 px-4 pt-5 sm:px-6">
        <span className="mr-6 hidden sm:flex"><Logo /></span>
        {TABS.map((tab) => (
          <NavLink
            key={tab.path}
            to={tab.path}
            end={tab.path === "/"}
            className={({ isActive }) =>
              `inline-flex min-h-11 items-center rounded-full px-5 font-semibold transition-colors ${isActive ? "bg-butter text-ink" : "text-muted hover:bg-white hover:text-ink"}`
            }
          >
            {tab.label}
          </NavLink>
        ))}
        <button onClick={() => void logout()} className="ml-auto min-h-11 rounded-full px-4 font-semibold text-muted transition-colors hover:bg-white hover:text-ink">
          Log out
        </button>
      </div>
    </nav>
  );
}
