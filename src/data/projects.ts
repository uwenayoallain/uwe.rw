import type { ImageMetadata } from "astro";

import recordsAppLight from "../assets/projects/the-records-app-cover-light.png";
import recordsAppDark from "../assets/projects/the-records-app-cover-dark.png";
import calculatorLight from "../assets/projects/simple-calculator-cover-light.png";
import calculatorDark from "../assets/projects/simple-calculator-cover-dark.png";
import theEasyAppLight from "../assets/projects/theeasyapp-cover-v2-light.png";
import theEasyAppDark from "../assets/projects/theeasyapp-cover-v2-dark.png";
import chessgodLight from "../assets/projects/chessgod-cover-light.png";
import chessgodDark from "../assets/projects/chessgod-cover-dark.png";
import aegisHackathonLight from "../assets/projects/aegis-cover-light.png";
import aegisHackathonDark from "../assets/projects/aegis-cover-dark.png";

export interface Project {
  title: string;
  category: string;
  image: {
    light: ImageMetadata;
    dark: ImageMetadata;
  };
  year: string;
  slug: string;
  description: string;
  content?: string;
  technologies?: string[];
  role?: string;
  liveUrl?: string;
  repoUrl?: string;
}

export const projects: Project[] = [
  {
    title: "The Records App",
    category: "Web Application",
    image: {
      light: recordsAppLight,
      dark: recordsAppDark,
    },
    year: "2025",
    slug: "the-records-app",
    description:
      "A comprehensive savings and records management application designed to help users track their financial progress.",
    content:
      "The Records App is a modular financial tracker built to manage a complete financial picture. It tracks total balance versus actual ownership in mixed-fund bank accounts, manages debts and contributions across family and friends, and organizes money around dynamic causes like construction or emergency funds. Built with TanStack Start (React SSR), tRPC for type-safe APIs, and Drizzle ORM on Neon Postgres, with Clerk authentication.",
    technologies: ["React", "TanStack Start", "tRPC", "Drizzle ORM", "Neon Postgres", "Clerk"],
    role: "Full-Stack Developer",
    liveUrl: "https://saving.uwe.rw",
    repoUrl: "https://github.com/uwenayoallain/therecordsapp",
  },
  {
    title: "TheEasyApp",
    category: "Data Tool",
    image: {
      light: theEasyAppLight,
      dark: theEasyAppDark,
    },
    year: "2025",
    slug: "theeasyapp",
    description:
      "The spreadsheet that never slows down — explore and edit multi-million-row CSVs with sub-200ms response times.",
    content:
      "TheEasyApp is a spreadsheet-style explorer for very large CSV files, running on Bun end-to-end. It streams data from local files or remote URLs through Web Workers to keep the UI responsive, renders 100k+ rows smoothly with a virtualized grid, and hydrates DuckDB server-side so filters, search, and aggregations run in milliseconds. Sort order, filters, and search live in the URL, so any session can be shared or reloaded. Self-hostable as a single Bun binary — your data never leaves your server.",
    technologies: ["Bun", "React", "TypeScript", "DuckDB", "TanStack Router", "Web Workers"],
    role: "Creator & Full-Stack Developer",
    repoUrl: "https://github.com/uwenayoallain/theeasyapp",
  },
  {
    title: "ChessGod",
    category: "Web Application",
    image: {
      light: chessgodLight,
      dark: chessgodDark,
    },
    year: "2026",
    slug: "chessgod",
    description:
      "Chess analysis and repertoire explorer with Chess.com imports, opening-tree navigation, and in-browser engine analysis.",
    content:
      "ChessGod builds a local chess library from your Chess.com games and turns it into an explorable opening repertoire. Imports stream into the database so they can be stopped and resumed, positions are enriched with master statistics from the Lichess Opening Explorer, and recurring mistakes are detected by comparing your moves against engine evaluations and master theory — with analysis running in the browser. FastAPI and SQLAlchemy power the backend; the frontend is React with chessground and Zustand.",
    technologies: ["React", "TypeScript", "Zustand", "FastAPI", "PostgreSQL", "Stockfish"],
    role: "Creator & Full-Stack Developer",
    repoUrl: "https://github.com/uwenayoallain/chessgod",
  },
  {
    title: "Aegis Hackathon Platform",
    category: "Web Application",
    image: {
      light: aegisHackathonLight,
      dark: aegisHackathonDark,
    },
    year: "2026",
    slug: "aegis-hackathon-platform",
    description:
      "An offline-capable PWA where hackathon participants join events, form teams, tackle daily challenges, and climb the leaderboard.",
    content:
      "Aegis is an online hackathon platform covering the full event lifecycle: participants register, form teams, submit solutions to daily challenges, and track their standing on the leaderboard, while admins manage everything from a single dashboard. Built as an offline-capable PWA — cached API data in IndexedDB and a sync layer keep the app usable on flaky connections. React 19 with Zustand on the client, Express 5 with Drizzle ORM and JWT auth on the server, backed by Neon Postgres.",
    technologies: ["React", "TypeScript", "Zustand", "Express", "Drizzle ORM", "PostgreSQL"],
    role: "Full-Stack Developer",
    repoUrl: "https://github.com/uwenayoallain/ahp",
  },
  {
    title: "Simple Calculator",
    category: "Tool / Utility",
    image: {
      light: calculatorLight,
      dark: calculatorDark,
    },
    year: "2025",
    slug: "simple-calculator",
    description:
      "A clean, modern, and efficient inline calculator for quick mathematical operations.",
    content:
      "This project provides a simple yet powerful calculator interface. It focuses on speed and usability, allowing users to perform calculations directly in the browser without any distractions.",
    technologies: ["React", "TypeScript", "Vite"],
    role: "Developer & Designer",
    liveUrl: "https://calc.uwe.rw",
    repoUrl: "https://github.com/uwenayoallain/simple-calculator",
  },
];
