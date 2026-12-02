import type { Metadata } from "next";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { PageShell } from "@/components/layout/page-shell";
import { activities } from "@/content/brain/activities";
import { dataPage as t } from "@/content/brain/data-page";
import dataSteps from "@/content/brain/data-steps.json";
import { explainer } from "@/content/brain/explainer";
import { site } from "@/content/site";
import { allClaims } from "@/lib/brain/claims";
import { loadProvenance } from "@/lib/brain/provenance";
import { references, type Reference } from "@/lib/brain/references";

export const metadata: Metadata = {
  title: t.title,
  description: t.intro,
  alternates: { canonical: "/brain/data" },
};

const repo = site.footer.source;
const link =
  "hover:text-foreground focus-visible:ring-ring rounded underline underline-offset-4 focus-visible:ring-2 focus-visible:outline-none";

function Citation({ reference }: { reference: Reference }) {
  const names = reference.authors.map((a) => a.family);
  const authors = names.length > 2 ? `${names[0]} et al.` : names.join(" and ");
  return (
    <>
      {authors} ({reference.year}). {reference.title}.{" "}
      {reference.container && <em>{reference.container}</em>}
      {reference.volume && ` ${reference.volume}`}
      {reference.pages && `, ${reference.pages}`}.{" "}
      <a href={reference.url} className={`${link} break-all`}>
        doi:{reference.doi}
      </a>
    </>
  );
}

function Heading({ id, children }: { id: string; children: React.ReactNode }) {
  return (
    <h2
      id={id}
      className="font-display scroll-mt-24 text-2xl font-bold tracking-tight sm:text-3xl"
    >
      {children}
    </h2>
  );
}

