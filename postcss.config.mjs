// Hover styles only where hover exists.
//
// Touch browsers apply :hover on tap and leave it stuck until the next tap
// elsewhere, so a button that lifts on hover stays lifted after it is pressed.
// Every :hover rule in the project (global CSS and scoped component styles)
// is wrapped in `@media (hover: hover) and (pointer: fine)` at build time, the
// same thing Tailwind 4 does for its own `hover:` variant. A rule that lists
// :hover next to :focus-visible is split, so keyboard focus keeps its styles
// on every device. Touch gets its press feedback from :active (global.css).
//
// Left alone: rules already inside a hover media query, and selectors where
// :hover sits inside :is()/:where()/:not()/:has(), because the other
// branches there (for example `.cv-live` on the cover hosts) must keep
// working without a pointer.

const HOVER_MEDIA = "(hover: hover) and (pointer: fine)";

/** True when every :hover in the selector can be gated as a whole. */
function isGateable(selector) {
  if (!selector.includes(":hover")) return false;
  // Names of the functional pseudo-classes open at the current position
  const open = [];
  for (let i = 0; i < selector.length; i++) {
    const ch = selector[i];
    if (ch === "(") {
      const name = /:([\w-]+)$/.exec(selector.slice(0, i));
      open.push(name ? name[1] : "");
    } else if (ch === ")") {
      open.pop();
    } else if (selector.startsWith(":hover", i)) {
      // Astro's :global() is only a scoping escape, not a selector list
      if (open.some((name) => name !== "global")) return false;
    }
  }
  return true;
}

function insideHoverMedia(rule) {
  for (let node = rule.parent; node; node = node.parent) {
    if (node.type === "atrule" && node.name === "media" && /hover\s*:\s*hover/.test(node.params)) {
      return true;
    }
  }
  return false;
}

const hoverOnlyWhenSupported = () => ({
  postcssPlugin: "hover-only-when-supported",
  Rule(rule, { AtRule }) {
    if (!rule.selector.includes(":hover") || insideHoverMedia(rule)) return;

    const hover = rule.selectors.filter(isGateable);
    if (!hover.length) return;
    const rest = rule.selectors.filter((selector) => !hover.includes(selector));

    const media = new AtRule({ name: "media", params: HOVER_MEDIA });
    media.append(rule.clone({ selectors: hover }));

    if (rest.length) {
      rule.selectors = rest;
      rule.after(media);
    } else {
      rule.replaceWith(media);
    }
  },
});
hoverOnlyWhenSupported.postcss = true;

export default {
  plugins: [hoverOnlyWhenSupported()],
};
