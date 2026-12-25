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
    <nav className="border-b border-gray-300 bg-white">
      <div className="mx-auto flex max-w-4xl flex-wrap items-center gap-x-1 px-4 sm:gap-x-3">
        <span className="mr-4 hidden text-xl font-bold sm:block">Investly</span>
        {TABS.map((tab) => (
          <NavLink
            key={tab.path}
            to={tab.path}
            end={tab.path === "/"}
            className={({ isActive }) =>
              `border-b-4 px-3 py-4 text-lg hover:bg-gray-100 ${
                isActive ? "border-blue-700 font-bold text-gray-900" : "border-transparent font-medium text-gray-700"
              }`
            }
          >
            {tab.label}
          </NavLink>
        ))}
        <button onClick={() => void logout()} className="ml-auto px-3 py-4 text-lg font-medium text-gray-700 hover:bg-gray-100">
          Log out
        </button>
      </div>
    </nav>
  );
}
