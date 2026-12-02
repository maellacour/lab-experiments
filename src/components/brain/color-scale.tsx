import { activitiesIntro } from "@/content/brain/activities";
import type { ActivitiesDoc } from "@/lib/brain/activities";

/** The activation colour bar with its z range, same for every map. */
export function ColorScale({ doc }: { doc: ActivitiesDoc }) {
  return (
    <div>
      <div
        aria-hidden
        className="h-2 rounded-full"
        style={{
          background: `linear-gradient(to right, ${doc.colormap.stops.join(", ")})`,
        }}
      />
      <div className="text-muted-foreground mt-1 flex justify-between font-mono text-[0.7rem]">
        <span>
          {activitiesIntro.legendLow} · z {doc.normalisation.zMin}
        </span>
        <span>
          z ≥ {doc.normalisation.zMax} · {activitiesIntro.legendHigh}
        </span>
      </div>
    </div>
  );
}
