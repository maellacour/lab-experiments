import { RotateCcw } from "lucide-react";
import type { Surface } from "@/lib/brain/load";
import { VIEWS, type ViewId } from "@/lib/brain/views";
import { cn } from "@/lib/utils";

const SURFACES: { id: Surface; label: string }[] = [
  { id: "pial", label: "Folded" },
  { id: "inflated", label: "Inflated" },
];

export function ViewControls({
  surface,
  onSurface,
  view,
  onView,
  onReset,
}: {
  surface: Surface;
  onSurface: (s: Surface) => void;
  view: ViewId;
  onView: (v: ViewId) => void;
  onReset: () => void;
}) {
  return (
    <div className="border-border/60 bg-background/75 flex flex-wrap items-center gap-2 rounded-2xl border p-1.5 shadow-lg backdrop-blur-md lg:flex-nowrap lg:rounded-full">
      <div
        role="radiogroup"
        aria-label="Surface"
        className="bg-muted/60 flex rounded-full p-0.5"
      >
        {SURFACES.map((s) => (
          <button
            key={s.id}
            role="radio"
            aria-checked={surface === s.id}
            onClick={() => onSurface(s.id)}
            className={cn(
              "focus-visible:ring-ring rounded-full px-3 py-1 text-sm font-medium transition-colors focus-visible:ring-2 focus-visible:outline-none",
              surface === s.id
                ? "bg-background text-foreground shadow-sm"
                : "text-muted-foreground hover:text-foreground",
            )}
          >
            {s.label}
          </button>
        ))}
      </div>

      <label className="text-muted-foreground flex items-center gap-1.5 text-sm">
        <span className="sr-only lg:not-sr-only">View</span>
        <select
          value={view}
          onChange={(e) => onView(e.target.value as ViewId)}
          className="bg-muted/60 text-foreground focus-visible:ring-ring rounded-full px-3 py-1 text-sm font-medium focus-visible:ring-2 focus-visible:outline-none"
        >
          {(Object.keys(VIEWS) as ViewId[]).map((id) => (
            <option key={id} value={id}>
              {VIEWS[id].label}
            </option>
          ))}
        </select>
      </label>

      <button
        onClick={onReset}
        aria-label="Reset view"
        title="Reset view"
        className="text-muted-foreground hover:text-foreground hover:bg-muted focus-visible:ring-ring ml-auto grid size-8 place-items-center rounded-full transition-colors focus-visible:ring-2 focus-visible:outline-none"
      >
        <RotateCcw className="size-4" />
      </button>
    </div>
  );
}
