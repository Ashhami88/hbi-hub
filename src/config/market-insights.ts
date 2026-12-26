/**
 * Market Radar content. Every entry has a named source, a link and a publication date.
 * Nothing here is a forecast. "status" says how firm the item is:
 *   verified  = the event itself is confirmed by the cited source (it happened or is open)
 *   planned   = announced or in procurement; not built; timing and cost can change
 *   undecided = officials are still choosing between options
 * Researched 2026-12-26. Add new items by hand with a real source; never add a number without one.
 */
export type InsightCategory = "development" | "infrastructure" | "business";
export type InsightStatus = "verified" | "planned" | "undecided";

export type Insight = {
  id: string;
  category: InsightCategory;
  status: InsightStatus;
  title: string;
  /** Plain-words summary written by HBI from the source. */
  summary: string;
  area: string;
  /** ZIP codes this item is close to, used to match owner properties. Empty = region-wide. */
  zips: string[];
  source: { name: string; url: string };
  published: string; // ISO date the source was published
};

export const INSIGHTS_CHECKED_ON = "2026-12-26";

export const insights: Insight[] = [
  {
    id: "epicenter-parkville",
    category: "development",
    status: "verified",
    title: "The Epicenter at Harford Road, Parkville",
    summary:
      "A nearly $9 million project turning a former theater into a community center with food access, youth programs and services for people experiencing homelessness. Groundbreaking took place in March 2026, with opening expected within a year.",
    area: "Parkville, Baltimore County",
    zips: ["21234"],
    source: {
      name: "WMAR-2 News",
      url: "https://www.wmar2news.com/news/region/baltimore-county/leaders-break-ground-on-nearly-9-million-community-resource-center-the-epicenter-in-parkville-maryland",
    },
    published: "2026-03-25",
  },
  {
    id: "baltimore-peninsula",
    category: "development",
    status: "verified",
    title: "Baltimore Peninsula (former Port Covington)",
    summary:
      "The neighborhood already built there is open, including roughly 800 Locke Landing homes nearing completion and Under Armour's headquarters. Plans for the wider redevelopment hit a setback when two backers left late last year, but the existing neighborhood appears unaffected.",
    area: "South Baltimore",
    zips: ["21230"],
    source: { name: "South Baltimore Post (SoBo Post)", url: "https://sobopost.org/2026/03/30/balt-pen-2026/" },
    published: "2026-03-30",
  },
  {
    id: "harborplace",
    category: "development",
    status: "planned",
    title: "Harborplace redevelopment, Inner Harbor",
    summary:
      "A proposed redevelopment with new retail and dining, a two-tower residential building and about 18.7 acres of public space. This is a plan, not a finished project; check the source for the latest approval and construction status.",
    area: "Inner Harbor, Baltimore",
    zips: ["21202"],
    source: { name: "CoStar", url: "https://www.costar.com/article/47491691/how-baltimores-development-center-is-shifting-challenging-its-recovery" },
    published: "2025-12-02",
  },
  {
    id: "key-bridge",
    category: "infrastructure",
    status: "planned",
    title: "Francis Scott Key Bridge rebuild",
    summary:
      "The Maryland Transportation Authority split the rebuild into four contracts. The main span and marine approaches are estimated at $3.5 to $4 billion, with construction expected to start in summer 2027. The authority says the final schedule is not known until contracts are awarded.",
    area: "Baltimore Harbor",
    zips: [],
    source: {
      name: "Maryland Transportation Authority",
      url: "https://mdta.maryland.gov/blog-category/mdta-news-releases/maryland-transportation-authority-announces-four-separate",
    },
    published: "2026-05-19",
  },
  {
    id: "red-line",
    category: "infrastructure",
    status: "undecided",
    title: "Baltimore Red Line east-west transit",
    summary:
      "The state is weighing three paths: the full 14-mile light rail, building it in phases, or revisiting bus rapid transit. The full line is estimated at $4.7 to $9 billion. No construction decision has been announced in this source.",
    area: "East-west across Baltimore",
    zips: [],
    source: { name: "Maryland Transit Administration", url: "https://www.mta.maryland.gov/articles/538" },
    published: "2026-04-16",
  },
  {
    id: "rogers-avenue-tod",
    category: "infrastructure",
    status: "planned",
    title: "Rogers Avenue Metro Station joint development",
    summary:
      "MDOT asked developers to submit qualifications for housing and mixed-use development at the Rogers Avenue Metro Station, with submissions due May 29, 2026. It follows MDOT's April 2026 Baltimore Region transit-oriented development strategy.",
    area: "Northwest Baltimore",
    zips: [],
    source: { name: "Maryland DOT, Office of Real Estate and Economic Development", url: "https://www.mdot.maryland.gov/ORED/MDOT-Rogers-Ave-RFQ.pdf" },
    published: "2026-04-06",
  },
  {
    id: "peninsula-businesses",
    category: "business",
    status: "verified",
    title: "New businesses at Baltimore Peninsula",
    summary:
      "Open now: M&T Bank, Daily Grind coffee and Molly's Dog Care. Listed as coming soon: Everbrook Academy, Inspire Nail Bar, Urbano Tex-Mex, a karaoke venue and several restaurants. One neighborhood's openings are not a citywide trend.",
    area: "South Baltimore",
    zips: ["21230"],
    source: { name: "South Baltimore Post (SoBo Post)", url: "https://sobopost.org/2026/03/30/balt-pen-2026/" },
    published: "2026-03-30",
  },
];

