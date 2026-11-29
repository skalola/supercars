import { MAKER_SITE_CONFIGS } from "@/lib/maker-sites/config";

export type NavigationLink = {
  href: string;
  label: string;
};

export type NavigationMake = {
  slug: string;
  hostname: string;
  displayName: string;
};

export type NavigationModel = {
  slug: string;
  name: string;
};

export const primaryNavigationLinks: NavigationLink[] = [
  { href: "/garage", label: "Garage" },
  { href: "/meets", label: "Meets" },
  { href: "/clubs", label: "Clubs" },
];

export const secondaryNavigationLinks: NavigationLink[] = [];

export const navigationMakes: NavigationMake[] = [...MAKER_SITE_CONFIGS]
  .filter((maker) => maker.enabled)
  .sort((left, right) => left.displayName.localeCompare(right.displayName));

export function appendGarageTab(href: string, tab: string) {
  const separator = href.includes("?") ? "&" : "?";
  return `${href}${separator}tab=${encodeURIComponent(tab)}#garage-collection`;
}
