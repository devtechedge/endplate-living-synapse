import { useEffect, useMemo, useRef } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import * as THREE from "three";
import type { AnchorsData, LabelPlacement, Vec3 } from "../data/types";

export interface ActiveLabel {
  id: string;
  label: string;
  position: Vec3;
  dx: number;
  dy: number;
}

const MOBILE_SKIP: Record<string, string[]> = {
  overview: ["axon", "fold"],
  axon: ["bouton"],
  bouton: ["cleft"],
  cleft: ["active_zone"],
  sarcomere: ["fold"],
};

export function getActiveLabels(
  anchors: AnchorsData,
  cameraMode: string,
  labelsOn: boolean,
  mobile = false,
): ActiveLabel[] {
  if (!labelsOn || cameraMode === "free") return [];
  const placements: LabelPlacement[] =
    anchors.labelsByCamera[cameraMode] ?? anchors.labelsByCamera.overview ?? [];
  const byId = new Map(anchors.anchors.map((a) => [a.id, a]));
  const out: ActiveLabel[] = [];
  for (const p of placements) {
    if (mobile && (MOBILE_SKIP[cameraMode] ?? []).includes(p.id)) continue;
    const a = byId.get(p.id);
    if (!a) continue;
    const scale = mobile ? 0.78 : 1;
    out.push({
      id: a.id,
      label: a.label,
      position: a.position,
      dx: Math.round(p.dx * scale),
      dy: Math.round(p.dy * scale),
    });
    if (out.length >= 5) break;
  }
  return out;
}

export function LabelsLayer({ items }: { items: ActiveLabel[] }) {
  return (
    <div className="labels-layer" aria-hidden="true">
      {items.map((item) => (
        <div
          key={item.id}
          className="scene-label"
          data-label-anchor={item.id}
          style={
            {
              "--dx": `${item.dx}px`,
              "--dy": `${item.dy}px`,
            } as React.CSSProperties
          }
        >
          <svg className="scene-label__svg" width="1" height="1" aria-hidden="true">
            <line x1="0" y1="0" x2={item.dx} y2={item.dy} />
            <circle cx="0" cy="0" r="3.2" />
          </svg>
          <span className="scene-label__text">{item.label}</span>
        </div>
      ))}
    </div>
  );
}

/** Lives inside the R3F canvas and moves DOM labels in sync with the camera. */
export function LabelProjector({ items }: { items: ActiveLabel[] }) {
  const { camera, size } = useThree();
  const elements = useRef(new Map<string, HTMLElement>());
  const vec = useMemo(() => new THREE.Vector3(), []);
  const key = items.map((i) => i.id).join("|");

  useEffect(() => {
    const map = elements.current;
    map.clear();
    const nodes = document.querySelectorAll<HTMLElement>("[data-label-anchor]");
    nodes.forEach((el) => {
      const id = el.dataset.labelAnchor;
      if (id) map.set(id, el);
    });
    return () => {
      map.clear();
    };
  }, [key]);

  useFrame(() => {
    if (items.length === 0) return;
    for (const item of items) {
      const el = elements.current.get(item.id);
      if (!el) continue;
      vec.set(item.position[0], item.position[1], item.position[2]).project(camera);
      const x = (vec.x * 0.5 + 0.5) * size.width;
      const y = (-vec.y * 0.5 + 0.5) * size.height;
      const visible =
        vec.z < 1 &&
        vec.z > -1 &&
        x > 44 &&
        x < size.width - 44 &&
        y > 40 &&
        y < size.height - 40;
      el.style.transform = `translate3d(${x.toFixed(1)}px, ${y.toFixed(1)}px, 0)`;
      el.style.opacity = visible ? "1" : "0";
    }
  });

  return null;
}
