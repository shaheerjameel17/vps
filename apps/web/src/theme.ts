export const themes = ["system", "light", "dark"] as const;
export type Theme = (typeof themes)[number];

const storageKey = "vps.theme";
const darkQuery = "(prefers-color-scheme: dark)";

export function readTheme(): Theme {
  const stored = localStorage.getItem(storageKey);
  return themes.find((theme) => theme === stored) ?? "system";
}

export function saveTheme(theme: Theme): void {
  localStorage.setItem(storageKey, theme);
  apply();
}

/** Sets `data-theme`, which the @vps/ui tokens read, now and when the system changes. */
export function startTheme(): void {
  window.matchMedia(darkQuery).addEventListener("change", apply);
  // Another tab of the same person.
  window.addEventListener("storage", apply);
  apply();
}

function apply(): void {
  const theme = readTheme();
  const isDark =
    theme === "system" ? window.matchMedia(darkQuery).matches : theme === "dark";
  document.documentElement.dataset.theme = isDark ? "dark" : "light";
}
