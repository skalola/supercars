import type { ReactNode } from "react";

export function DeveloperPageHeading({ eyebrow, title, description, titleId, level = 1, children }: {
  eyebrow?: string;
  title: string;
  description?: string;
  titleId?: string;
  level?: 1 | 2;
  children?: ReactNode;
}) {
  const Heading = level === 1 ? "h1" : "h2";
  return <header className="developer-heading">
    {eyebrow && <p className="developer-kicker">{eyebrow}</p>}
    <Heading id={titleId}>{title}</Heading>
    {description && <p className="developer-heading-description">{description}</p>}
    {children}
  </header>;
}
