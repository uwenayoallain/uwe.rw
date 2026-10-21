import type { ImageMetadata } from "astro";

import recordsAppLight from "../assets/projects/the-records-app-cover-light.png";
import recordsAppDark from "../assets/projects/the-records-app-cover-dark.png";
import calculatorLight from "../assets/projects/simple-calculator-cover-light.png";
import calculatorDark from "../assets/projects/simple-calculator-cover-dark.png";
import theEasyAppLight from "../assets/projects/theeasyapp-cover-v2-light.png";
import theEasyAppDark from "../assets/projects/theeasyapp-cover-v2-dark.png";
import chessgodLight from "../assets/projects/chessgod-cover-light.png";
import chessgodDark from "../assets/projects/chessgod-cover-dark.png";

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
  image: {
    light: ImageMetadata;
    dark: ImageMetadata;
  };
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
    image: {
      light: theEasyAppLight,
      dark: theEasyAppDark,
    },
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
      { label: "Tests", value: "510 across 77 files" },
    ],
    technologies: ["Bun", "React 19", "TypeScript", "DuckDB", "SQLite", "TanStack Router", "TanStack Virtual", "Web Workers", "Tailwind"],
    role: "Creator, full-stack",
    featured: true,
    repoUrl: "https://github.com/uwenayoallain/theeasyapp",
  },
  {
    title: "ChessGod",
    category: "Chess training",
    image: {
      light: chessgodLight,
      dark: chessgodDark,
    },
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
    image: {
      light: recordsAppLight,
      dark: recordsAppDark,
    },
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
    title: "Simple Calculator",
    category: "Utility",
    image: {
      light: calculatorLight,
      dark: calculatorDark,
    },
    year: "2025",
    slug: "simple-calculator",
    tagline:
      "A keyboard-first calculator with a hand-written expression parser, live results and shareable links.",
    summary:
      "One input, a live answer. Type an expression and the result updates as you go; Enter saves it to a history of twelve, Escape clears, and the expression lives in the URL so a calculation can be sent as a link. It installs as a PWA and works offline. Small on purpose, and the parser is the point.",
    highlights: [
      {
        title: "No eval",
        body: "A tokenizer feeds a shunting-yard parser and an RPN evaluator. It handles unary minus, postfix %, right-associative ^, implicit multiplication such as 2(3) and 2pi, 'of' as a multiplier, comma-grouped numbers and scientific notation.",
      },
      {
        title: "Twenty-one functions, four constants",
        body: "Trig, logs, roots and rounding, plus pi, tau, e and phi, with a Math domain error for anything non-finite.",
      },
    ],
    facts: [{ label: "Parser", value: "279 lines, tested" }],
    technologies: ["React 19", "TypeScript", "Vite", "PWA"],
    role: "Creator",
    liveUrl: "https://calc.uwe.rw",
    repoUrl: "https://github.com/uwenayoallain/simple-calculator",
  },
];

export const featuredProjects = projects.filter((p) => p.featured);
