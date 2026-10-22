// Covers for posts, by post id. A post without an entry falls back to its
// heroImage from the frontmatter.
import HelloWorldCover from "../components/covers/HelloWorldCover.astro";

export const postCovers: Record<string, typeof HelloWorldCover> = {
  "hello-world": HelloWorldCover,
};
