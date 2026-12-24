import type {
  AnchorsData,
  CameraSpec,
  DynamicsData,
  Manifest,
  ReceptorData,
  StaticData,
} from "./types";

const BASE = import.meta.env.BASE_URL || "/";

async function getJson<T>(file: string): Promise<T> {
  const res = await fetch(`${BASE}specimen/${file}`, { cache: "no-cache" });
  if (!res.ok) {
    throw new Error(`Could not load ${file} (${res.status})`);
  }
  return (await res.json()) as T;
}

export async function loadStaticData(): Promise<StaticData> {
  const [camerasRaw, anchors, receptors, dynamics, manifest] = await Promise.all([
    getJson<{ cameras: Record<string, CameraSpec> }>("cameras.json"),
    getJson<AnchorsData>("anchors.json"),
    getJson<ReceptorData>("receptors.json"),
    getJson<DynamicsData>("dynamics.json"),
    getJson<Manifest>("manifest.json").catch(() => null),
  ]);
  return {
    cameras: camerasRaw.cameras,
    anchors,
    receptors,
    dynamics,
    manifest,
  };
}

export const GLB_URL = `${BASE}specimen/endplate.glb`;
export const PLATE_BASE = `${BASE}specimen/plates`;
export const FILM_URL = `${BASE}specimen/film/endplate-loop.mp4`;
export const POSTER_URL = `${BASE}specimen/film/poster.webp`;
