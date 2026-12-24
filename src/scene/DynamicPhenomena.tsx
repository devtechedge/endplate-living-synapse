import { useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import type { StaticData, Vec3 } from "../data/types";
import { useEndplate } from "../state/store";
import { computePhysiology, smoothstep } from "../state/timeline";

interface DynamicsProps {
  sceneRoot: THREE.Object3D;
  data: StaticData;
}

function mulberry32(seed: number) {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function v3(a: Vec3): THREE.Vector3 {
  return new THREE.Vector3(a[0], a[1], a[2]);
}

function samplePath(path: Vec3[], u: number, out: THREE.Vector3): THREE.Vector3 {
  if (path.length === 0) return out.set(0, 0, 0);
  const clamped = Math.min(1, Math.max(0, u));
  const f = clamped * (path.length - 1);
  const i0 = Math.floor(f);
  const i1 = Math.min(path.length - 1, i0 + 1);
  const k = f - i0;
  const a = path[i0];
  const b = path[i1];
  return out.set(a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k);
}

const ACH_COUNT = 84;

export function DynamicPhenomena({ sceneRoot, data }: DynamicsProps) {
  const { dynamics, receptors } = data;

  const refs = useMemo(() => {
    const get = (name: string) => sceneRoot.getObjectByName(name) ?? null;
    const vesicles = dynamics.vesicles.map((v) => ({
      mesh: get(v.name) as THREE.Mesh | null,
      rest: v3(v.rest),
      dock: v3(v.dock),
      phase: v.phase,
    }));
    return {
      vesicles,
      shellMesh: get("Bouton_Shell") as THREE.Mesh | null,
      cutawayMesh: get("Bouton_Cutaway") as THREE.Mesh | null,
      endplateGroup: get("Endplate_Group"),
      zdiscGroup: get("ZDisc_Group"),
      muscleGroup: get("Muscle_Group"),
    };
  }, [sceneRoot, dynamics]);

  // Instanced acetylcholine particles
  const ach = useMemo(() => {
    const rnd = mulberry32(20261224);
    const sites = dynamics.releaseSites;
    const achE = dynamics.achE;
    const recs = receptors.receptors;
    const descriptors = Array.from({ length: ACH_COUNT }, (_, i) => {
      const site = sites[i % Math.max(1, sites.length)] ?? [0, 0, 0];
      // nearest receptors to this release site
      const ranked = recs
        .map((r, idx) => ({
          idx,
          d: (r.p[0] - site[0]) ** 2 + (r.p[1] - site[1]) ** 2 + (r.p[2] - site[2]) ** 2,
        }))
        .sort((a, b) => a.d - b.d)
        .slice(0, 14);
      const chosen = ranked[Math.floor(rnd() * ranked.length)]?.idx ?? 0;
      const rec = recs[chosen] ?? { p: site };
      const start = new THREE.Vector3(
        site[0] + (rnd() - 0.5) * 0.44,
        site[1] - 0.02 - rnd() * 0.08,
        site[2] + (rnd() - 0.5) * 0.34,
      );
      const target = new THREE.Vector3(
        rec.p[0] + (rnd() - 0.5) * 0.16,
        rec.p[1] + 0.10 + rnd() * 0.08,
        rec.p[2] + (rnd() - 0.5) * 0.16,
      );
      let nearestE = achE[0] ?? [target.x, target.y, target.z];
      let bestD = Infinity;
      for (const e of achE) {
        const d = (e[0] - target.x) ** 2 + (e[1] - target.y) ** 2 + (e[2] - target.z) ** 2;
        if (d < bestD) {
          bestD = d;
          nearestE = e;
        }
      }
      const clear = new THREE.Vector3(
        nearestE[0] + (rnd() - 0.5) * 0.3,
        nearestE[1] + 0.05,
        nearestE[2] + (rnd() - 0.5) * 0.3,
      );
      const arc = new THREE.Vector3((rnd() - 0.5) * 0.34, (rnd() - 0.5) * 0.12, (rnd() - 0.5) * 0.3);
      const arc2 = new THREE.Vector3((rnd() - 0.5) * 0.3, 0.05 + rnd() * 0.08, (rnd() - 0.5) * 0.3);
      return {
        start,
        target,
        clear,
        arc,
        arc2,
        delay: rnd() * 0.42,
        jitterPhase: rnd() * Math.PI * 2,
        size: 0.72 + rnd() * 0.5,
      };
    });

    const geometry = new THREE.SphereGeometry(0.038, 8, 6);
    const material = new THREE.MeshStandardMaterial({
      color: new THREE.Color("#ffa02a"),
      roughness: 0.22,
      metalness: 0,
      emissive: new THREE.Color("#ff8a14"),
      emissiveIntensity: 2.4,
    });
    const mesh = new THREE.InstancedMesh(geometry, material, ACH_COUNT);
    mesh.name = "ACh_Particles";
    mesh.frustumCulled = false;
    mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    const dummy = new THREE.Object3D();
    dummy.scale.setScalar(0.0001);
    dummy.updateMatrix();
    for (let i = 0; i < ACH_COUNT; i++) mesh.setMatrixAt(i, dummy.matrix);
    mesh.instanceMatrix.needsUpdate = true;
    return { mesh, geometry, material, descriptors, dummy };
  }, [dynamics, receptors]);

  const pulseAxonRef = useRef<THREE.Mesh>(null);
  const pulseTRef = useRef<THREE.Mesh>(null);
  const centralLightRef = useRef<THREE.PointLight>(null);
  const cleftLightRef = useRef<THREE.PointLight>(null);
  const pulseAxonLightRef = useRef<THREE.PointLight>(null);
  const pulseTLightRef = useRef<THREE.PointLight>(null);

  const state = useRef({
    cutOpacity: 1,
    shellOpacity: 0,
    tmp: new THREE.Vector3(),
    tmp2: new THREE.Vector3(),
    tmp3: new THREE.Vector3(),
  });

  useFrame((_, delta) => {
    const s = useEndplate.getState();
    const t = s.t;
    const frame = t * 24;
    const phys = computePhysiology(t, s.stimulusHz, s.condition);
    const endplateScale = 1 - phys.contraction * 0.45;
    const pivot = dynamics.pivot;
    const dt = Math.min(0.05, delta);

    // --- Hero vesicles: dock, prime, fuse, recycle ---
    for (let i = 0; i < refs.vesicles.length; i++) {
      const v = refs.vesicles[i];
      if (!v.mesh) continue;
      const off = v.phase;
      const rest = v.rest;
      const dock = v.dock;
      const bob = (amp: number) => {
        v.mesh!.position.set(
          rest.x + Math.sin(frame * 0.085 + i * 1.3) * amp,
          rest.y + Math.cos(frame * 0.07 + i * 0.9) * amp * 0.8,
          rest.z + Math.sin(frame * 0.075 + i * 2.1) * amp,
        );
        v.mesh!.scale.setScalar(1);
      };
      if (frame < 54 + off) {
        bob(0.022);
      } else if (frame < 92 + off) {
        const k = smoothstep(54 + off, 92 + off, frame);
        v.mesh.position.set(
          rest.x + (dock.x - rest.x) * k + Math.sin(k * Math.PI) * 0.05 * Math.sin(i * 1.7),
          rest.y + (dock.y - rest.y) * k + Math.sin(k * Math.PI) * 0.06,
          rest.z + (dock.z - rest.z) * k - Math.sin(k * Math.PI) * 0.08,
        );
        v.mesh.scale.setScalar(1 + 0.02 * Math.sin(k * Math.PI));
      } else if (frame < 100 + off) {
        v.mesh.position.copy(dock);
        v.mesh.position.y += Math.sin(frame * 0.3 + i) * 0.004;
        v.mesh.scale.setScalar(1);
      } else if (frame < 116 + off) {
        const k = smoothstep(100 + off, 116 + off, frame);
        v.mesh.position.set(dock.x, dock.y - 0.015 - 0.125 * k, dock.z + 0.02 * k);
        const scale = 1 - 0.78 * smoothstep(0, 0.62, k) - 0.22 * smoothstep(0.62, 1, k);
        v.mesh.scale.setScalar(Math.max(0.001, scale));
      } else if (frame < 160) {
        v.mesh.position.copy(rest);
        v.mesh.scale.setScalar(0.001);
      } else if (frame < 214) {
        const k = smoothstep(160, 214, frame);
        v.mesh.position.copy(rest);
        v.mesh.scale.setScalar(Math.max(0.001, 0.001 + 0.999 * k));
      } else {
        bob(0.022);
      }
    }

    // --- Acetylcholine particles ---
    const dummy = ach.dummy;
    for (let i = 0; i < ach.descriptors.length; i++) {
      const p = ach.descriptors[i];
      const release = 4.5 + p.delay;
      const arrive = 6.12 + p.delay * 0.7;
      const clearStart = 8.55 + p.delay * 0.35;
      const end = 10.2 + p.delay * 0.35;
      let visible = true;
      let scale = 1;
      if (t < release || t > end) {
        visible = false;
        scale = 0.0001;
        dummy.position.copy(p.start);
      } else if (t < arrive) {
        const k = smoothstep(release, arrive, t);
        const targetX = pivot[0] + (p.target.x - pivot[0]) * endplateScale;
        dummy.position.set(
          p.start.x + (targetX - p.start.x) * k + p.arc.x * Math.sin(k * Math.PI),
          p.start.y + (p.target.y - p.start.y) * k + p.arc.y * Math.sin(k * Math.PI),
          p.start.z + (p.target.z - p.start.z) * k + p.arc.z * Math.sin(k * Math.PI),
        );
        scale = smoothstep(0, 0.14, k) * (0.82 + 0.25 * Math.sin(k * Math.PI));
      } else if (t < clearStart) {
        const targetX = pivot[0] + (p.target.x - pivot[0]) * endplateScale;
        const wob = 0.03 * (t - arrive);
        dummy.position.set(
          targetX + Math.sin(t * 5.2 + p.jitterPhase) * wob,
          p.target.y + Math.sin(t * 4.1 + p.jitterPhase * 1.7) * wob * 0.6,
          p.target.z + Math.cos(t * 4.7 + p.jitterPhase) * wob,
        );
        scale = 1 - 0.22 * smoothstep(arrive, clearStart, t);
      } else {
        const k = smoothstep(clearStart, end, t);
        const fromX = pivot[0] + (p.target.x - pivot[0]) * endplateScale;
        const toX = pivot[0] + (p.clear.x - pivot[0]) * endplateScale;
        dummy.position.set(
          fromX + (toX - fromX) * k + p.arc2.x * Math.sin(k * Math.PI),
          p.target.y + (p.clear.y - p.target.y) * k + p.arc2.y * Math.sin(k * Math.PI),
          p.target.z + (p.clear.z - p.target.z) * k + p.arc2.z * Math.sin(k * Math.PI),
        );
        scale = 0.78 * (1 - k);
      }
      if (!visible) {
        dummy.scale.setScalar(0.0001);
      } else {
        dummy.scale.setScalar(Math.max(0.0001, scale * p.size));
      }
      dummy.updateMatrix();
      ach.mesh.setMatrixAt(i, dummy.matrix);
    }
    ach.mesh.instanceMatrix.needsUpdate = true;

    // --- Pulses along axon and T-tubule ---
    const st = state.current;
    const pulseAxon = pulseAxonRef.current;
    const axonU = (t - 1.0) / 1.0;
    const axonVisible = axonU >= 0 && axonU <= 1.02;
    if (pulseAxon) {
      pulseAxon.visible = axonVisible;
      if (axonVisible) {
        samplePath(dynamics.axonPath, axonU, st.tmp);
        pulseAxon.position.copy(st.tmp);
        const env = 0.55 + 0.65 * Math.sin(Math.PI * Math.min(1, axonU));
        pulseAxon.scale.setScalar(env);
      }
    }
    if (pulseAxonLightRef.current) {
      pulseAxonLightRef.current.intensity = axonVisible ? 20 * Math.sin(Math.PI * Math.min(1, axonU)) : 0;
      if (axonVisible) pulseAxonLightRef.current.position.copy(pulseAxon!.position);
    }

    const pulseT = pulseTRef.current;
    const tU = (t - 6.0) / 2.0;
    const tVisible = tU >= 0 && tU <= 1.02;
    if (pulseT) {
      pulseT.visible = tVisible;
      if (tVisible) {
        samplePath(dynamics.tPath, tU, st.tmp);
        pulseT.position.copy(st.tmp);
        const env = 0.5 + 0.55 * Math.sin(Math.PI * Math.min(1, tU));
        pulseT.scale.setScalar(env);
      }
    }
    if (pulseTLightRef.current) {
      pulseTLightRef.current.intensity = tVisible ? 15 * Math.sin(Math.PI * Math.min(1, tU)) : 0;
      if (tVisible) pulseTLightRef.current.position.copy(pulseT!.position);
    }

    // --- Dynamic practical lights ---
    if (centralLightRef.current) {
      centralLightRef.current.intensity = 5 + 11 * phys.calcium;
    }
    if (cleftLightRef.current) {
      cleftLightRef.current.intensity = 2 + 16 * phys.receptorActivation;
    }

    // --- Sarcomere / endplate contraction ---
    if (refs.endplateGroup) refs.endplateGroup.scale.x = 1 - phys.contraction * 0.45;
    if (refs.zdiscGroup) refs.zdiscGroup.scale.x = 1 - phys.contraction * 0.72;

    // --- Cutaway / intact membrane crossfade ---
    const targetCut = s.cutaway ? 1 : 0;
    const targetShell = s.cutaway ? 0 : 0.55;
    st.cutOpacity = THREE.MathUtils.damp(st.cutOpacity, targetCut, 9, dt);
    st.shellOpacity = THREE.MathUtils.damp(st.shellOpacity, targetShell, 9, dt);
    const cutMat = refs.cutawayMesh?.material as THREE.MeshPhysicalMaterial | undefined;
    const shellMat = refs.shellMesh?.material as THREE.MeshPhysicalMaterial | undefined;
    if (cutMat) cutMat.opacity = st.cutOpacity;
    if (shellMat) shellMat.opacity = st.shellOpacity;
    if (refs.cutawayMesh) refs.cutawayMesh.visible = st.cutOpacity > 0.02;
    if (refs.shellMesh) {
      refs.shellMesh.visible = st.shellOpacity > 0.02;
      refs.shellMesh.renderOrder = 6;
    }
  });

  return (
    <group>
      <primitive object={ach.mesh} />
      {/* Presynaptic action potential pulse */}
      <mesh ref={pulseAxonRef} visible={false} frustumCulled={false}>
        <sphereGeometry args={[0.22, 16, 12]} />
        <meshBasicMaterial color="#9ef4ff" transparent opacity={0.95} blending={THREE.AdditiveBlending} depthWrite={false} toneMapped={false} />
      </mesh>
      <pointLight ref={pulseAxonLightRef} color="#7fe7f2" intensity={0} distance={7} decay={2} />
      {/* T-tubule / SR calcium pulse */}
      <mesh ref={pulseTRef} visible={false} frustumCulled={false}>
        <sphereGeometry args={[0.19, 16, 12]} />
        <meshBasicMaterial color="#a8ffe9" transparent opacity={0.9} blending={THREE.AdditiveBlending} depthWrite={false} toneMapped={false} />
      </mesh>
      <pointLight ref={pulseTLightRef} color="#8fffe6" intensity={0} distance={6} decay={2} />
      {/* Warm practical inside the central bouton */}
      <pointLight ref={centralLightRef} position={[-0.1, 0.7, -0.05]} color="#ffb055" intensity={8} distance={4.5} decay={2} />
      {/* Cyan kicker in the cleft */}
      <pointLight ref={cleftLightRef} position={[0.85, -0.55, 0.85]} color="#7fe7f2" intensity={3} distance={4.5} decay={2} />
    </group>
  );
}
