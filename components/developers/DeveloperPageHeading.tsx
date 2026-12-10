import type { ReactNode } from "react";

export function DeveloperPageHeading({ eyebrow, title, description, titleId, children }: {
  eyebrow: string;
  title: string;
  description?: string;
  titleId?: string;
  children?: ReactNode;
}) {
  return <header className="developer-heading">
    <p className="developer-kicker">{eyebrow}</p>
    <h1 id={titleId}>{title}</h1>
    {description && <p className="developer-heading-description">{description}</p>}
    {children}
  </header>;
}
