import { useEffect, useMemo } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import type { ReceptorData, DynamicsData } from "../data/types";
import { useEndplate } from "../state/store";
import { computePhysiology } from "../state/timeline";

interface ReceptorsProps {
  receptors: ReceptorData;
  dynamics: DynamicsData;
}

function buildRosetteGeometry(): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [];
  for (let k = 0; k < 5; k++) {
    const a = (k / 5) * Math.PI * 2 + 0.3;
    const g = new THREE.SphereGeometry(0.021, 8, 6);
    g.translate(Math.cos(a) * 0.040, 0.008 * Math.sin(a * 2), Math.sin(a) * 0.040);
    parts.push(g);
  }
  const base = new THREE.SphereGeometry(0.027, 8, 6);
  base.scale(1, 0.48, 1);
  base.translate(0, -0.012, 0);
  parts.push(base);
  const merged = mergeGeometries(parts, false);
  parts.forEach((p) => p.dispose());
  if (!merged) throw new Error("Could not merge receptor geometry");
  merged.computeVertexNormals();
  return merged;
}

export function Receptors({ receptors, dynamics }: ReceptorsProps) {
  const count = receptors.receptors.length;

  const { group, base, glow, geometry, baseMaterial, glowMaterial } = useMemo(() => {
    const geometry = buildRosetteGeometry();
    const baseMaterial = new THREE.MeshPhysicalMaterial({
      color: new THREE.Color("#cfe4d7"),
      roughness: 0.28,
      clearcoat: 0.55,
      clearcoatRoughness: 0.18,
      emissive: new THREE.Color("#3fae8c"),
      emissiveIntensity: 0.18,
    });
    const glowMaterial = new THREE.MeshBasicMaterial({
      color: 0xffffff,
      transparent: true,
      opacity: 1,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      toneMapped: false,
    });
    const baseMesh = new THREE.InstancedMesh(geometry, baseMaterial, count);
    const glowMesh = new THREE.InstancedMesh(geometry, glowMaterial, count);
    baseMesh.frustumCulled = false;
    glowMesh.frustumCulled = false;
    glowMesh.renderOrder = 3;
    baseMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    glowMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    const colors = new Float32Array(count * 3);
    const attr = new THREE.InstancedBufferAttribute(colors, 3);
    attr.setUsage(THREE.DynamicDrawUsage);
    glowMesh.instanceColor = attr;

    const g = new THREE.Group();
    g.name = "Receptors_Instanced";
    g.add(baseMesh, glowMesh);

    // Initial rest pose so nothing sits at the origin before the first frame.
    const dummy = new THREE.Object3D();
    const q = new THREE.Quaternion();
    const up = new THREE.Vector3(0, 1, 0);
    for (let i = 0; i < count; i++) {
      const rec = receptors.receptors[i];
      dummy.position.set(rec.p[0], rec.p[1], rec.p[2]);
      q.setFromUnitVectors(up, new THREE.Vector3(rec.n[0], rec.n[1], rec.n[2]).normalize());
      dummy.quaternion.copy(q);
      dummy.scale.setScalar(1);
      dummy.updateMatrix();
      baseMesh.setMatrixAt(i, dummy.matrix);
      glowMesh.setMatrixAt(i, dummy.matrix);
      glowMesh.setColorAt(i, new THREE.Color(0, 0, 0));
    }
    baseMesh.instanceMatrix.needsUpdate = true;
    glowMesh.instanceMatrix.needsUpdate = true;
    if (glowMesh.instanceColor) glowMesh.instanceColor.needsUpdate = true;
    return { group: g, base: baseMesh, glow: glowMesh, geometry, baseMaterial, glowMaterial };
  }, [count, receptors]);

  useEffect(() => {
    return () => {
      geometry.dispose();
      baseMaterial.dispose();
      glowMaterial.dispose();
      base.dispose();
      glow.dispose();
    };
  }, [base, baseMaterial, geometry, glow, glowMaterial]);

  const scratch = useMemo(() => {
    const dummy = new THREE.Object3D();
    const quats = receptors.receptors.map((rec) =>
      new THREE.Quaternion().setFromUnitVectors(
        new THREE.Vector3(0, 1, 0),
        new THREE.Vector3(rec.n[0], rec.n[1], rec.n[2]).normalize(),
      ),
    );
    const prox = receptors.receptors.map((rec) => {
      let best = Infinity;
      for (const s of dynamics.releaseSites) {
        const dx = rec.p[0] - s[0];
        const dy = rec.p[1] - s[1];
        const dz = rec.p[2] - s[2];
        const d = dx * dx + dy * dy + dz * dz;
        if (d < best) best = d;
      }
      return Math.exp(-best / (2 * 1.35 * 1.35));
    });
    const color = new THREE.Color();
    const cyan = new THREE.Color("#7fe7f2");
    return { dummy, quats, prox, color, cyan };
  }, [receptors, dynamics]);

  useFrame(() => {
    const s = useEndplate.getState();
    const phys = computePhysiology(s.t, s.stimulusHz, s.condition);
    const endplateScale = 1 - phys.contraction * 0.45;
    const pivot = dynamics.pivot;
    const { dummy, quats, prox, color, cyan } = scratch;
    const specs = receptors.receptors;
    baseMaterial.emissiveIntensity = 0.16 + 0.28 * phys.receptorActivation;

    for (let i = 0; i < count; i++) {
      const rec = specs[i];
      const visible = s.condition === "healthy" || rec.rand < 0.3;
      const scale = visible ? 1 : 0.0001;
      dummy.position.set(pivot[0] + (rec.p[0] - pivot[0]) * endplateScale, rec.p[1], rec.p[2]);
      dummy.quaternion.copy(quats[i]);
      dummy.scale.setScalar(scale);
      dummy.updateMatrix();
      base.setMatrixAt(i, dummy.matrix);

      const activation = visible
        ? Math.min(1.2, phys.receptorActivation * (0.25 + 0.75 * prox[i]) * (0.65 + 0.35 * rec.rand))
        : 0;
      dummy.scale.setScalar(scale * (1.04 + 0.24 * activation));
      dummy.updateMatrix();
      glow.setMatrixAt(i, dummy.matrix);
      color.copy(cyan).multiplyScalar(Math.min(1, activation * 1.25));
      glow.setColorAt(i, color);
    }
    base.instanceMatrix.needsUpdate = true;
    glow.instanceMatrix.needsUpdate = true;
    if (glow.instanceColor) glow.instanceColor.needsUpdate = true;
  });

  return <primitive object={group} />;
}
