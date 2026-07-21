# Image cover system

Project and blog covers use one visual system named **Pixel Technical Atlas**.
The goal is to make the portfolio feel like one authored collection while each
cover still communicates the real product.

## Visual rules

- Canvas: `1280 x 800` pixels (`16:10`), PNG.
- Composition: one centered subject occupying roughly 55-60% of the frame,
  with at least a 10% safe margin.
- Backdrop: warm off-white paper, a subtle square engineering grid, sparse
  construction lines, and small dither clusters.
- Rendering: deliberate 16-bit pixel art, hard stair-step edges, uniform navy
  outlines, and 1-bit dither shading.
- Shared palette: paper `#F9F7F1`, navy `#183B66`, gold `#F4D619`, teal
  `#31B7A3`, and grid `#D9DEE5`. A project identity color may be used as a
  small accent, not as the whole composition.
- Content: use the real product logo or interface only as a subject reference.
  Do not turn the cover into a screenshot.
- Text: do not bake titles, labels, numbers, commands, badges, or pseudo-copy
  into a cover. The surrounding page provides accessible, reliable text.
- Avoid: smooth 3D rendering, photorealism, gradients, bloom, blur, dense UI,
  decorative room scenes, and full-frame borders.

## Light/dark invariant

Never generate light and dark covers independently. Generate the light master,
crop it to `1280 x 800`, then derive dark mode from that exact file:

```sh
pnpm cover:dark -- \
  src/assets/projects/example-cover-light.png \
  src/assets/projects/example-cover-dark.png
```

The script at `scripts/create-dark-cover.mjs` remaps paper and pale grid pixels
to the dark field and lifts the navy drawing layer. It does not move, redraw,
or regenerate anything, so both files have identical dimensions, silhouettes,
edges, and composition.

Use these filenames:

```text
src/assets/projects/<slug>-cover-light.png
src/assets/projects/<slug>-cover-dark.png
src/assets/blog/<slug>-cover-light.png
src/assets/blog/<slug>-cover-dark.png
```

## Image-generation prompt template

Use the built-in image-generation tool with a real local logo or representative
product image as a supporting subject reference. Replace only the bracketed
subject details:

```text
Use case: stylized-concept
Asset type: 16:10 landscape portfolio cover, light-theme master
Primary request: Create a polished pixel-art technical atlas cover for
[PROJECT AND PURPOSE], using the reference image only for [IDENTITY/SUBJECT].
Scene/backdrop: clean warm off-white field with a subtle square engineering
grid, sparse navy construction lines, tiny dither blocks, and restrained
schematic fragments around the edges.
Subject: one large centered [RECOGNIZABLE PRODUCT METAPHOR], supported by only
the few diagram nodes needed to communicate [CORE FUNCTION].
Style/medium: deliberate 16-bit pixel art, editorial technical diagram, hard
pixel stair-steps, 1-bit dither shading, uniform navy outlines, no smooth 3D.
Composition/framing: landscape 16:10, 10% safe margin, subject at 55-60% of the
frame, balanced and calm, no important element near an edge.
Color palette: #F9F7F1, #183B66, #F4D619, #31B7A3, #D9DEE5; only a few tonal
steps; one small project identity accent is allowed.
Text: no words, letters, numbers, logos, labels, or UI copy.
Avoid: photorealism, glossy 3D, gradients, blur, bloom, drop shadows, dense
dashboard UI, illegible pseudo-text, watermark, border frame.
```

After generation, inspect the master at both full size and card size. Crop from
the center only when the safe margin permits it, create the dark pair with the
script, then wire both images through Astro's `Image` component and the global
`light-mode-image` / `dark-mode-image` classes.

## Per-post blog previews

The blog index and navigation are always public. Previewing is controlled on
each article with its frontmatter:

- `draft: true` keeps that individual article local-only.
- `pnpm dev` lists draft articles with a `Local draft` label and generates
  their detail routes for review.
- Production excludes draft cards and does not generate their detail routes.
- `draft: false` publishes the article on the blog index and homepage writing
  section.

New posts default to draft when the field is omitted. Publish deliberately:

```yaml
draft: false
```
