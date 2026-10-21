import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import Lenis from 'lenis';
import SplitType from 'split-type';
import { coverElement, dissolveCover } from './pixel-dissolve';
import { isTouchDevice } from './utils/dom';

gsap.registerPlugin(ScrollTrigger);

// Unified motion system — all scroll entrances share these values so the
// whole site moves with one voice. Mirrors --duration-* / --ease-* in CSS.
export const MOTION = {
    ease: 'power3.out',
    duration: 0.8,
    stagger: 0.08,
    distance: 40,
};

let lenis = null;
let globalResizeObserver = null;
let hasInitialized = false;
let splitInstances = [];

function destroyLenis() {
    if (lenis) {
        lenis.destroy();
        lenis = null;
    }
}

function prefersReducedMotion() {
    return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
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

    gsap.ticker.add((time) => {
        if (lenis) lenis.raf(time * 1000);
    });

    gsap.ticker.lagSmoothing(500, 33);

    return lenis;
}

function setupAnchorLinks() {
    document.querySelectorAll('a[href^="#"]').forEach(anchor => {
        anchor.addEventListener('click', function (e) {
            e.preventDefault();
            const targetId = this.getAttribute('href');
            if (targetId === '#') return;

            const targetElement = document.querySelector(targetId);
            if (targetElement && lenis) {
                lenis.scrollTo(targetElement, {
                    offset: 0,
                    duration: 1.5,
                    easing: (t) => Math.min(1, 1.001 - Math.pow(2, -10 * t)),
                });
            }
        });
    });
}

