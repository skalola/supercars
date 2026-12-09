"use client";

import { useEffect, useState } from "react";

const stages = [
  ["product", "Vehicle"], ["capabilities", "Maintenance"], ["verification", "Parts"],
  ["ecosystem", "Service"], ["brain", "History"],
] as const;

export function JourneyNavigation() {
  const [active, setActive] = useState<string>();
  useEffect(() => {
    const visible = new Set<string>();
    const observer = new IntersectionObserver(entries => {
      entries.forEach(entry => {
        if (entry.isIntersecting) visible.add(entry.target.id);
        else visible.delete(entry.target.id);
      });
      setActive(stages.find(([id]) => visible.has(id))?.[0]);
    }, { rootMargin: "-24% 0px -60% 0px" });
    stages.forEach(([id]) => {
      const section = document.getElementById(id);
      if (section) observer.observe(section);
    });
    return () => observer.disconnect();
  }, []);

  return <nav className="home-container commerce-story-nav" aria-label="Commerce workflow">
    <ol>{stages.map(([id, label], index) => <li key={id}>
      <a href={`#${id}`} data-cta={`workflow_${id}`} aria-current={active === id ? "location" : undefined}>
        <span aria-hidden="true">0{index + 1}</span>{label}
      </a>
    </li>)}</ol>
  </nav>;
}
