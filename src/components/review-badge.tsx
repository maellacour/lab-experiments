// Development-only marker for drafted copy that Maël has not approved yet.
// Renders nothing in production builds.
export function ReviewBadge({ reviewed }: { reviewed: boolean }) {
  if (reviewed || process.env.NODE_ENV !== "development") return null;
  return (
    <span className="ml-2 inline-block rounded-full border border-amber-500/50 bg-amber-500/10 px-2 py-0.5 align-middle font-mono text-[0.65rem] font-normal tracking-normal text-amber-600 dark:text-amber-400">
      needs review
    </span>
  );
}
