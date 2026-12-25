/** A small smiling face whose smile is a rising price line. */
export default function Logo() {
  return (
    <span className="inline-flex items-center gap-2.5 font-display text-2xl font-bold tracking-tight">
      <svg width="36" height="36" viewBox="0 0 36 36" aria-hidden="true">
        <rect width="36" height="36" rx="12" fill="#ffd75e" />
        <g fill="none" stroke="#1d2b53" strokeWidth="2.75" strokeLinecap="round" strokeLinejoin="round">
          <path d="M12.5 12v1.5M21.5 12v1.5" />
          <path d="M9 20.5c3 6 10 6.500 17.500-1.500M22 18.500l4.500 0 0 4.500" />
        </g>
      </svg>
      Investly
    </span>
  );
}
