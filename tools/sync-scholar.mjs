import { writeFile } from "node:fs/promises";
import { isPatent, patentCount } from "./patent-status.mjs";

const PROFILE_URL =
  "https://scholar.google.com/citations?user=0z57_0kAAAAJ&hl=en&cstart=0&pagesize=100";
const SOURCE_URL = "https://scholar.google.com/citations?user=0z57_0kAAAAJ&hl=en";

const THEME_RULES = [
  {
    name: "Hinges & Foldables",
    patterns: [
      /\bhinge\b/i,
      /\bfold(?:ed|able|ing)?\b/i,
      /\bclamshell\b/i,
      /\broll-?up\b/i,
      /\bflex(?:ible)? display\b/i,
      /\bdual axis stand\b/i,
      /\bdisplay height brake\b/i,
    ],
  },
  {
    name: "Keyboards & Keys",
    patterns: [
      /\bkeyboard\b/i,
      /\bkey(?:board)?\b/i,
      /\bkey switch\b/i,
      /\btyping force\b/i,
      /\bscissor plate\b/i,
      /\bmembrane\b/i,
      /\bmicro led backlight\b/i,
      /\bhidden lattice\b/i,
    ],
  },
  {
    name: "Magnetics & EPM",
    patterns: [
      /\bmagnet/i,
      /\belectro-?permanent\b/i,
      /\bmagnetorheological\b/i,
      /\bmrf\b/i,
      /\bshunt\b/i,
    ],
  },
  {
    name: "Haptics & Tactile",
    patterns: [
      /\bhaptic/i,
      /\btactile\b/i,
      /\bfeedback\b/i,
      /\bdamping\b/i,
      /\bresistance\b/i,
      /\bdepression force\b/i,
      /\bvariable feel\b/i,
      /\badaptive brake\b/i,
      /\brotary damper/i,
    ],
  },
  {
    name: "Controllers & Gaming",
    patterns: [
      /\bcontroller\b/i,
      /\bjoystick\b/i,
      /\btrackball\b/i,
      /\bdirectional pads?\b/i,
      /\bgame(?:play|ing)?\b/i,
      /\bhand-?held\b/i,
    ],
  },
  {
    name: "Wireless & RF",
    patterns: [
      /\bwireless\b/i,
      /\bnear field communication\b/i,
      /\bnfc\b/i,
      /\bwaveguide\b/i,
      /\bcharging\b/i,
    ],
  },
  {
    name: "Security & Locks",
    patterns: [/\block\b/i, /\blatch\b/i, /\bfingerprint\b/i, /\bsecurity\b/i, /\busb-?c opening\b/i],
  },
  {
    name: "Displays & Cameras",
    patterns: [
      /\bdisplay\b/i,
      /\bcamera\b/i,
      /\bvirtual scrolling\b/i,
      /\blight source\b/i,
      /\blight indicator\b/i,
      /\bcolor palette\b/i,
    ],
  },
  {
    name: "Connectors & Docking",
    patterns: [
      /\bconnector\b/i,
      /\bcable\b/i,
      /\bdock\b/i,
      /\busb-?c\b/i,
      /\bport\b/i,
      /\bgrounding\b/i,
      /\bmemory module\b/i,
      /\bcompression attached\b/i,
    ],
  },
  {
    name: "Materials & Chassis",
    patterns: [
      /\bcarbon fiber\b/i,
      /\bceramic\b/i,
      /\bchassis\b/i,
      /\bmaterial\b/i,
      /\bsuper elastic\b/i,
      /\bspring\b/i,
    ],
  },
  {
    name: "AI & Software",
    patterns: [
      /\bartificial intelligence\b/i,
      /\bmachine learning\b/i,
      /\buser context\b/i,
      /\bvalidity classification\b/i,
      /\bi\/o device\b/i,
      /\bdata connectors?\b/i,
      /\bsituationally aware\b/i,
    ],
  },
  {
    name: "Product Architecture",
    patterns: [
      /\binformation handling system\b/i,
      /\bportable\b/i,
      /\bassembly\b/i,
      /\bactuator\b/i,
      /\bsupport\b/i,
      /\battachment\b/i,
      /\bkickstand\b/i,
    ],
  },
];

const clean = (value = "") =>
  decodeHtml(value)
    .replace(/<[^>]+>/g, " ")
    .replace(/â€ª|â€¬|\u202a|\u202c/g, "")
    .replace(/\s+/g, " ")
    .trim();

function decodeHtml(value = "") {
  return value
    .replace(/&amp;/g, "&")
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&nbsp;/g, " ");
}

function extract(pattern, html, fallback = "") {
  const match = html.match(pattern);
  return match ? clean(match[1]) : fallback;
}

function extractAll(pattern, html) {
  return [...html.matchAll(pattern)].map((match) => clean(match[1])).filter(Boolean);
}

function parseNumber(value) {
  const parsed = Number.parseInt(String(value).replace(/[^\d]/g, ""), 10);
  return Number.isFinite(parsed) ? parsed : 0;
}

function publicationType(publication) {
  const venue = publication.venue.toLowerCase();
  const title = publication.title.toLowerCase();

  if (isPatent(publication.venue)) return "Patent";
  if (venue.includes("arxiv") || title.includes("preprint")) return "Preprint";
  if (venue.includes("conference") || venue.includes("proceedings")) return "Conference";
  if (venue.includes("journal")) return "Journal";
  return "Publication";
}

