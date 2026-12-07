import TheEasyAppCover from "../components/covers/TheEasyAppCover.astro";
import ChessGodCover from "../components/covers/ChessGodCover.astro";
import TheRecordsAppCover from "../components/covers/TheRecordsAppCover.astro";
import TheGreatCMSCover from "../components/covers/TheGreatCMSCover.astro";

/** A cover is an inline SVG component that follows the theme (see covers/). */
export type ProjectCover = typeof TheEasyAppCover;

export interface ProjectHighlight {
  title: string;
  body: string;
}

export interface ProjectFact {
  label: string;
  value: string;
}

export interface Project {
  title: string;
  /** Domain, not form factor: what the thing is for. */
  category: string;
  /** Drawn, not photographed: one SVG per project, themed by CSS. */
  cover: ProjectCover;
  /** Span of active work, from the repo history. */
  year: string;
  slug: string;
  /** One line for cards and the detail-page subtitle. */
  tagline: string;
  /** One paragraph: what it is and who it is for. */
  summary: string;
  /** The engineering worth talking about. Every item is verifiable in the repo. */
  highlights: ProjectHighlight[];
  /** Scale figures, counted from the repo. */
  facts: ProjectFact[];
  technologies: string[];
  role: string;
  /** Shown on the home page. The full list lives on /works. */
  featured?: boolean;
  liveUrl?: string;
  /** Caveat printed under the live link, e.g. hosting that is not always up. */
  liveNote?: string;
  repoUrl?: string;
}

