"use client";

import { useEffect } from "react";

/**
 * Home: sections marked `data-reveal` fade and rise once as they enter the viewport.
 *
 * Nothing is hidden in the HTML, and nothing is hidden on load either: a page that is never scrolled (JavaScript
 * off, a full-page headless screenshot) shows every section. Only the visitor's first scroll arms it: the sections
 * still below the fold at that moment are hidden, and each one appears as it comes into view. Not under
 * prefers-reduced-motion. A plain scroll listener, not an IntersectionObserver: an observer stays silent in a page
 * that is scrolled but not painted, which would leave the sections hidden.
 */
export function Reveal() {
  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    let waiting: HTMLElement[] | null = null;
    const onScroll = () => {
      if (waiting === null) {
        waiting = [...document.querySelectorAll<HTMLElement>("[data-reveal]")].filter((el) => el.getBoundingClientRect().top > window.innerHeight);
        for (const el of waiting) el.classList.add("reveal", "reveal-wait");
        return;
      }
      const line = window.innerHeight * 0.92;
      waiting = waiting.filter((el) => {
        if (el.getBoundingClientRect().top > line) return true;
        el.classList.remove("reveal-wait");
        return false;
      });
      if (waiting.length === 0) stop();
    };
    const stop = () => {
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onScroll);
    };
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onScroll, { passive: true });
    return () => {
      stop();
      for (const el of waiting ?? []) el.classList.remove("reveal-wait");
    };
  }, []);
  return null;
}
