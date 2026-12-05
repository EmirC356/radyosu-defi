"use client";

import { useEffect } from "react";

/**
 * Home: sections marked `data-reveal` fade and rise once as they enter the viewport. Nothing is hidden in the HTML:
 * this hides a section only after the script has run and only if it is below the fold. It does nothing for an
 * automated browser (navigator.webdriver: full-page headless screenshots), in a page that is not being shown
 * (document.hidden) or under prefers-reduced-motion. A plain scroll listener, not an IntersectionObserver: an
 * observer stays silent in a page that is scrolled but not painted, which would leave the sections hidden.
 */
export function Reveal() {
  useEffect(() => {
    if (navigator.webdriver || document.hidden || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    let waiting = [...document.querySelectorAll<HTMLElement>("[data-reveal]")].filter((el) => el.getBoundingClientRect().top > window.innerHeight);
    for (const el of waiting) el.classList.add("reveal", "reveal-wait");
    const check = () => {
      const line = window.innerHeight * 0.92;
      waiting = waiting.filter((el) => {
        if (el.getBoundingClientRect().top > line) return true;
        el.classList.remove("reveal-wait");
        return false;
      });
      if (waiting.length === 0) stop();
    };
    const stop = () => {
      window.removeEventListener("scroll", check);
      window.removeEventListener("resize", check);
    };
    window.addEventListener("scroll", check, { passive: true });
    window.addEventListener("resize", check, { passive: true });
    return () => {
      stop();
      for (const el of waiting) el.classList.remove("reveal-wait");
    };
  }, []);
  return null;
}
