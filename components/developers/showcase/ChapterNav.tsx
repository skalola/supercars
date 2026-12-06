"use client";
import { useEffect, useRef, useState } from "react";

export const chapters = [
  ["overview", "Overview"],
  ["capabilities", "Automotive intelligence"],
  ["vehicle", "Vehicle resolution"],
  ["lifetime", "Lifetime VIN intelligence"],
  ["fitment", "Parts and fitment"],
  ["verification", "Knowledge verification"],
  ["adaptive", "Adaptive intelligence"],
  ["benchmarks", "Benchmarks"],
  ["applications", "Applications"],
  ["playground", "Developer playground"],
  ["integration", "API access"],
  ["specification", "System card"],
] as const;

export function ChapterNav() {
  const [active, setActive] = useState<string>("overview");
  const menu = useRef<HTMLDetailsElement>(null);
  useEffect(() => {
    const sections = chapters
      .map(([id]) => document.getElementById(id))
      .filter((el): el is HTMLElement => Boolean(el));
    const root = document.querySelector<HTMLElement>(".editorial");
    const headers = [
      document.querySelector<HTMLElement>(".site-header"),
      document.querySelector<HTMLElement>(".developer-nav"),
    ].filter((el): el is HTMLElement => !!el);
    const position = () => {
      const bottom = Math.max(
        0,
        ...headers
          .filter((el) => getComputedStyle(el).position === "sticky")
          .map((el) => (parseFloat(getComputedStyle(el).top) || 0) + el.getBoundingClientRect().height),
      );
      root?.style.setProperty("--header-offset", Math.ceil(bottom) + "px");
    };
    const sizes = new ResizeObserver(position);
    headers.forEach((el) => sizes.observe(el));
    position();
    let frame = 0;
    const update = () => {
      frame = 0;
      const threshold = Math.min(innerHeight * 0.34, 240);
      const current = sections.filter((el) => el.getBoundingClientRect().top <= threshold).at(-1);
      setActive(
        innerHeight + scrollY >= document.documentElement.scrollHeight - 3
          ? "specification"
          : (current?.id ?? "overview"),
      );
    };
    const onScroll = () => {
      if (!frame) frame = requestAnimationFrame(update);
    };
    const observer = new IntersectionObserver((entries) => {
      for (const entry of entries)
        if (entry.isIntersecting) {
          entry.target.classList.add("chapter-entered");
          observer.unobserve(entry.target);
        }
    });
    sections.forEach((el) => observer.observe(el));
    update();
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onScroll);
    return () => {
      sizes.disconnect();
      observer.disconnect();
      cancelAnimationFrame(frame);
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onScroll);
    };
  }, []);
  const links = chapters.map(([id, name]) => (
    <a
      key={id}
      href={"#" + id}
      aria-current={active === id ? "location" : undefined}
      onClick={() => {
        if (menu.current) {
          menu.current.open = false;
        }
      }}
    >
      {name}
    </a>
  ));
  return (
    <nav className="chapter-nav" aria-label="Showcase sections">
      <div className="chapter-list">{links}</div>
      <details
        ref={menu}
        onKeyDown={(e) => {
          if (e.key === "Escape" && menu.current) {
            menu.current.open = false;
            menu.current.querySelector("summary")?.focus();
          }
        }}
      >
        <summary>
          Sections <b>{chapters.find(([id]) => id === active)?.[1]}</b>
        </summary>
        <div>{links}</div>
      </details>
    </nav>
  );
}
