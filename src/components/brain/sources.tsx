import Link from "next/link";
import { brainIntro } from "@/content/brain/anatomy";
import type { Claim } from "@/content/brain/types";
import { authorsShort, references } from "@/lib/brain/references";

// "Sources" under a card: the publications behind its text, taken from
// sources/references.json (Crossref records), with a link to the data page.
export function Sources({ claims }: { claims: (Claim | undefined)[] }) {
  const given = claims.filter((c): c is Claim => Boolean(c));
  const keys = [...new Set(given.flatMap((c) => c.refs))];
  const method = given.some((c) => c.kind === "method");
  if (keys.length === 0 && !method) return null;

  return (
    <details className="group text-sm">
      <summary className="text-muted-foreground hover:text-foreground focus-visible:ring-ring w-fit cursor-pointer rounded underline underline-offset-4 focus-visible:ring-2 focus-visible:outline-none">
        {brainIntro.sources}
        {keys.length > 0 && ` (${keys.length})`}
      </summary>
      <ul className="text-muted-foreground mt-2 flex flex-col gap-2 text-xs">
        {keys.map((key) => {
          const ref = references[key];
          // verify.py fails when a key is missing; show it instead of hiding it.
          if (!ref) return <li key={key}>{key}</li>;
          return (
            <li key={key}>
              {authorsShort(ref)} ({ref.year}). {ref.title}.{" "}
              {ref.container && <em>{ref.container}</em>}{" "}
              <a
                href={ref.url}
                className="hover:text-foreground break-all underline underline-offset-2"
              >
                doi:{ref.doi}
              </a>
            </li>
          );
        })}
        {method && <li>{brainIntro.methodSource}</li>}
        <li>
          <Link
            href="/brain/data"
            className="text-foreground underline underline-offset-2"
          >
            {brainIntro.aboutData}
          </Link>
        </li>
      </ul>
    </details>
  );
}
