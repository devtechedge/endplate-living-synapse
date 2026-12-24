export type Quality = "high" | "low";

/**
 * `?quality=low` skips the post-processing chain and caps the DPR at 1.
 * It exists for software-WebGL CI runners (and low-power devices), where
 * the full bloom/DoF chain is far too slow; the live scene still renders.
 */
export function resolveQuality(search: string | undefined): Quality {
  if (!search) return "high";
  return new URLSearchParams(search).get("quality") === "low" ? "low" : "high";
}

export function isLowQuality(): boolean {
  return typeof window !== "undefined" && resolveQuality(window.location.search) === "low";
}
