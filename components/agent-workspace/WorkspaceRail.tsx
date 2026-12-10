"use client";

import { useRef, useState, type ReactNode } from "react";
import { SiteEmblem } from "@/components/site/SiteEmblem";
import { SITE_URL } from "@/lib/seo";
import "./workspace.css";

export function WorkspaceRail({ id, title, brand, children }: { id: string; title: string; brand?: ReactNode; children: ReactNode }) {
  const [open, setOpen] = useState(false);
  const toggle = useRef<HTMLButtonElement>(null);

  function close() {
    setOpen(false);
    toggle.current?.focus();
  }

  return <header className="agent-rail" onClick={event => { if ((event.target as HTMLElement).closest("a")) setOpen(false); }} onKeyDown={event => {
    if (event.key !== "Escape" || !open || (event.target as HTMLElement).closest(".site-account-menu.is-open")) return;
    close();
  }}>
    <div className="agent-mobile-bar">
      <button className="agent-drawer-toggle" ref={toggle} type="button" aria-label="Open navigation"
        aria-expanded={open} aria-controls={id} onClick={() => setOpen(value => !value)}>
        <span aria-hidden="true">{open ? "×" : "☰"}</span>
      </button>
      {brand ?? <strong>{title}</strong>}
    </div>
    {open && <button type="button" className="agent-rail-scrim" aria-label="Close navigation" onClick={close} />}
    <div className="agent-rail-panel" id={id} data-open={open}>
      {brand ? <div className="agent-panel-brand">{brand}</div> : <a className="agent-rail-brand" href={SITE_URL} aria-label="SupercarDash main site"><SiteEmblem /> SupercarDash</a>}
      {children}
    </div>
  </header>;
}
