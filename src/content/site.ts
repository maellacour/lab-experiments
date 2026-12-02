// Global site config, editable without touching components.

export const site = {
  // Canonical origin. Used for metadataBase, so canonical URLs and Open Graph
  // images always point here, even on *.vercel.app preview deployments.
  url: "https://lab.maellacour.com",
  name: "Maël Lacour · Lab",

  // Shared with the portfolio (www.maellacour.com). Every page here belongs to
  // the Lab, so its item is always marked current.
  nav: [
    { label: "Home", href: "https://www.maellacour.com/" },
    { label: "Work", href: "https://www.maellacour.com/#projects" },
    { label: "Lab", href: "/", current: true },
    { label: "Contact", href: "https://www.maellacour.com/#contact" },
  ],

  socials: [
    {
      label: "LinkedIn",
      href: "https://www.linkedin.com/in/mael-lacour/",
      icon: "linkedin",
    },
    { label: "GitHub", href: "https://github.com/maellacour", icon: "github" },
  ],

  footer: {
    credits: "Maël Lacour",
    source: "https://github.com/maellacour/lab-experiments",
  },
} as const;

export type NavItem = {
  label: string;
  href: string;
  current?: boolean;
};
