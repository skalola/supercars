"use client";

import dynamic from "next/dynamic";
import { useEffect, useState } from "react";

const Playground = dynamic(
  () => import("@/components/developers/showcase/EmbeddedPlayground").then((module) => module.EmbeddedPlayground),
  { loading: () => <p role="status">Loading the playground…</p> },
);

export function PlaygroundDisclosure({ sample }: { sample?: string }) {
  const [opened, setOpened] = useState(false);

  useEffect(() => {
    function openFromLocation() {
      if (["#pilot-demo", "#playground"].includes(window.location.hash)) setOpened(true);
    }
    openFromLocation();
    window.addEventListener("hashchange", openFromLocation);
    return () => window.removeEventListener("hashchange", openFromLocation);
  }, []);

  return (
    <details className="home-disclosure showcase" open={opened} onToggle={(event) => setOpened(event.currentTarget.open)}>
      <summary data-cta="embedded_playground_toggle">Open the playground</summary>
      {opened && <Playground sample={sample} />}
    </details>
  );
}
