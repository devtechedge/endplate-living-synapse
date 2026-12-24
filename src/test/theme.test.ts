import { describe, expect, it, vi } from "vitest";
import {
  THEME_COLORS,
  THEME_STORAGE_KEY,
  applyTheme,
  nextTheme,
  readStoredTheme,
  resolveTheme,
  themeLabel,
} from "../theme";

describe("theme helpers", () => {
  it("accepts dark and light and falls back to dark for anything else", () => {
    expect(resolveTheme("dark")).toBe("dark");
    expect(resolveTheme("light")).toBe("light");
    expect(resolveTheme(null)).toBe("dark");
    expect(resolveTheme(undefined)).toBe("dark");
    expect(resolveTheme("sepia")).toBe("dark");
  });

  it("toggles between dark and light", () => {
    expect(nextTheme("dark")).toBe("light");
    expect(nextTheme("light")).toBe("dark");
  });

  it("labels the action by the theme to switch to", () => {
    expect(themeLabel("dark")).toBe("Switch to light mode");
    expect(themeLabel("light")).toBe("Switch to dark mode");
  });

  it("reads the stored theme and falls back when storage is empty or broken", () => {
    expect(readStoredTheme({ getItem: (key) => (key === THEME_STORAGE_KEY ? "light" : null) })).toBe("light");
    expect(readStoredTheme({ getItem: () => "neon" })).toBe("dark");
    expect(readStoredTheme({ getItem: () => null })).toBe("dark");
    expect(
      readStoredTheme({
        getItem: () => {
          throw new Error("storage blocked");
        },
      }),
    ).toBe("dark");
  });

  it("applies the theme to the root element, theme-color meta and storage", () => {
    const attrs: Record<string, string> = {};
    const metaAttrs: Record<string, string> = {};
    const setItem = vi.fn();
    const doc = {
      documentElement: {
        style: { colorScheme: "" },
        setAttribute: (name: string, value: string) => {
          attrs[name] = value;
        },
      },
      querySelector: (selector: string) =>
        selector === 'meta[name="theme-color"]'
          ? { setAttribute: (name: string, value: string) => (metaAttrs[name] = value) }
          : null,
    } as unknown as Document;

    applyTheme("light", doc, { setItem });

    expect(attrs["data-theme"]).toBe("light");
    expect(doc.documentElement.style.colorScheme).toBe("light");
    expect(metaAttrs["content"]).toBe(THEME_COLORS.light);
    expect(setItem).toHaveBeenCalledWith(THEME_STORAGE_KEY, "light");
  });

  it("still applies the theme when storage throws", () => {
    const attrs: Record<string, string> = {};
    const doc = {
      documentElement: {
        style: { colorScheme: "" },
        setAttribute: (name: string, value: string) => {
          attrs[name] = value;
        },
      },
      querySelector: () => null,
    } as unknown as Document;
    const storage = {
      setItem: () => {
        throw new Error("quota");
      },
    };

    expect(() => applyTheme("dark", doc, storage)).not.toThrow();
    expect(attrs["data-theme"]).toBe("dark");
  });
});