function initFadeUpAnimations(isFirstLoad) {
    if (prefersReducedMotion()) return;

    const fadeUpElements = document.querySelectorAll('.fade-up');

    fadeUpElements.forEach(element => {
        // On view transitions, show elements already in viewport immediately
        if (!isFirstLoad) {
            const rect = element.getBoundingClientRect();
            if (rect.top < window.innerHeight) {
                gsap.set(element, { y: 0, opacity: 1, clearProps: "transform" });
                return;
            }
        }

        gsap.set(element, { y: MOTION.distance, opacity: 0 });

        ScrollTrigger.create({
            trigger: element,
            start: 'top 85%',
            onEnter: () => {
                gsap.to(element, {
                    y: 0,
                    opacity: 1,
                    duration: MOTION.duration,
                    ease: MOTION.ease,
                    onComplete: () => {
                        // Clear transform so CSS hover effects can work
                        if (getComputedStyle(element).transition !== 'all 0s ease 0s') {
                            gsap.set(element, { clearProps: "transform" });
                        }
                    }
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

    gsap.set(items, { y: MOTION.distance, opacity: 0 });

    ScrollTrigger.create({
        trigger: servicesList,
        start: 'top 80%',
        onEnter: () => {
            gsap.to(items, {
                y: 0,
                opacity: 1,
                duration: MOTION.duration,
                stagger: MOTION.stagger,
                ease: MOTION.ease,
                onComplete: () => {
                    gsap.set(items, { clearProps: "transform,opacity" });
                }
            });
        },
        once: true,
    });
}

function initMagneticLinks() {
    // Hover-follow is meaningless on touch and can leave a stale transform
    // after a tap, so skip it on coarse pointers.
    if (prefersReducedMotion() || isTouchDevice()) return;

    const links = document.querySelectorAll('.magnetic-link');

    links.forEach(link => {
        if (link._moveHandler) link.removeEventListener('mousemove', link._moveHandler);
        if (link._leaveHandler) link.removeEventListener('mouseleave', link._leaveHandler);
        if (link._enterHandler) link.removeEventListener('mouseenter', link._enterHandler);

        // Reduce magnetic multiplier for large elements like footer link cards to keep it premium and subtle
        const isLargeCard = link.classList.contains('footer-link');
        const multiplier = isLargeCard ? 0.08 : 0.3;

        let xTo = null;
        let yTo = null;

        // Recreated on each enter — the elastic leave tween overwrites the
        // quickTo tween, so stale setters can't be reused after a leave.
        const enterHandler = () => {
            xTo = gsap.quickTo(link, 'x', { duration: 0.3, ease: 'power2.out' });
            yTo = gsap.quickTo(link, 'y', { duration: 0.3, ease: 'power2.out' });
        };

        const moveHandler = (e) => {
            if (!xTo) enterHandler();
            const rect = link.getBoundingClientRect();
            const x = e.clientX - rect.left - rect.width / 2;
            const y = e.clientY - rect.top - rect.height / 2;
            xTo(x * multiplier);
            yTo(y * multiplier);
        };

        const leaveHandler = () => {
            xTo = null;
            yTo = null;
            gsap.to(link, {
                x: 0,
                y: 0,
                duration: 0.6,
                ease: 'elastic.out(1, 0.5)',
                overwrite: true,
            });
        };

        link._enterHandler = enterHandler;
        link._moveHandler = moveHandler;
        link._leaveHandler = leaveHandler;

        link.addEventListener('mouseenter', enterHandler);
        link.addEventListener('mousemove', moveHandler);
        link.addEventListener('mouseleave', leaveHandler);
    });
}

// A reveal should not start while most of the element is still below the
// fold: trigger once its bottom edge is inside the viewport. Elements taller
// than most of the viewport can never satisfy that, so they go at the
// halfway point instead.
function revealStart(el) {
    return () => (el.offsetHeight > window.innerHeight * 0.8 ? 'top 50%' : 'bottom 96%');
}

function initProjectCardsAnimation() {
    if (prefersReducedMotion()) return;

    const projectsGrid = document.querySelector('.projects-grid');
    if (!projectsGrid) return;

    const cards = projectsGrid.querySelectorAll('.project-card');

    cards.forEach((card, i) => {
        gsap.set(card, { y: MOTION.distance, opacity: 0 });

        // Pixel unveil: the image dissolves in block-by-block while the card
        // fades up — the same ordered-dither language as the preloader and
        // page transitions.
        const imageContainer = card.querySelector('.project-image-container');
        const cover = imageContainer ? coverElement(imageContainer) : null;

        ScrollTrigger.create({
            trigger: imageContainer || card,
            start: revealStart(imageContainer || card),
            onEnter: () => {
                const delay = (i % 2) * MOTION.stagger;
                gsap.to(card, {
                    y: 0,
                    opacity: 1,
                    duration: MOTION.duration,
                    ease: MOTION.ease,
                    delay,
                    onComplete: () => {
                        gsap.set(card, { clearProps: "transform,opacity" });
                    }
                });
                if (cover) {
                    gsap.delayedCall(delay, () => dissolveCover(cover, 650));
                }
            },
            once: true,
        });
    });
}

function initPixelReveals() {
    if (prefersReducedMotion()) return;

    // Any [data-pixel-reveal] container dissolves in block-by-block on
    // scroll — the same ordered-dither language as the preloader, page
    // transitions, and project cards. Container must be positioned.
    document.querySelectorAll('[data-pixel-reveal]').forEach(el => {
        const cover = coverElement(el);
        if (!cover) return;
        ScrollTrigger.create({
            trigger: el,
            start: revealStart(el),
            onEnter: () => dissolveCover(cover, 650),
            once: true,
        });
    });
}

function initProjectImageParallax() {
    if (prefersReducedMotion() || isTestEnvironment() || isTouchDevice()) return;

    // Subtle depth: the oversized image wrapper drifts vertically inside its
    // overflow-hidden container as it crosses the viewport. The wrapper is
    // separate from the images so CSS hover zooms keep their own transform.
    // Anchored to the top and drifting up: these are UI screenshots whose
    // headings sit at the very top edge, so any crop has to come off the bottom.
    document.querySelectorAll('.project-image-parallax').forEach(wrapper => {
        gsap.fromTo(wrapper,
            { yPercent: 0 },
            {
                yPercent: -8,
                ease: 'none',
                scrollTrigger: {
                    trigger: wrapper.parentElement,
                    start: 'top bottom',
                    end: 'bottom top',
                    scrub: true,
                }
            }
        );
    });
}

function initStatCounters() {
    if (prefersReducedMotion()) return;

    document.querySelectorAll('.stat-number').forEach(el => {
        // Parse values like "5+", "100%", "<100ms" — animate the number, keep prefix and suffix
        const text = el.textContent.trim();
        const match = text.match(/^([<>]?\s*)(\d+)(.*)$/);
        if (!match) return;

        const prefix = match[1] || '';
        const target = parseInt(match[2], 10);
        const suffix = match[3] || '';
        const counter = { value: 0 };

        ScrollTrigger.create({
            trigger: el,
            start: 'top 90%',
            onEnter: () => {
                gsap.to(counter, {
                    value: target,
                    duration: 1.2,
                    ease: 'power2.out',
                    onUpdate: () => {
                        el.textContent = prefix + Math.round(counter.value) + suffix;
                    },
                });
            },
            once: true,
        });
    });
}

function initAboutStatsAnimation() {
    if (prefersReducedMotion()) return;

    // 1. Landing page about stats
    const landingStats = document.querySelector('.about-stats');
    if (landingStats) {
        const items = landingStats.querySelectorAll('.stat-item');
        gsap.set(items, { x: 50, opacity: 0 });
        ScrollTrigger.create({
            trigger: landingStats,
            start: 'top 85%',
            onEnter: () => {
                gsap.to(items, {
                    x: 0,
                    opacity: 1,
                    duration: MOTION.duration,
                    stagger: MOTION.stagger * 1.5,
                    ease: MOTION.ease,
                    onComplete: () => {
                        gsap.set(items, { clearProps: "transform" });
                    }
                });
            },
            once: true,
        });
    }

    // 2. About page stats
    const pageStats = document.querySelector('.stats-grid');
    if (pageStats) {
        const items = pageStats.querySelectorAll('.stat-item');
        gsap.set(items, { x: 50, opacity: 0 });
        ScrollTrigger.create({
            trigger: pageStats,
            start: 'top 85%',
            onEnter: () => {
                gsap.to(items, {
                    x: 0,
                    opacity: 1,
                    duration: MOTION.duration,
                    stagger: MOTION.stagger * 1.5,
                    ease: MOTION.ease,
                    onComplete: () => {
                        gsap.set(items, { clearProps: "transform" });
                    }
                });
            },
            once: true,
        });
    }
}

function initTextRevealAnimations() {
    if (prefersReducedMotion()) return;

    const targets = document.querySelectorAll('.section-title, .section-heading, .page-title, .page-subtitle');
    
    targets.forEach(target => {
        if (target.classList.contains('is-split')) return;
        target.classList.add('is-split');

        const split = new SplitType(target, { types: 'lines,words' });
        splitInstances.push(split);
        
        if (split.lines) {
            split.lines.forEach(line => {
                const wrapper = document.createElement('div');
                wrapper.className = 'line-mask';
                wrapper.style.overflow = 'hidden';
                wrapper.style.display = 'block';
                line.parentNode.insertBefore(wrapper, line);
                wrapper.appendChild(line);
                
                gsap.set(line, { yPercent: 105, rotate: 2 });
            });

            const rect = target.getBoundingClientRect();
            const isAtTop = rect.top < window.innerHeight;
            const preloader = document.getElementById("preloader");
            const preloaderActive = preloader && window.getComputedStyle(preloader).display !== 'none';

            if (isAtTop && preloaderActive) {
                const runReveal = () => {
                    gsap.to(split.lines, {
                        yPercent: 0,
                        rotate: 0,
                        duration: 1.4,
                        ease: 'power4.out',
                        stagger: 0.08,
                        onComplete: () => {
                            gsap.set(split.lines, { clearProps: 'all' });
                        }
                    });
                };
                const handlePreloaderComplete = () => {
                    runReveal();
                    document.removeEventListener("preloader-complete", handlePreloaderComplete);
                };
                document.addEventListener("preloader-complete", handlePreloaderComplete);
            } else if (isAtTop) {
                gsap.to(split.lines, {
                    yPercent: 0,
                    rotate: 0,
                    duration: 1.4,
                    ease: 'power4.out',
                    stagger: 0.08,
                    delay: 0.1,
                    onComplete: () => {
                        gsap.set(split.lines, { clearProps: 'all' });
                    }
                });
            } else {
                ScrollTrigger.create({
                    trigger: target,
                    start: 'top 88%',
                    onEnter: () => {
                        gsap.to(split.lines, {
                            yPercent: 0,
                            rotate: 0,
                            duration: 1.4,
                            ease: 'power4.out',
                            stagger: 0.08,
                            onComplete: () => {
                                gsap.set(split.lines, { clearProps: 'all' });
                            }
                        });
                    },
                    once: true,
                });
            }
        }
    });
}

function initParallaxScrolling() {
    // scrub parallax drifts out of sync with native touch scrolling, so this
    // is disabled on touch — the main source of mobile jank/misalignment.
    if (prefersReducedMotion() || isTestEnvironment() || isTouchDevice()) return;

    const cards = document.querySelectorAll('.project-card');
    cards.forEach((card, index) => {
        const speed = (index % 2 === 0) ? -25 : 25;
        gsap.fromTo(card,
            { y: 0 },
            {
                y: speed,
                ease: 'none',
                scrollTrigger: {
                    trigger: card,
                    start: 'top bottom',
                    end: 'bottom top',
                    scrub: true,
                }
            }
        );
    });

    const sections = document.querySelectorAll('.section');
    sections.forEach(section => {
        const container = section.querySelector('.container');
        if (!container) return;
        gsap.fromTo(container,
            { y: -15 },
            {
                y: 15,
                ease: 'none',
                scrollTrigger: {
                    trigger: section,
                    start: 'top bottom',
                    end: 'bottom top',
                    scrub: true,
                }
            }
        );
    });
}

export function cleanupAnimations() {
    document.querySelectorAll('.magnetic-link').forEach(link => {
        if (link._enterHandler) link.removeEventListener('mouseenter', link._enterHandler);
        if (link._moveHandler) link.removeEventListener('mousemove', link._moveHandler);
        if (link._leaveHandler) link.removeEventListener('mouseleave', link._leaveHandler);
    });
    ScrollTrigger.getAll().forEach(t => t.kill());
    gsap.killTweensOf('*');
    splitInstances.forEach(split => {
        try {
            split.revert();
        } catch (e) {}
    });
    splitInstances = [];
    ScrollTrigger.clearScrollMemory();
    destroyLenis();
    if (globalResizeObserver) {
        globalResizeObserver.disconnect();
        globalResizeObserver = null;
    }
}

function setupAnimations(isFirstLoad) {
    initLenis();

    ScrollTrigger.config({
        ignoreMobileResize: true,
    });

    initTextRevealAnimations();
    initFadeUpAnimations(isFirstLoad);
    initServicesAnimation();
    initMagneticLinks();
    initProjectCardsAnimation();
    initPixelReveals();
    initProjectImageParallax();
    initStatCounters();
    initAboutStatsAnimation();
    initParallaxScrolling();
    setupAnchorLinks();

    ScrollTrigger.refresh();

    document.documentElement.classList.add('js-loaded');

    setTimeout(() => {
        ScrollTrigger.refresh();
    }, 500);

    if (!globalResizeObserver) {
        let resizeTimer = null;
        globalResizeObserver = new ResizeObserver(() => {
            clearTimeout(resizeTimer);
            resizeTimer = setTimeout(() => {
                ScrollTrigger.refresh();
            }, 200);
        });
    }
    globalResizeObserver.observe(document.body);
}

export function initAnimations() {
    const isFirstLoad = !hasInitialized;
    hasInitialized = true;

    const preloader = document.getElementById("preloader");
    const preloaderActive = preloader && window.getComputedStyle(preloader).display !== 'none';

    if (preloaderActive) {
        const handlePreloader = () => {
            setupAnimations(isFirstLoad);
            document.removeEventListener("preloader-complete", handlePreloader);
        };
        document.addEventListener("preloader-complete", handlePreloader);
    } else {
        setupAnimations(isFirstLoad);
    }
}

export function getLenis() {
    return lenis;
}

export function animateHeroText(selector) {
    const elements = document.querySelectorAll(selector);
    if (!elements.length) return;

    elements.forEach(element => {
        gsap.fromTo(element,
            { y: 50, opacity: 0 },
            {
                y: 0,
                opacity: 1,
                duration: 1,
                ease: 'power3.out',
                delay: 0.3
            }
        );
    });
}
