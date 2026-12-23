import type { PlateName } from "@/lib/ink/sizes";

export const EMAIL = "jungter@vt.edu";

export const PROFILES = [
  { id: "github", label: "GitHub", href: "https://github.com/Ungter" },
  { id: "linkedin", label: "LinkedIn", href: "https://www.linkedin.com/in/qianhe-sha-b0516021a/" },
  { id: "x", label: "X", href: "https://x.com/TedSha7" },
] as const;

export type Link = { label: string; href: string };

export type Exhibit = {
  id: string;
  name: string;
  art: PlateName;
  line: string;
  links: Link[];
};

/** The five carriages of the wheel, in the order they come round. */
export const CARRIAGES: Exhibit[] = [
  {
    id: "knot",
    name: "Knot",
    art: "card-knot",
    line: "Course tutor that answers from class material. Best Use of Snowflake API, HackFax 2026.",
    links: [{ label: "GitHub", href: "https://github.com/barry-xie/knot" }],
  },
  {
    id: "sweeper",
    name: "Uniswap Fee Sweeper",
    art: "card-sweeper",
    line: "Atomic arbitrage on uncollected fees, funded by flash-loaned UNI. Execution cost cut 50%.",
    links: [{ label: "GitHub", href: "https://github.com/Ungter/UniswapUNIGulper" }],
  },
  {
    id: "mainstreet",
    name: "Mainstreet Dashboard",
    art: "card-mainstreet",
    line: "Dune analytics for a real-world-asset protocol, with a scraper that adds new data daily.",
    links: [
      { label: "Dune", href: "https://dune.com/jungt/mainstreet" },
      { label: "GitHub", href: "https://github.com/Ungter/Mainstreet_DUNE" },
    ],
  },
  {
    id: "casino",
    name: "Sonic Casino",
    art: "card-casino",
    line: "Three on-chain games with provably fair outcomes from Pyth Entropy, settled in about 7 seconds.",
    links: [{ label: "GitHub", href: "https://github.com/Ungter/SonicCasino" }],
  },
  {
    id: "cancer",
    name: "Cancer Subtypes",
    art: "card-cancer",
    line: "Feature selection over 60,660 genes raised breast cancer subtype F1 from 0.73 to 0.77.",
    links: [{ label: "GitHub", href: "https://github.com/walexross2022/4824BRCAClassification" }],
  },
];