export type Metric = {
  id: string;
  group: "sales" | "rent";
  label: string;
  value: string;
  change: string;
  scope: string;
  period: string;
  source: { name: string; url: string };
  published: string;
};

/** Reported market numbers. Different sources measure different things, so they are shown side by side, not blended. */
export const metrics: Metric[] = [
  {
    id: "redfin-metro-sale",
    group: "sales",
    label: "Median sale price",
    value: "$402,198",
    change: "+3.8% vs last year",
    scope: "Baltimore metro area",
    period: "Jan to Jun 2026 average",
    source: { name: "Redfin, distributed by Stacker", url: "https://stacker.com/stories/maryland/baltimore/baltimore-mid-year-housing-market-review" },
    published: "2026-08-03",
  },
  {
    id: "redfin-metro-supply",
    group: "sales",
    label: "Active listings",
    value: "10,774",
    change: "+12.3% vs last year · homes sold −2.0%",
    scope: "Baltimore metro area",
    period: "Jan to Jun 2026 average",
    source: { name: "Redfin, distributed by Stacker", url: "https://stacker.com/stories/maryland/baltimore/baltimore-mid-year-housing-market-review" },
    published: "2026-08-03",
  },
  {
    id: "homes-city-sale",
    group: "sales",
    label: "Median sale price",
    value: "$400,000",
    change: "+0.3% vs last year",
    scope: "Baltimore (as reported by Homes.com)",
    period: "April 2026",
    source: { name: "Homes.com", url: "https://www.homes.com/reports/baltimore-housing-market/" },
    published: "2026-04-30",
  },
  {
    id: "apartmentlist-metro-rent",
    group: "rent",
    label: "Median rent",
    value: "$1,756",
    change: "−0.8% vs last year",
    scope: "Baltimore metro area",
    period: "Spring 2026",
    source: {
      name: "Apartment List, via Maryland Association of Counties",
      url: "https://conduitstreet.mdcounties.org/2026/05/27/maryland-rents-show-signs-of-relief-but-housing-costs-remain-high/",
    },
    published: "2026-05-27",
  },
  {
    id: "zillow-city-rent",
    group: "rent",
    label: "Average rent",
    value: "$1,650",
    change: "+$50 vs last year",
    scope: "Baltimore, all bedrooms and property types",
    period: "Through March 2026",
    source: { name: "Zillow Rentals", url: "https://www.zillow.com/rental-manager/market-trends/baltimore-md" },
    published: "2026-03-29",
  },
  {
    id: "apartments-city-rent",
    group: "rent",
    label: "Average rent",
    value: "$1,494",
    change: "−0.2% vs last year",
    scope: "Baltimore, apartments",
    period: "April 2026",
    source: { name: "Apartments.com", url: "https://www.apartments.com/rent-market-trends/baltimore-md/" },
    published: "2026-04-30",
  },
];
