export function EmptyState({ title, description, action = null }) {
  return (
    <div className="flex flex-col items-center justify-center rounded-[2px] border border-dashed border-[var(--pd-border-strong)] bg-[var(--pd-surface)] px-6 py-14 text-center">
      <div className="pd-tile-blue-cyan mb-4 flex h-10 w-10 items-center justify-center rounded-[2px] text-white">
        <svg
          className="h-5 w-5"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.8"
          aria-hidden="true"
        >
          <path strokeLinecap="round" strokeLinejoin="round" d="M3 12h4l3-7 4 14 3-7h4" />
        </svg>
      </div>
      <h3 className="font-serif-display text-2xl text-[var(--pd-text)]">{title}</h3>
      <p className="mt-2 max-w-md text-sm text-[var(--pd-text-muted)] [text-wrap:pretty]">
        {description}
      </p>
      {action ? <div className="mt-6">{action}</div> : null}
    </div>
  );
}
