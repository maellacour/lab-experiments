import { SiteFooter } from "./site-footer";

// Centred column used by the gallery-style pages (index, 404). Matches the
// portfolio's container.
export function PageShell({ children }: { children: React.ReactNode }) {
  return (
    <div className="relative z-10 mx-auto flex min-h-dvh max-w-6xl flex-col px-5 sm:px-8">
      <main className="flex-1 pt-24">{children}</main>
      <SiteFooter />
    </div>
  );
}
