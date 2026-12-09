export function mountCardSpotlights(gridSelector = ".projects-grid"): () => void {
  if (
    typeof window === "undefined" ||
    !window.matchMedia("(any-pointer: fine)").matches ||
    window.matchMedia("(prefers-reduced-motion: reduce)").matches
  ) {
    return () => {};
  }

  const grids = Array.from(document.querySelectorAll<HTMLElement>(gridSelector));
  if (grids.length === 0) return () => {};

  const cleanups: (() => void)[] = [];

  for (const grid of grids) {
    const cards = Array.from(grid.querySelectorAll<HTMLElement>(".project-image-container"));
    if (cards.length === 0) continue;

    let raf = 0;
    let clientX = 0;
    let clientY = 0;

    const update = () => {
      raf = 0;
      grid.style.setProperty("--grid-active", "1");
      for (const card of cards) {
        const rect = card.getBoundingClientRect();
        card.style.setProperty("--card-mx", `${(clientX - rect.left).toFixed(1)}px`);
        card.style.setProperty("--card-my", `${(clientY - rect.top).toFixed(1)}px`);
      }
    };

    const onMove = (e: PointerEvent) => {
      if (e.pointerType && e.pointerType !== "mouse" && e.pointerType !== "pen") return;
      clientX = e.clientX;
      clientY = e.clientY;
      if (!raf) raf = requestAnimationFrame(update);
    };

    const onLeave = () => {
      if (raf) {
        cancelAnimationFrame(raf);
        raf = 0;
      }
      grid.style.setProperty("--grid-active", "0");
    };

    grid.addEventListener("pointermove", onMove, { passive: true });
    grid.addEventListener("pointerleave", onLeave);

    cleanups.push(() => {
      if (raf) cancelAnimationFrame(raf);
      grid.removeEventListener("pointermove", onMove);
      grid.removeEventListener("pointerleave", onLeave);
      grid.style.removeProperty("--grid-active");
      for (const card of cards) {
        card.style.removeProperty("--card-mx");
        card.style.removeProperty("--card-my");
      }
    });
  }

  return () => {
    cleanups.forEach((fn) => fn());
  };
}
