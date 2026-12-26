import { useSyncExternalStore } from "react";

const query = window.matchMedia("(min-width: 1024px)");

const subscribe = (onChange: () => void) => {
  query.addEventListener("change", onChange);
  return () => query.removeEventListener("change", onChange);
};

/** True when there's room for the list and a stock side by side. Matches Tailwind's `lg`. */
export const useIsWide = () => useSyncExternalStore(subscribe, () => query.matches);
