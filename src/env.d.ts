import type { PostHog } from "posthog-js";

interface ImportMetaEnv {
  readonly PUBLIC_POSTHOG_PROJECT_TOKEN: string;
  readonly PUBLIC_POSTHOG_HOST: string;
}

interface ImportMeta {
  readonly env: ImportMetaEnv;
}

declare global {
  interface Window {
    // Loaded by the snippet in src/components/posthog.astro; undefined until
    // the async bundle lands, so always access it optionally.
    posthog?: PostHog;
  }
}

export {};
