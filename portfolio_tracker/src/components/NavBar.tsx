import { NavLink } from "react-router-dom";
import { useAuth } from "../context/useAuth";
import Logo from "./Logo";
import { FEATURES } from "../config/features";

const TABS = [
  { label: "Home", path: "/", show: FEATURES.home },
  { label: "Watchlist", path: "/watchlist", show: true },
  { label: "Portfolios", path: "/portfolio", show: FEATURES.portfolios },
  { label: "Industry", path: "/industry", show: FEATURES.industry },
  { label: "Charts", path: "/charts", show: FEATURES.charts },
].filter((tab) => tab.show);

export default function Navbar({ onAskBenji }: { onAskBenji: () => void }) {
  const { logout } = useAuth();

  return (
    <nav className="border-b border-line bg-white">
      <div className="mx-auto flex max-w-7xl flex-wrap items-center px-2 sm:gap-x-2 sm:px-6">
        <span className="mr-4 hidden sm:block"><Logo /></span>
        {TABS.map((tab) => (
          <NavLink
            key={tab.path}
            to={tab.path}
            end={tab.path === "/"}
            className={({ isActive }) =>
              `border-b-2 px-2.5 py-4 sm:px-4 font-medium transition-colors hover:bg-accent-soft hover:text-ink ${isActive ? "border-button text-ink" : "border-transparent text-muted"}`
            }
          >
            {tab.label}
          </NavLink>
        ))}
        <button onClick={onAskBenji} className="ml-auto px-2.5 py-4 font-medium text-muted transition-colors hover:bg-accent-soft hover:text-ink sm:px-4">
          Ask Benji
        </button>
        <button onClick={() => void logout()} className="px-2.5 py-4 font-medium text-muted transition-colors hover:bg-down-soft hover:text-down sm:px-4">
          Log out
        </button>
      </div>
    </nav>
  );
}
