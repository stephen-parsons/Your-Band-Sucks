export const API_URL: string = (
  import.meta.env.VITE_API_URL ?? "http://localhost:3000"
).replace(/\/$/, "");

export const FULLPAGE_LICENSE_KEY: string =
  import.meta.env.VITE_FULLPAGE_LICENSE_KEY ?? "gplv3-license";

export const LEADERBOARD_LIMIT = 10;

export const SECTION_ANCHORS = [
  "hero",
  "how-it-works",
  "features",
  "leaderboard",
] as const;

export type SectionAnchor = (typeof SECTION_ANCHORS)[number];
