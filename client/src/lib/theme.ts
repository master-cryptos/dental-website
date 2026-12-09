import { brand } from "@shared/brand.config";

/** Writes the brand palette and fonts from brand.config.ts as CSS variables. */
export function applyTheme() {
  const root = document.documentElement;
  const { colors, fonts } = brand.theme;
  root.style.setProperty("--paper", colors.paper);
  root.style.setProperty("--housing", colors.housing);
  root.style.setProperty("--graphite", colors.graphite);
  root.style.setProperty("--signal", colors.signal);
  root.style.setProperty("--go", colors.go);
  root.style.setProperty("--font-headline-family", `"${fonts.headline}"`);
  root.style.setProperty("--font-body-family", `"${fonts.body}"`);
}
