export const STAGES = [
  {
    id: "discover", label: "Discover", href: "/signals",
    description: "Find filings and market events worth investigating.",
    links: [
      { href: "/signals", label: "Filing signals" },
      { href: "/news", label: "Market news" },
      { href: "/graph", label: "Event graph" },
    ],
    extraRoutes: ["/ticker"],
  },
  {
    id: "research", label: "Research", href: "/signal-studio",
    description: "Turn a financial question into a structured experiment.",
    links: [
      { href: "/signal-studio", label: "Signal Studio" },
      { href: "/lab", label: "Published studies" },
      { href: "/research", label: "Research library" },
    ],
    extraRoutes: [],
  },
  {
    id: "validate", label: "Validate", href: "/backtest",
    description: "Examine simulations, costs, risks and limitations.",
    links: [{ href: "/backtest", label: "Backtest" }],
    extraRoutes: [],
  },
  {
    id: "track", label: "Track", href: "/track-record",
    description: "Follow hypothetical outcomes as new evidence arrives.",
    links: [
      { href: "/track-record", label: "Forward journal" },
      { href: "/paper", label: "Paper portfolio" },
    ],
    extraRoutes: ["/trading"],
  },
] as const;

export const RESOURCES = [
  { href: "/onboarding", label: "Guided onboarding" },
  { href: "/account", label: "Local account" },
  { href: "/tutorial.html", label: "Interactive tutorial" },
  { href: "/learn", label: "Learn" },
  { href: "/methodology", label: "Methodology" },
  { href: "/newsletter", label: "Newsletter" },
  { href: "/status", label: "System status" },
] as const;

export function isUnder(path: string, href: string) {
  return path === href || path.startsWith(href + "/");
}

export function activeStage(path: string) {
  return STAGES.find(stage =>
    stage.links.some(link => isUnder(path, link.href)) ||
    stage.extraRoutes.some(route => isUnder(path, route))
  );
}

export const MORE_RESOURCES = RESOURCES.filter(link => link.href !== "/account");

export function isMoreResource(path: string) {
  return MORE_RESOURCES.some(link => isUnder(path, link.href));
}
