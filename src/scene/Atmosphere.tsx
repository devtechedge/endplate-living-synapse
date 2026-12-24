import { useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";

function makeBokehTexture(): THREE.CanvasTexture | null {
  if (typeof document === "undefined") return null;
  const canvas = document.createElement("canvas");
  canvas.width = 64;
  canvas.height = 64;
  const ctx = canvas.getContext("2d");
  if (!ctx) return null;
  const g = ctx.createRadialGradient(32, 32, 0, 32, 32, 32);
  g.addColorStop(0, "rgba(255,255,255,0.95)");
  g.addColorStop(0.35, "rgba(255,255,255,0.55)");
  g.addColorStop(0.72, "rgba(255,255,255,0.14)");
  g.addColorStop(1, "rgba(255,255,255,0)");
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 64, 64);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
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

const BOKEH = (() => {
  const rnd = mulberry32(4242);
  return Array.from({ length: 16 }, (_, i) => ({
    id: i,
    position: [rnd() * 15 - 7.5, rnd() * 8 - 3.5, -5.5 - rnd() * 7] as [number, number, number],
    scale: 0.6 + rnd() * 1.4,
    color: i % 4 === 0 ? "#7fe7f2" : i % 3 === 0 ? "#ffbe78" : "#e8a33a",
    opacity: 0.06 + rnd() * 0.12,
  }));
})();

const PARTICLES = (() => {
  const rnd = mulberry32(1701);
  const count = 240;
  const positions = new Float32Array(count * 3);
  const colors = new Float32Array(count * 3);
  const warm = new THREE.Color("#ffb45a");
  const cool = new THREE.Color("#7fe7f2");
  for (let i = 0; i < count; i++) {
    positions[i * 3] = rnd() * 18 - 9;
    positions[i * 3 + 1] = rnd() * 10 - 4.5;
    positions[i * 3 + 2] = rnd() * 12 - 9;
    const c = i % 8 === 0 ? cool : warm;
    const dim = 0.45 + rnd() * 0.55;
    colors[i * 3] = c.r * dim;
    colors[i * 3 + 1] = c.g * dim;
    colors[i * 3 + 2] = c.b * dim;
  }
  return { count, positions, colors };
})();

export function Atmosphere() {
  const pointsRef = useRef<THREE.Points>(null);
  const bokehTexture = useMemo(() => makeBokehTexture(), []);
  const pointsGeometry = useMemo(() => {
    const geo = new THREE.BufferGeometry();
    geo.setAttribute("position", new THREE.BufferAttribute(PARTICLES.positions, 3));
    geo.setAttribute("color", new THREE.BufferAttribute(PARTICLES.colors, 3));
    return geo;
  }, []);

  useFrame((state) => {
    const pts = pointsRef.current;
    if (!pts) return;
    const t = state.clock.elapsedTime;
    pts.rotation.z = Math.sin(t * 0.04) * 0.035;
    pts.position.y = Math.sin(t * 0.11) * 0.08;
  });

  return (
    <group>
      {/* Warm radial backdrop far behind the synapse */}
      <mesh position={[0, 0, -17]} renderOrder={-10} frustumCulled={false}>
        <planeGeometry args={[52, 32]} />
        <shaderMaterial
          depthWrite={false}
          depthTest={false}
          toneMapped={false}
          vertexShader={/* glsl */ `
            varying vec2 vUv;
            void main() {
              vUv = uv;
              gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
            }
          `}
          fragmentShader={/* glsl */ `
            varying vec2 vUv;
            void main() {
              vec2 p = (vUv - 0.5) * vec2(1.55, 1.0);
              float d = length(p);
              vec3 core = vec3(0.115, 0.034, 0.042);
              vec3 mid = vec3(0.052, 0.017, 0.022);
              vec3 edge = vec3(0.012, 0.006, 0.008);
              vec3 col = mix(core, mid, smoothstep(0.0, 0.42, d));
              col = mix(col, edge, smoothstep(0.36, 0.78, d));
              gl_FragColor = vec4(col, 1.0);
            }
          `}
        />
      </mesh>

      {/* Floating extracellular specks */}
      <points ref={pointsRef} geometry={pointsGeometry} frustumCulled={false}>
        <pointsMaterial
          size={0.042}
          sizeAttenuation
          vertexColors
          transparent
          opacity={0.56}
          depthWrite={false}
          blending={THREE.AdditiveBlending}
          toneMapped={false}
        />
      </points>

      {/* Soft bokeh sprites in the depth of the tissue */}
      {bokehTexture
        ? BOKEH.map((b) => (
            <sprite key={b.id} position={b.position} scale={[b.scale, b.scale, 1]}>
              <spriteMaterial
                map={bokehTexture}
                color={b.color}
                transparent
                opacity={b.opacity}
                depthWrite={false}
                blending={THREE.AdditiveBlending}
                toneMapped={false}
              />
            </sprite>
          ))
        : null}
    </group>
  );
}
