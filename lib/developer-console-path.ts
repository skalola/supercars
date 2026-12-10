export const apiConsoleTabs = [
  { id: "parts", label: "Parts test key" },
  { id: "service", label: "Service Shop test key" },
  { id: "catalog", label: "Catalog data" },
  { id: "results", label: "Results" },
  { id: "integrations", label: "Integrations" },
  { id: "tools", label: "API tools" },
] as const;

export type ApiConsoleTab = (typeof apiConsoleTabs)[number]["id"];

export function apiConsoleHref(tab: ApiConsoleTab, params?: Record<string, string>) {
  return `/developers/playground?${new URLSearchParams({ ...params, mode: "api", tab })}`;
}