// Every claim below was checked against the repository on disk. Keep it
// that way: a highlight that cannot be pointed to in the code does not go in.
export const projects: Project[] = [
  {
    title: "TheEasyApp",
    category: "Data tool",
    cover: TheEasyAppCover,
    year: "2025–2026",
    slug: "theeasyapp",
    tagline:
      "A self-hosted spreadsheet for CSV and Excel files with tens of millions of rows, backed by DuckDB.",
    summary:
      "TheEasyApp opens files that choke a normal spreadsheet. Upload a 4 GB CSV or import one from a URL, and it streams into DuckDB on the server and comes back as a virtualised grid you can scroll, sort, search, edit and chart. Cleaning steps are recorded as reversible recipes that replay when the source is refreshed, dashboards are built from the same queries, and Parquet backups mean an edit is never the last copy. Multi-user with workspaces, and the optional AI assistant only ever sees the schema, never the rows.",
    highlights: [
      {
        title: "A scrollbar that works at 10 million rows",
        body: "Browsers cannot lay out a page that tall, so the scroll track is capped at 8 million pixels and projected onto the dataset. Dragging covers every row while wheel, touch and keyboard still move pixel by pixel. Columns are virtualised too: 84 cells rendered instead of 600.",
      },
      {
        title: "Three workers, one responsive main thread",
        body: "A CSV worker parses streams with acknowledgement, pause and abort. A table worker pages windows of rows through an LRU cache. A search worker runs bounded queries. The UI thread only ever paints.",
      },
      {
        title: "Edits survive sorting",
        body: "Every row carries a stable id, so an edit made in a sorted view lands on the right row in storage. Reads run in parallel on DuckDB; a writer waits for in-flight reads, then runs alone.",
      },
      {
        title: "Measured, not asserted",
        body: "The reliability audit records warm opens of a 10M × 50 table in 124–213 ms, scroll p95 at 16.8 ms, and a six-card dashboard query batch over 10M rows in 1.5 s. Cold ingest of the same file is 45 s, which is the number still being worked on.",
      },
      {
        title: "Guarded SQL",
        body: "User queries must be a single SELECT over an allow-list of functions and the user's own tables, capped at 64 KiB, before DuckDB ever sees them.",
      },
    ],
    facts: [
      { label: "Scale", value: "40k lines, 59 API routes" },
      { label: "Tests", value: "660 across 90 files" },
    ],
    technologies: ["Bun", "React 19", "TypeScript", "DuckDB", "SQLite", "TanStack Router", "TanStack Virtual", "Web Workers", "Tailwind"],
    role: "Creator, full-stack",
    featured: true,
    repoUrl: "https://github.com/uwenayoallain/theeasyapp",
  },
  {
    title: "ChessGod",
    category: "Chess training",
    cover: ChessGodCover,
    year: "2026",
    slug: "chessgod",
    tagline:
      "Imports your Chess.com games, finds the mistakes you keep repeating, and drills them until you stop.",
    summary:
      "ChessGod turns a Chess.com history into a training plan. Games stream in month by month, every position is evaluated by Stockfish running in the browser, and your moves are compared against master theory from the Lichess opening explorer. Recurring mistakes are ranked and become board drills on a spaced-repetition schedule, alongside an opening tree, blunder checks, timed drills and sparring against the engine.",
    highlights: [
      {
        title: "Imports that reconnect where they left off",
        body: "Import progress streams over server-sent events. Events are persisted, so a dropped connection resumes from the Last-Event-ID header, and months already fetched are cached and skipped on the next run.",
      },
      {
        title: "Mistake detection in one query",
        body: "A single CTE pulls the deepest evaluation per position, the top three master moves, and your moves that fall outside them and recur at least N times. It replaced a 9-second pass with a sub-second one at three million rows.",
      },
      {
        title: "One contract for engine numbers",
        body: "Only Stockfish 19 results at depth 18 or deeper count. A move's loss is measured only when both positions were searched within two ply of each other, and scores are clamped at 1500 centipawns so a won endgame does not read as a blunder. A database CHECK constraint enforces it.",
      },
      {
        title: "A pool of engines in the browser",
        body: "Several WebAssembly Stockfish workers analyse a whole game in parallel. The same build runs headless in Node for bulk crawls.",
      },
      {
        title: "Polite to upstream, fast to users",
        body: "Lichess explorer requests are throttled, and a 429 writes a cooldown to the database. A Redis stale-while-revalidate cache with a warm-up task keeps the hot paths answering from memory.",
      },
    ],
    facts: [
      { label: "Scale", value: "54 endpoints, 21 tables" },
      { label: "Tests", value: "159 files, backend and UI" },
    ],
    technologies: ["React 19", "TypeScript", "Zustand", "TanStack Query", "FastAPI", "SQLAlchemy", "PostgreSQL", "Redis", "Stockfish (WASM)"],
    role: "Creator, full-stack",
    featured: true,
    liveUrl: "https://chess.uwe.rw",
    liveNote: "Self-hosted through a tunnel, so it is online when the host machine is.",
    repoUrl: "https://github.com/uwenayoallain/chessgod",
  },
  {
    title: "The Records App",
    category: "Shared finances",
    cover: TheRecordsAppCover,
    year: "2025–2026",
    slug: "the-records-app",
    tagline:
      "Who owns what in a shared bank account, who owes whom, and whether this month's budget is funded.",
    summary:
      "The Records App is for money that belongs to more than one person. Each transaction can be split across people, so an account shows both its balance and each person's real share. Budget periods (living, project, fund, event) carry recurring bills, pledges from others and leftover carry-over. Debts run in both directions with partial settlements. It installs as a PWA and keeps working offline, with a 500-row CSV import for bank statements.",
    highlights: [
      {
        title: "Ownership that cannot exceed the cash",
        body: "Each person's share is derived from their own deposits and withdrawals. If claims add up to more than the balance, every claim is scaled by balance ÷ claims, and a negative share is surfaced as a debt owed back to the account.",
      },
      {
        title: "Offline-first query cache",
        body: "The TanStack Query cache is persisted to localStorage per user for 24 hours in offline-first mode, and a hand-written service worker serves pages network-first and static assets cache-first.",
      },
      {
        title: "Debts as a ledger, not a flag",
        body: "Status is computed from settlement rows rather than overwritten, so partial payments, per-person settle-all and history all come from the same table.",
      },
      {
        title: "A migration that ran in place",
        body: "The earlier 'causes' model was folded into periods using legacy-id columns with unique indexes and a preview endpoint, so users moved over without a cutover.",
      },
      {
        title: "Split auth for SSR and the browser",
        body: "Server rendering authenticates with cookies while the browser sends a bearer token, with a token-verification fallback, so the same tRPC router serves both.",
      },
    ],
    facts: [
      { label: "Scale", value: "13 routers, 16 tables" },
      { label: "Migrations", value: "23 with Drizzle" },
    ],
    technologies: ["React 19", "TanStack Start", "tRPC", "Drizzle ORM", "Neon Postgres", "Clerk", "PWA"],
    role: "Creator, full-stack",
    featured: true,
    liveUrl: "https://saving.uwe.rw",
    repoUrl: "https://github.com/uwenayoallain/therecordsapp",
  },
  {
    title: "TheGreatCMS",
    category: "Git-backed CMS",
    cover: TheGreatCMSCover,
    year: "2026",
    slug: "thegreatcms",
    tagline:
      "A Git-backed CMS for sites that shouldn't need one at runtime, built around a cross-language file standard.",
    summary:
      "TheGreatCMS manages only the parts of a page you point it at (a hero, a reorderable section stack, or a Markdown collection) while the rest stays hand-written code. The product is the file standard in SPEC.md (.cms/schema.yaml, .cms/config.yaml, and JSON or Markdown in the repository). A server-rendered Hono studio edits local repositories with a live preview framed from your own dev server, commits changes atomically, and collects multi-site form submissions into one SQLite inbox.",
    highlights: [
      {
        title: "A file standard proven in two languages",
        body: "SPEC.md defines schema parsing, defaults, path resolution and validation. A conformance suite of edge cases (missing content files, schema fields added after content, defaulted block fields, decorative empty alt text) is verified against both the TypeScript reader and a standalone Python reference reader.",
      },
      {
        title: "Zero JavaScript shipped to the site",
        body: "The reader runs at build time over synchronous filesystem reads, and missing content files resolve cleanly to schema defaults before the studio has ever been opened. Built example sites and the documentation site ship zero script tags, enforced by automated weight budgets.",
      },
      {
        title: "Your own dev server is the preview",
        body: "While editing, unsaved changes are written to .cms/draft/, which the Vite watcher prefers in development and ignores in production builds. Clicking a heading or card in the framed preview jumps to its field; focusing a field scrolls the preview to match.",
      },
      {
        title: "Plain HTML forms first, ProseMirror second",
        body: "Every studio mutation (including adding, moving and removing blocks) works as a plain HTML form POST. Rich text mounts a ProseMirror editor only on screens that have a richtext field, and degrades to a working textarea if scripts are disabled.",
      },
      {
        title: "One commit or none, and never your code",
        body: "Publishing writes every touched file and media asset before staging a single Git commit, returning 409 if the working copy moved underneath you. The studio never executes code or Git hooks from a managed repository.",
      },
    ],
    facts: [
      { label: "Scale", value: "31k lines, 9 workspace packages" },
      { label: "Tests", value: "654 across 40 files (TS + Python)" },
    ],
    technologies: ["TypeScript", "Hono", "SQLite", "ProseMirror", "Astro", "Vite (Rolldown)", "Python", "Turborepo", "Vitest"],
    role: "Creator, full-stack",
    featured: true,
    repoUrl: "https://github.com/uwenayoallain/thegreatcms",
  },
];

export const featuredProjects = projects.filter((p) => p.featured);
