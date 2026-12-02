import Link from "next/link";
import { brainIntro } from "@/content/brain/anatomy";
import { explainer } from "@/content/brain/explainer";
import { Sources } from "./sources";

export function ExplainerSection() {
  return (
    <div className="flex flex-col gap-5">
      <h2 className="font-display text-xl font-bold tracking-tight">
        {explainer.title}
      </h2>
      {explainer.sections.map((s) => (
        <section key={s.id} className="flex flex-col gap-1.5">
          <h3 className="font-semibold">{s.title}</h3>
          <p className="text-muted-foreground text-pretty">{s.text}</p>
          <Sources claims={[s]} />
        </section>
      ))}
      <p className="border-border/60 border-t pt-4 text-sm">
        <Link
          href="/brain/data"
          className="text-muted-foreground hover:text-foreground focus-visible:ring-ring rounded underline underline-offset-4 focus-visible:ring-2 focus-visible:outline-none"
        >
          {brainIntro.aboutData}
        </Link>
      </p>
    </div>
  );
}
