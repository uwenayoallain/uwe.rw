import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import Lenis from 'lenis';
import SplitType from 'split-type';
import { prefersReducedMotion } from './utils/animation';
import { isTouchDevice } from './utils/dom';

gsap.registerPlugin(ScrollTrigger);

// Unified motion system: all scroll entrances share these values so the
// whole site moves with one voice. Mirrors --duration-* / --ease-* in CSS.
export const MOTION = {
  ease: 'power3.out',
  duration: 0.6,
  stagger: 0.07,
  distance: 24,
};

let lenis = null;
let lenisTicker = null;
let globalResizeObserver = null;
let splitInstances = [];
let preloaderHandler = null;
let refreshTimer = null;
let resizeTimer = null;

function destroyLenis() {
  if (lenisTicker) {
    gsap.ticker.remove(lenisTicker);
    lenisTicker = null;
  }
  if (lenis) {
    lenis.destroy();
    lenis = null;
  }
}

function isTestEnvironment() {
  return typeof navigator !== 'undefined' && navigator.webdriver;
}

function initLenis() {
  destroyLenis();

  // On touch devices native momentum scroll feels better than Lenis
  // scroll-jacking, and avoids the scrub-parallax misalignment it causes.
  if (prefersReducedMotion() || isTestEnvironment() || isTouchDevice()) return null;

  lenis = new Lenis({
    duration: 1.2,
    easing: (t) => Math.min(1, 1.001 - Math.pow(2, -10 * t)),
    orientation: 'vertical',
    gestureOrientation: 'vertical',
    smoothWheel: true,
    touchMultiplier: 2,
  });

  lenis.on('scroll', ScrollTrigger.update);

  lenisTicker = (time) => {
    if (lenis) lenis.raf(time * 1000);
  };
  gsap.ticker.add(lenisTicker);

  gsap.ticker.lagSmoothing(500, 33);

  return lenis;
}

function setupAnchorLinks() {
  if (!lenis) return;

  document.querySelectorAll('a[href^="#"]').forEach((anchor) => {
    anchor.addEventListener('click', function (e) {
      if (!lenis) return;
      const targetId = this.getAttribute('href');
      if (!targetId || targetId === '#') return;

      const targetElement = document.querySelector(targetId);
      if (targetElement) {
        e.preventDefault();
        lenis.scrollTo(targetElement, {
          offset: 0,
          duration: 1.5,
          easing: (t) => Math.min(1, 1.001 - Math.pow(2, -10 * t)),
        });
      }
    });
  });
}

function isPreloaderActive() {
  const preloader = document.getElementById('preloader');
  return Boolean(preloader && window.getComputedStyle(preloader).display !== 'none');
}

function isScrolledPastAbove(el) {
  const rect = el.getBoundingClientRect();
  return rect.bottom <= 0;
}

function clearReducedMotionElements() {
  document.documentElement.classList.add('js-loaded');
  const hiddenTargets = document.querySelectorAll(
    '.fade-up, .project-card, .service-item, .section-title, .bio-title, .page-title, .page-subtitle'
  );
  if (hiddenTargets.length) {
    gsap.set(hiddenTargets, { clearProps: 'transform,opacity' });
  }
}

function initFadeUpAnimations() {
  if (prefersReducedMotion()) return;

  const fadeUpElements = document.querySelectorAll('.fade-up:not(.project-card):not(.service-item):not(.is-split)');

  fadeUpElements.forEach((element) => {
    // One entrance per container: a header whose title already arrives line
    // by line (initTextRevealAnimations) does not also rise as a block.
    if (isScrolledPastAbove(element) || element.querySelector('.is-split')) {
      gsap.set(element, { clearProps: 'transform,opacity' });
      return;
    }

    gsap.set(element, { y: MOTION.distance, opacity: 0 });

    ScrollTrigger.create({
      trigger: element,
      start: 'top 94%',
      onEnter: () => {
        gsap.to(element, {
          y: 0,
          opacity: 1,
          duration: MOTION.duration,
          ease: MOTION.ease,
          onComplete: () => {
            gsap.set(element, { clearProps: 'transform,opacity' });
          },
        });
      },
      once: true,
    });
  });
}

function initServicesAnimation() {
  if (prefersReducedMotion()) return;

  const servicesList = document.querySelector('.services-list');
  if (!servicesList) return;

  const items = servicesList.querySelectorAll('.service-item');

  if (isScrolledPastAbove(servicesList)) {
    gsap.set(items, { clearProps: 'transform,opacity' });
    return;
  }

  gsap.set(items, { y: MOTION.distance, opacity: 0 });

  ScrollTrigger.create({
    trigger: servicesList,
    start: 'top 92%',
    onEnter: () => {
      gsap.to(items, {
        y: 0,
        opacity: 1,
        duration: MOTION.duration,
        // Gaps that close as the list goes on read as one wave; equal gaps
        // read as a metronome
        stagger: { each: MOTION.stagger, ease: 'power1.out' },
        ease: MOTION.ease,
        onComplete: () => {
          gsap.set(items, { clearProps: 'transform,opacity' });
        },
      });
    },
    once: true,
  });
}

function revealStart() {
  return 'top 94%';
}