export default function BrainDataPage() {
  const { registry, derived, lockedFiles, activities: data } = loadProvenance();
  const commit = derived.built_from.commit;
  const count = (status: string) =>
    allClaims.filter((c) => c.status === status).length;
  const sorted = Object.values(references).sort((a, b) =>
    a.key.localeCompare(b.key),
  );

  return (
    <PageShell>
      <article className="flex max-w-3xl flex-col gap-14 py-8 sm:py-14">
        <header>
          <Link
            href="/brain"
            className={`text-muted-foreground inline-flex items-center gap-1.5 text-sm ${link}`}
          >
            <ArrowLeft aria-hidden className="size-4" />
            {t.back}
          </Link>
          <p className="text-primary mt-6 font-mono text-sm tracking-widest uppercase">
            {t.eyebrow}
          </p>
          <h1 className="font-display mt-3 text-4xl leading-[1.05] font-bold tracking-tight sm:text-5xl">
            {t.title}
          </h1>
          <p className="text-muted-foreground mt-5 text-lg text-pretty">
            {t.intro}
          </p>
          <p className="mt-3 text-sm font-medium">{t.notClinical}</p>
        </header>

        <section aria-labelledby="sources" className="flex flex-col gap-6">
          <Heading id="sources">{t.sourcesTitle}</Heading>
          <ul className="flex flex-col gap-4">
            {registry.map((source) => (
              <li
                key={source.id}
                id={`source-${source.id}`}
                className="border-border/60 bg-card/40 scroll-mt-24 rounded-2xl border p-5"
              >
                <h3 className="font-display text-lg font-bold tracking-tight">
                  {source.name}
                </h3>
                <p className="text-muted-foreground mt-1 font-mono text-xs">
                  {source.kind} ·{" "}
                  {source.redistributed ? t.shipped : t.notShipped}
                </p>
                <dl className="mt-3 grid gap-x-4 gap-y-2 text-sm sm:grid-cols-[7rem_1fr]">
                  <dt className="text-muted-foreground">{t.usedFor}</dt>
                  <dd>{source.used_for}</dd>
                  <dt className="text-muted-foreground">{t.from}</dt>
                  <dd>
                    {source.publisher}.{" "}
                    <a href={source.homepage} className={`${link} break-all`}>
                      {source.homepage.replace("https://", "")}
                    </a>
                  </dd>
                  <dt className="text-muted-foreground">{t.version}</dt>
                  <dd className="break-words">{source.version}</dd>
                  <dt className="text-muted-foreground">{t.licence}</dt>
                  <dd>
                    <a
                      href={`${repo}/blob/main/sources/${source.licence.text_file}`}
                      className={`font-mono text-xs ${link}`}
                    >
                      {source.licence.spdx}
                    </a>
                    <span className="text-muted-foreground">
                      {" "}
                      · {t.asStated}: “{source.licence.as_stated}”
                    </span>
                  </dd>
                </dl>
                {source.citation_keys.length > 0 && (
                  <ul className="text-muted-foreground mt-3 flex flex-col gap-1 text-sm">
                    {source.citation_keys.map((key) => (
                      <li key={key}>
                        <Citation reference={references[key]} />
                      </li>
                    ))}
                  </ul>
                )}
              </li>
            ))}
          </ul>
        </section>

        <section aria-labelledby="steps" className="flex flex-col gap-5">
          <Heading id="steps">{t.stepsTitle}</Heading>
          <p className="text-muted-foreground">
            {t.model}: {data.model.name} {data.model.version}, {t.trainedOn}{" "}
            {data.model.corpusStudies.toLocaleString("en")} {t.studies}.
          </p>
          <ol className="flex list-decimal flex-col gap-3 pl-5">
            {dataSteps.steps.map((step) => (
              <li key={step.id} className="text-pretty">
                {step.text}
              </li>
            ))}
          </ol>
        </section>

        <section aria-labelledby="queries" className="flex flex-col gap-5">
          <Heading id="queries">{t.queriesTitle}</Heading>
          <p className="text-muted-foreground">{t.queriesIntro}</p>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="text-muted-foreground font-mono text-xs uppercase">
                <tr>
                  <th scope="col" className="py-2 pr-4 font-normal">
                    {t.activity}
                  </th>
                  <th scope="col" className="py-2 font-normal">
                    {t.query}
                  </th>
                </tr>
              </thead>
              <tbody>
                {data.activities.map((a) => (
                  <tr key={a.id} className="border-border/60 border-t">
                    <th scope="row" className="py-2 pr-4 font-medium">
                      {activities.find((c) => c.key === a.id)?.name ?? a.id}
                    </th>
                    <td className="py-2 font-mono">“{a.query}”</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>

        <section aria-labelledby="read" className="flex flex-col gap-5">
          <Heading id="read">{t.readTitle}</Heading>
          {explainer.sections.map((s) => (
            <div key={s.id}>
              <h3 className="font-semibold">{s.title}</h3>
              <p className="text-muted-foreground mt-1 text-pretty">{s.text}</p>
            </div>
          ))}
        </section>

        <section aria-labelledby="check" className="flex flex-col gap-4">
          <Heading id="check">{t.checkTitle}</Heading>
          <p className="text-muted-foreground text-pretty">{t.checkIntro}</p>
          <ul className="flex flex-col gap-2 text-sm">
            <li>
              <a href={`${repo}/tree/main/sources`} className={link}>
                {t.folderLink}
              </a>
            </li>
            {commit && (
              <li>
                {t.builtFrom}{" "}
                <a
                  href={`${repo}/tree/${commit}`}
                  className={`font-mono ${link}`}
                >
                  {commit.slice(0, 10)}
                </a>{" "}
                {derived.built_from.dirty && t.uncommitted}
              </li>
            )}
            <li>
              {lockedFiles} {t.inputs} · {derived.files.length} {t.outputs}
            </li>
          </ul>
          <pre className="bg-muted/50 overflow-x-auto rounded-xl p-4 font-mono text-xs">
            python sources/verify.py
          </pre>
          <h3 className="mt-2 font-semibold">{t.reviewTitle}</h3>
          <p className="text-muted-foreground text-pretty">{t.reviewIntro}</p>
          <p className="font-mono text-sm">
            {count("approved")} {t.approved} · {count("needs-review")}{" "}
            {t.needsReview} · {count("needs-source")} {t.needsSource}
          </p>
          <p className="text-sm">
            <a href={`${repo}/issues`} className={link}>
              {t.reportError}
            </a>
          </p>
        </section>

        <section aria-labelledby="references" className="flex flex-col gap-5">
          <Heading id="references">{t.referencesTitle}</Heading>
          <ol className="text-muted-foreground flex flex-col gap-2 text-sm">
            {sorted.map((reference) => (
              <li
                key={reference.key}
                id={`ref-${reference.key}`}
                className="scroll-mt-24"
              >
                <Citation reference={reference} />
              </li>
            ))}
          </ol>
        </section>
      </article>
    </PageShell>
  );
}
