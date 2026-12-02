import { explainer } from "@/content/brain/explainer";
import { ReviewBadge } from "@/components/review-badge";

export function ExplainerSection() {
  return (
    <div className="flex flex-col gap-5">
      <h2 className="font-display text-xl font-bold tracking-tight">
        {explainer.title}
      </h2>
      {explainer.sections.map((s) => (
        <section key={s.title}>
          <h3 className="font-semibold">
            {s.title}
            <ReviewBadge reviewed={s.reviewed} />
          </h3>
          <p className="text-muted-foreground mt-1 text-pretty">{s.body}</p>
        </section>
      ))}
      <ul className="border-border/60 flex flex-col gap-1 border-t pt-4 text-sm">
        {explainer.sources.map((s) => (
          <li key={s.href}>
            <a
              href={s.href}
              className="text-muted-foreground hover:text-foreground focus-visible:ring-ring rounded underline underline-offset-4 focus-visible:ring-2 focus-visible:outline-none"
            >
              {s.label}
            </a>
          </li>
        ))}
      </ul>
    </div>
  );
}
