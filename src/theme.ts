export type Theme = "dark" | "light";

export const THEME_STORAGE_KEY = "endplate-theme";

export const THEME_COLORS: Record<Theme, string> = {
  dark: "#120b0c",
  light: "#0e141a",
};

export function isTheme(value: unknown): value is Theme {
  return value === "dark" || value === "light";
}

export function resolveTheme(value: unknown): Theme {
  return isTheme(value) ? value : "dark";
}

export function nextTheme(theme: Theme): Theme {
  return theme === "dark" ? "light" : "dark";
}

export function readStoredTheme(
  storage?: Pick<Storage, "getItem"> | null,
): Theme {
  try {
    const store = storage ?? (typeof localStorage !== "undefined" ? localStorage : null);
    return resolveTheme(store?.getItem(THEME_STORAGE_KEY) ?? null);
  } catch {
    return "dark";
  }
}

export function themeLabel(theme: Theme): string {
  return theme === "dark" ? "Switch to light mode" : "Switch to dark mode";
}

export function applyTheme(
  theme: Theme,
  doc: Document = document,
  storage?: Pick<Storage, "setItem"> | null,
): void {
  doc.documentElement.setAttribute("data-theme", theme);
  doc.documentElement.style.colorScheme = theme;
  const meta = doc.querySelector('meta[name="theme-color"]');
  if (meta) meta.setAttribute("content", THEME_COLORS[theme]);
  try {
    const store = storage ?? (typeof localStorage !== "undefined" ? localStorage : null);
    store?.setItem(THEME_STORAGE_KEY, theme);
  } catch {
    /* Storage can be blocked; the in-memory theme still applies. */
  }
}
