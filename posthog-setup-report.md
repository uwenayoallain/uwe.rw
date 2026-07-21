# PostHog post-wizard report

The wizard integrated PostHog into this static Astro portfolio using environment-backed configuration, a reusable initialization component in the shared layout, default autocapture and session recording behavior, SPA-aware pageview capture for Astro transitions, seven custom business events, and exception reporting for contact-form failures. The `posthog-js` dependency was originally installed with Bun; the project has since standardized on
pnpm (`bun.lock` removed and gitignored), and the production build completes successfully.

| Event | Description | File |
|---|---|---|
| `contact_form_submitted` | A visitor successfully submits the portfolio contact form. | `src/components/Footer.astro` |
| `contact_form_failed` | A visitor's portfolio contact form submission fails. | `src/components/Footer.astro` |
| `project_link_clicked` | A visitor opens a project's live site or source repository. | `src/pages/projects/[slug].astro` |
| `services_cta_clicked` | A visitor clicks the services page call to action. | `src/pages/services.astro` |
| `blog_post_opened` | A visitor selects a post from the blog index. | `src/pages/blog/index.astro` |
| `terminal_opened` | A visitor opens the interactive terminal on the about page. | `src/pages/about.astro` |
| `terminal_command_run` | A visitor runs a supported command in the interactive terminal. | `src/pages/about.astro` |

## Next steps

We've built insights and a dashboard for monitoring user behavior based on the newly instrumented events:

- [Analytics basics dashboard](https://us.posthog.com/project/522113/dashboard/1881914)
- [Contact form outcomes](https://us.posthog.com/project/522113/insights/5WTKZVdq)
- [Service interest to contact conversion](https://us.posthog.com/project/522113/insights/50mf9mmz)
- [Project outbound engagement](https://us.posthog.com/project/522113/insights/yDTfExNR)
- [Blog readership](https://us.posthog.com/project/522113/insights/ENyi5FlH)
- [Terminal engagement](https://us.posthog.com/project/522113/insights/Ay59mTtB)

## Verify before merging

- [x] Run a full production build and fix any lint or type errors introduced by the generated code.
      `astro check` reported 8 `ts(2339)` errors — `window.posthog` was untyped. Fixed by adding
      `src/env.d.ts`, which declares `Window.posthog?: PostHog` (types sourced from the installed
      `posthog-js` package) plus `ImportMetaEnv` for the two `PUBLIC_` vars. Now 0 errors;
      `astro build` completes (11 pages).
- [x] Run the test suite — `tests/` is empty and there is no test script in `package.json`, so there
      is nothing to run. `playwright.config.ts` exists but has no specs.
- [x] Add `PUBLIC_POSTHOG_PROJECT_TOKEN` and `PUBLIC_POSTHOG_HOST` to `.env.example`.
      (`.env` itself stays gitignored.)
- [ ] Wire source-map upload (`posthog-cli sourcemap` or a bundler upload step) into CI so production
      stack traces de-minify. **Blocked:** this repo has no CI (`.github/workflows` absent) and no
      host config (no `vercel.json`/`netlify.toml`/`wrangler.toml`). Do this when a deploy pipeline
      exists.

## Post-deploy verification (not yet done)

As of the last check, project 522113 had received **no events** — only PostHog's default event
definitions exist, so nothing here has been confirmed live. After deploying, with the site open:

1. Load any page → `$pageview` in the [activity feed](https://us.posthog.com/project/522113/activity/explore).
2. Navigate between pages (View Transitions) → a second `$pageview` fires. This relies on
   `capture_pageview: "history_change"` in `src/components/posthog.astro`; if repeat pageviews are
   missing, that option is the thing to check.
3. Click a project's "Visit Live Site" / "View Code" → `project_link_clicked`.
4. Open the about-page terminal and run a command → `terminal_opened`, `terminal_command_run`.
5. Submit the footer contact form → `contact_form_submitted`.

If events don't appear, confirm the host has `PUBLIC_POSTHOG_PROJECT_TOKEN` and `PUBLIC_POSTHOG_HOST`
set at build time — they are inlined into the bundle, so a missing var at build time silently
disables capture (the component logs to `console.error`).

## Reverse proxy

Ingestion goes through PostHog's **managed** reverse proxy at `saint.uwe.rw` (not a self-hosted
nginx/Cloudflare-Worker proxy), so requests are first-party and survive ad blockers. The proxy record
already existed in the org and reports `valid`; `https://saint.uwe.rw/static/array.js` returns 200.

- Managed proxies are administered at
  [Organization settings → proxy](https://us.posthog.com/project/522113/settings/organization-proxy).
- DNS: `saint.uwe.rw` CNAMEs to `12c8d188013c5632ab63.cf-prod-us-proxy.proxyhog.com.` on Cloudflare.
  Don't delete or orange-cloud that record — the proxy stops resolving and all capture silently fails.
- `PUBLIC_POSTHOG_HOST` is now `https://saint.uwe.rw`. `ui_host` is hardcoded to
  `https://us.posthog.com` in `src/components/posthog.astro` — required so the toolbar and app links
  resolve to PostHog rather than the proxy.
- Because the managed proxy fronts both ingestion and assets, no separate `/static/*` or `/array/*`
  routing rule is needed here — that caveat applies only to hand-rolled proxies.

**The deploy host needs `PUBLIC_POSTHOG_HOST=https://saint.uwe.rw` set at build time.** These are
`PUBLIC_` vars, inlined at build — changing `.env` locally does nothing for production.

## Notes

- `posthog-js` is in `dependencies` but never imported at runtime — the component uses PostHog's
  inline loader snippet (the pattern the Astro-static skill prescribes). The package is still pulled
  in for its TypeScript types in `src/env.d.ts`, so don't remove it without also replacing that type
  import.

### Agent skill

We've left an agent skill folder in your project. You can use this context for further agent development when using Claude Code. This will help ensure the model provides the most up-to-date approaches for integrating PostHog.