function publicationTags(publication) {
  const text = [publication.title, publication.venue].join(" ");
  const tags = THEME_RULES.filter((rule) => rule.patterns.some((pattern) => pattern.test(text))).map(
    (rule) => rule.name,
  );
  const specificTags = tags.filter((tag) => tag !== "Product Architecture");

  return specificTags.length ? specificTags : tags.length ? tags : ["Product Architecture"];
}

function parseProfile(html) {
  const profile = {
    name: extract(/<div id="gsc_prf_in">([\s\S]*?)<\/div>/, html, "Jason Morrison"),
    title: extract(/<div class="gsc_prf_il">([\s\S]*?)<\/div>/, html),
    sourceUrl: SOURCE_URL,
    avatarUrl: extract(/<meta property="og:image" content="([^"]+)"/, html),
    description: extract(/<meta name="description" content="([^"]+)"/, html),
    interests: extractAll(/<a class="gsc_prf_inta"[^>]*>([\s\S]*?)<\/a>/g, html),
    updatedAt: new Date().toISOString(),
  };

  const metricRows = [
    ...html.matchAll(
      /<td class="gsc_rsb_std">([\d,]+)<\/td><td class="gsc_rsb_std">([\d,]+)<\/td>/g,
    ),
  ];

  const metricLabels = ["citations", "hIndex", "i10Index"];
  const metrics = metricRows.reduce(
    (acc, row, index) => ({
      ...acc,
      [metricLabels[index]]: {
        all: parseNumber(row[1]),
        since2019: parseNumber(row[2]),
      },
    }),
    {},
  );

  return { profile, metrics };
}

function parsePublications(html) {
  const rows = [...html.matchAll(/<tr class="gsc_a_tr">([\s\S]*?)<\/tr>/g)];

  return rows
    .map((row, index) => {
      const markup = row[1];
      const title = extract(/<a[^>]*class="gsc_a_at"[^>]*>([\s\S]*?)<\/a>/, markup);
      const linkMatch = markup.match(/<a href="([^"]+)"[^>]*class="gsc_a_at"/);
      const gray = extractAll(/<div class="gs_gray">([\s\S]*?)<\/div>/g, markup);
      const citations = extract(/<a[^>]*class="gsc_a_ac[^"]*"[^>]*>([\s\S]*?)<\/a>/, markup);
      const year = extract(/<span class="gsc_a_h[^"]*"[^>]*>([\s\S]*?)<\/span>/, markup);
      const venue = (gray[1] || "").replace(/,\s*\d{4}$/, "").trim();
      const publication = {
        id: `scholar-${index + 1}`,
        rank: index + 1,
        title,
        authors: gray[0] || "",
        venue,
        year: parseNumber(year),
        citations: parseNumber(citations),
        type: "",
        tags: [],
        url: linkMatch
          ? new URL(decodeHtml(linkMatch[1]), "https://scholar.google.com").toString()
          : "",
      };

      publication.type = publicationType(publication);
      publication.tags = publicationTags(publication);
      return publication;
    })
    .filter((publication) => publication.title);
}

function buildDerived(publications) {
  const byYear = new Map();
  const byType = new Map();
  const byTheme = new Map();
  const collaborators = new Map();

  for (const publication of publications) {
    if (publication.year) {
      const year = byYear.get(publication.year) || {
        year: publication.year,
        publications: 0,
        citations: 0,
      };
      year.publications += 1;
      year.citations += publication.citations;
      byYear.set(publication.year, year);
    }

    const type = byType.get(publication.type) || {
      type: publication.type,
      publications: 0,
      citations: 0,
    };
    type.publications += 1;
    type.citations += publication.citations;
    byType.set(publication.type, type);

    for (const tag of publication.tags) {
      const theme = byTheme.get(tag) || {
        theme: tag,
        publications: 0,
        citations: 0,
      };
      theme.publications += 1;
      theme.citations += publication.citations;
      byTheme.set(tag, theme);
    }

    publication.authors
      .split(",")
      .map((author) => author.trim())
      .filter((author) => author && !author.includes("...") && !/^J\.?S? Morrison$/i.test(author))
      .forEach((author) => {
        const collaborator = collaborators.get(author) || { name: author, count: 0 };
        collaborator.count += 1;
        collaborators.set(author, collaborator);
      });
  }

  return {
    byYear: [...byYear.values()].sort((a, b) => a.year - b.year),
    byType: [...byType.values()].sort((a, b) => b.publications - a.publications),
    byTheme: [...byTheme.values()].sort(
      (a, b) => b.publications - a.publications || b.citations - a.citations,
    ),
    topCollaborators: [...collaborators.values()]
      .sort((a, b) => b.count - a.count || a.name.localeCompare(b.name))
      .slice(0, 12),
  };
}

const response = await fetch(PROFILE_URL, {
  headers: {
    "user-agent":
      "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124 Safari/537.36",
  },
});

if (!response.ok) {
  throw new Error(`Scholar request failed: ${response.status} ${response.statusText}`);
}

const html = await response.text();
const { profile, metrics } = parseProfile(html);
const publications = parsePublications(html);
const data = {
  profile,
  metrics,
  publications,
  derived: { ...buildDerived(publications), patents: patentCount(publications) },
};

const output = `window.SCHOLAR_DATA = ${JSON.stringify(data, null, 2)};\n`;
await writeFile(new URL("../data/scholar.js", import.meta.url), output, "utf8");

console.log(
  `Wrote data/scholar.js with ${data.derived.patents} patents and ${publications.length} total Scholar entries for ${profile.name}.`,
);
