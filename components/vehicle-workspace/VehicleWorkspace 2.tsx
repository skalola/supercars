import type { ComponentPropsWithoutRef, ReactNode } from "react";

type VehicleWorkspaceProps = ComponentPropsWithoutRef<"main"> & {
  children: ReactNode;
  surface: "model" | "vehicle";
};

export function VehicleWorkspace({ children, className, surface, ...props }: VehicleWorkspaceProps) {
  const surfaceClass = surface === "model" ? "model-intelligence-shell" : "vehicle-intelligence-shell";
  return (
    <main className={[surfaceClass, className].filter(Boolean).join(" ")} data-vehicle-workspace={surface} {...props}>
      {children}
    </main>
  );
}

export function VehicleWorkspaceStats({ children, className, ...props }: ComponentPropsWithoutRef<"section">) {
  return (
    <section className={["vehicle-intelligence-hero-stats", className].filter(Boolean).join(" ")} {...props}>
      {children}
    </section>
  );
}

export function VehicleWorkspaceDashboard({ children, className, ...props }: ComponentPropsWithoutRef<"section">) {
  return (
    <section className={["vehicle-intelligence-dashboard", className].filter(Boolean).join(" ")} {...props}>
      {children}
    </section>
  );
}