function initProjectCardsAnimation() {
  if (prefersReducedMotion()) return;

  const projectsGrid = document.querySelector('.projects-grid');
  if (!projectsGrid) return;

  const cards = projectsGrid.querySelectorAll('.project-card');

  cards.forEach((card, i) => {
    const imageContainer = card.querySelector('.project-image-container');
    const triggerEl = imageContainer || card;

    if (isScrolledPastAbove(triggerEl)) {
      gsap.set(card, { clearProps: 'transform,opacity' });
      return;
    }

    gsap.set(card, { y: MOTION.distance, opacity: 0 });

    ScrollTrigger.create({
      trigger: triggerEl,
      start: revealStart(),
      onEnter: () => {
        const delay = (i % 2) * MOTION.stagger;
        gsap.to(card, {
          y: 0,
          opacity: 1,
          duration: MOTION.duration,
          ease: MOTION.ease,
          delay,
          onComplete: () => {
            gsap.set(card, { clearProps: 'transform,opacity' });
          },
        });
      },
      once: true,
    });
  });
}

function initProjectImageParallax() {
  if (prefersReducedMotion() || isTestEnvironment() || isTouchDevice()) return;

  // SVG technical plates are exact 16:10 frames whose outer corner brackets
  // must never be cropped off. Drift the inner radial glow instead of
  // shifting the outer frame boundary.
  document.querySelectorAll('.project-image-parallax .cv-glow').forEach((glow) => {
    gsap.fromTo(
      glow,
      { yPercent: 4 },
      {
        yPercent: -4,
        ease: 'none',
        scrollTrigger: {
          trigger: glow.closest('.project-image-container'),
          start: 'top bottom',
          end: 'bottom top',
          scrub: true,
        },
      }
    );
  });
}

function initTextRevealAnimations() {
  if (prefersReducedMotion()) return;

  const targets = document.querySelectorAll('.section-title, .bio-title, .page-title, .page-subtitle');

  targets.forEach((target) => {
    if (target.classList.contains('is-split')) return;
    if (isScrolledPastAbove(target)) return;

    target.classList.add('is-split');

    const split = new SplitType(target, { types: 'lines,words' });
    splitInstances.push(split);

    if (split.lines) {
      gsap.set(target, { clearProps: 'transform,opacity' });
      split.lines.forEach((line) => {
        const wrapper = document.createElement('div');
        wrapper.className = 'line-mask';
        wrapper.style.overflow = 'hidden';
        wrapper.style.display = 'block';
        line.parentNode.insertBefore(wrapper, line);
        wrapper.appendChild(line);

        gsap.set(line, { yPercent: 105, rotate: 2 });
      });

      ScrollTrigger.create({
        trigger: target,
        start: 'top 94%',
        onEnter: () => {
          gsap.to(split.lines, {
            yPercent: 0,
            rotate: 0,
            duration: 0.8,
            ease: 'power4.out',
            stagger: 0.06,
            onComplete: () => {
              gsap.set(split.lines, { clearProps: 'all' });
            },
          });
        },
        once: true,
      });
    }
  });
}

export function cleanupAnimations() {
  if (preloaderHandler) {
    document.removeEventListener('preloader-complete', preloaderHandler);
    preloaderHandler = null;
  }
  ScrollTrigger.getAll().forEach((t) => t.kill());
  gsap.killTweensOf('*');
  splitInstances.forEach((split) => {
    try {
      split.revert();
    } catch (e) {}
  });
  splitInstances = [];
  document.querySelectorAll('.is-split').forEach((el) => {
    el.classList.remove('is-split');
  });
  ScrollTrigger.clearScrollMemory();
  destroyLenis();
  if (refreshTimer) {
    clearTimeout(refreshTimer);
    refreshTimer = null;
  }
  if (resizeTimer) {
    clearTimeout(resizeTimer);
    resizeTimer = null;
  }
  if (globalResizeObserver) {
    globalResizeObserver.disconnect();
    globalResizeObserver = null;
  }
}

function setupAnimations() {
  if (prefersReducedMotion()) {
    clearReducedMotionElements();
    return;
  }

  initLenis();

  ScrollTrigger.config({
    ignoreMobileResize: true,
  });

  initTextRevealAnimations();
  initFadeUpAnimations();
  initServicesAnimation();
  initProjectCardsAnimation();
  initProjectImageParallax();
  setupAnchorLinks();

  ScrollTrigger.refresh();
  requestAnimationFrame(() => {
    ScrollTrigger.refresh();
  });

  document.documentElement.classList.add('js-loaded');

  clearTimeout(refreshTimer);
  refreshTimer = setTimeout(() => {
    refreshTimer = null;
    ScrollTrigger.refresh();
  }, 500);

  if (!globalResizeObserver) {
    globalResizeObserver = new ResizeObserver(() => {
      clearTimeout(resizeTimer);
      resizeTimer = setTimeout(() => {
        resizeTimer = null;
        ScrollTrigger.refresh();
      }, 200);
    });
  }
  globalResizeObserver.observe(document.body);
}

export function initAnimations() {
  if (prefersReducedMotion()) {
    clearReducedMotionElements();
    return;
  }

  if (isPreloaderActive()) {
    if (preloaderHandler) {
      document.removeEventListener('preloader-complete', preloaderHandler);
    }
    preloaderHandler = () => {
      setupAnimations();
      if (preloaderHandler) {
        document.removeEventListener('preloader-complete', preloaderHandler);
        preloaderHandler = null;
      }
    };
    document.addEventListener('preloader-complete', preloaderHandler);
  } else {
    setupAnimations();
  }
}

export function getLenis() {
  return lenis;
}

export function animateHeroText(selector) {
  const elements = document.querySelectorAll(selector);
  if (!elements.length) return;

  if (prefersReducedMotion()) {
    gsap.set(elements, { clearProps: 'transform,opacity' });
    return;
  }

  elements.forEach((element) => {
    gsap.fromTo(
      element,
      { y: 40, opacity: 0 },
      {
        y: 0,
        opacity: 1,
        duration: 0.85,
        ease: 'power3.out',
        delay: 0.15,
        clearProps: 'transform,opacity',
      }
    );
  });
}
