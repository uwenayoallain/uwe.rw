// What I build, each backed by shipped work. The `proof` slugs point at
// projects in ./projects.ts; the services page renders them as evidence.
export interface Service {
  id: string;
  slug: string;
  title: string;
  /** One line for the home page row. */
  lead: string;
  /** Short description for /services. */
  description: string;
  /** Concrete things included, not category names. */
  features: string[];
  /** Project slugs that demonstrate this. */
  proof: string[];
}

export const services: Service[] = [
  {
    id: "01",
    slug: "full-stack",
    title: "Full-stack web apps",
    lead: "Postgres to React, typed end to end. Installable, and usable offline.",
    description:
      "Schema and migrations, a typed API with tRPC or FastAPI, and the React front end on top. Shipped as a PWA when the connection can't be trusted.",
    features: [
      "Postgres schema and migrations",
      "tRPC, FastAPI or Express APIs",
      "React 19 with TanStack",
      "Service workers and offline caching",
    ],
    proof: ["the-records-app", "chessgod", "thegreatcms"],
  },
  {
    id: "02",
    slug: "data-heavy",
    title: "Data-heavy interfaces",
    lead: "Grids, dashboards and search that stay fast at millions of rows.",
    description:
      "Virtualised grids, Web Workers for parsing and paging, DuckDB or SQL for the aggregates, and the measurements to prove it holds.",
    features: [
      "Virtualised tables and charts",
      "Web Worker pipelines",
      "DuckDB and query tuning",
      "Measured performance",
    ],
    proof: ["theeasyapp", "chessgod"],
  },
];
