/** The Investly name with its mark: a price that falls, turns, and ends in the dot where the email goes out. */
export default function Logo({ large = false }: { large?: boolean }) {
  return (
    <span className={`inline-flex items-center font-bold tracking-tight ${large ? "gap-2.5 text-3xl lg:gap-3 lg:text-4xl" : "gap-2 text-xl"}`}>
      {/* The browser tab icon, public/favicon.svg, is a version of this. */}
      <svg viewBox="0 0 40 40" aria-hidden="true" className="h-[1.1em] w-[1.1em] shrink-0" fill="none" strokeWidth="5" strokeLinecap="round" strokeLinejoin="round">
        <polyline points="3,9 12,17 18,29" className="stroke-ink" />
        <polyline points="18,29 28,20" className="stroke-accent" />
        <circle cx="32" cy="14" r="6.5" className="fill-accent" />
      </svg>
      Investly
    </span>
  );
}
