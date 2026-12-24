import * as THREE from "three";

/**
 * Web materials are keyed by the Blender material names exported in endplate.glb.
 * They use MeshPhysicalMaterial plus a small shader patch for procedural grain
 * and a Fresnel rim, so the live viewer keeps the wet, warm look of the renders
 * without loading image textures.
 */

const NOISE_GLSL = /* glsl */ `
float ep_hash31(vec3 p) {
  p = fract(p * 0.1031);
  p += dot(p, p.yzx + 33.33);
  return fract((p.x + p.y) * p.z);
}
float ep_vnoise(vec3 p) {
  vec3 i = floor(p);
  vec3 f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  float n000 = ep_hash31(i + vec3(0.0, 0.0, 0.0));
  float n100 = ep_hash31(i + vec3(1.0, 0.0, 0.0));
  float n010 = ep_hash31(i + vec3(0.0, 1.0, 0.0));
  float n110 = ep_hash31(i + vec3(1.0, 1.0, 0.0));
  float n001 = ep_hash31(i + vec3(0.0, 0.0, 1.0));
  float n101 = ep_hash31(i + vec3(1.0, 0.0, 1.0));
  float n011 = ep_hash31(i + vec3(0.0, 1.0, 1.0));
  float n111 = ep_hash31(i + vec3(1.0, 1.0, 1.0));
  float nx00 = mix(n000, n100, f.x);
  float nx10 = mix(n010, n110, f.x);
  float nx01 = mix(n001, n101, f.x);
  float nx11 = mix(n011, n111, f.x);
  return mix(mix(nx00, nx10, f.y), mix(nx01, nx11, f.y), f.z);
}
`;

function glslVec3(hex: string): string {
  const c = new THREE.Color(hex).convertSRGBToLinear();
  return `vec3(${c.r.toFixed(4)}, ${c.g.toFixed(4)}, ${c.b.toFixed(4)})`;
}

interface WetOptions {
  rimColor?: string;
  rimStrength?: number;
  noiseScale?: number;
  noiseStrength?: number;
  stripe?: boolean;
}

function applyWetShader(mat: THREE.MeshPhysicalMaterial, key: string, opts: WetOptions = {}) {
  const rimColor = glslVec3(opts.rimColor ?? "#ffb08a");
  const rimStrength = (opts.rimStrength ?? 0.3).toFixed(3);
  const noiseScale = (opts.noiseScale ?? 9).toFixed(2);
  const noiseStrength = (opts.noiseStrength ?? 0.08).toFixed(3);
  const stripe = Boolean(opts.stripe);

  mat.onBeforeCompile = (shader) => {
    shader.vertexShader = shader.vertexShader
      .replace(
        "#include <common>",
        /* glsl */ `#include <common>
varying vec3 vEpObjPos;
varying vec3 vEpWorldPos;
varying vec3 vEpWorldNormal;`,
      )
      .replace(
        "#include <begin_vertex>",
        /* glsl */ `#include <begin_vertex>
vEpObjPos = position;
vEpWorldPos = (modelMatrix * vec4(position, 1.0)).xyz;
vEpWorldNormal = normalize(mat3(modelMatrix) * normal);`,
      );

    const stripeCode = stripe
      ? /* glsl */ `
  float epWobble = 0.14 * (ep_vnoise(vEpObjPos * 2.6) - 0.5);
  float epWave = 0.5 + 0.5 * sin(vEpObjPos.x * 15.708 + epWobble);
  float epBand = smoothstep(0.24, 0.42, epWave) * (1.0 - smoothstep(0.58, 0.78, epWave));
  float epZ = 1.0 - smoothstep(0.0, 0.055, abs(epWave - 0.5));
  diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.24, 0.040, 0.060), epBand * 0.58);
  diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.66, 0.44, 0.39), epZ * 0.44);
`
      : "";

    shader.fragmentShader = shader.fragmentShader
      .replace(
        "#include <common>",
        /* glsl */ `#include <common>
varying vec3 vEpObjPos;
varying vec3 vEpWorldPos;
varying vec3 vEpWorldNormal;
${NOISE_GLSL}`,
      )
      .replace(
        "#include <color_fragment>",
        /* glsl */ `#include <color_fragment>
  float epN = ep_vnoise(vEpObjPos * ${noiseScale});
  diffuseColor.rgb *= (1.0 - ${noiseStrength} + ${noiseStrength} * 2.0 * epN);
${stripeCode}`,
      )
      .replace(
        "#include <emissivemap_fragment>",
        /* glsl */ `#include <emissivemap_fragment>
  vec3 epV = normalize(cameraPosition - vEpWorldPos);
  float epRim = pow(1.0 - clamp(abs(dot(normalize(vEpWorldNormal), epV)), 0.0, 1.0), 3.0);
  totalEmissiveRadiance += ${rimColor} * epRim * ${rimStrength};`,
      );
  };
  mat.customProgramCacheKey = () => `endplate-wet-${key}`;
}

function wet(
  color: string,
  params: THREE.MeshPhysicalMaterialParameters,
  wetOpts: WetOptions,
  key: string,
): THREE.MeshPhysicalMaterial {
  const mat = new THREE.MeshPhysicalMaterial({ color, ...params });
  applyWetShader(mat, key, wetOpts);
  return mat;
}

export interface WebMaterials {
  byName: Record<string, THREE.MeshPhysicalMaterial>;
  shell: THREE.MeshPhysicalMaterial;
  cutaway: THREE.MeshPhysicalMaterial;
}

export function createWebMaterials(): WebMaterials {
  const byName: Record<string, THREE.MeshPhysicalMaterial> = {};

  byName.MAT_Myelin = wet(
    "#efe4d0",
    { roughness: 0.42, clearcoat: 0.35, clearcoatRoughness: 0.16, sheen: 0.35, sheenColor: new THREE.Color("#ffe2bd") },
    { rimColor: "#ffe1bd", rimStrength: 0.28, noiseScale: 12, noiseStrength: 0.07 },
    "myelin",
  );

  byName.MAT_Axon = wet(
    "#8a4e44",
    { roughness: 0.4, clearcoat: 0.5, clearcoatRoughness: 0.18 },
    { rimColor: "#ffb498", rimStrength: 0.36, noiseScale: 11, noiseStrength: 0.08 },
    "axon",
  );

  byName.MAT_Bouton_Cutaway = wet(
    "#8c3b41",
    { roughness: 0.38, clearcoat: 0.5, clearcoatRoughness: 0.22 },
    { rimColor: "#ffc09a", rimStrength: 0.36, noiseScale: 8, noiseStrength: 0.12 },
    "cutaway",
  );

  byName.MAT_Bouton_Shell = wet(
    "#b45555",
    {
      roughness: 0.22,
      clearcoat: 1.0,
      clearcoatRoughness: 0.1,
      transparent: true,
      opacity: 0.0,
      depthWrite: false,
      side: THREE.DoubleSide,
    },
    { rimColor: "#ffc9a8", rimStrength: 0.7, noiseScale: 7, noiseStrength: 0.08 },
    "shell",
  );

  byName.MAT_Bouton_Side = wet(
    "#6e282c",
    { roughness: 0.38, clearcoat: 0.55, clearcoatRoughness: 0.2, sheen: 0.4, sheenColor: new THREE.Color("#ff8f7e") },
    { rimColor: "#ff9a86", rimStrength: 0.42, noiseScale: 8, noiseStrength: 0.12 },
    "bouton-side",
  );

  byName.MAT_Vesicle = wet(
    "#f3921c",
    {
      roughness: 0.08,
      clearcoat: 1.0,
      clearcoatRoughness: 0.06,
      emissive: new THREE.Color("#ff7a0c"),
      emissiveIntensity: 0.62,
      transparent: true,
      opacity: 0.97,
    },
    { rimColor: "#ffd68a", rimStrength: 0.5, noiseScale: 14, noiseStrength: 0.05 },
    "vesicle",
  );

  byName.MAT_Muscle = wet(
    "#42101a",
    { roughness: 0.42, clearcoat: 0.38, clearcoatRoughness: 0.22 },
    { rimColor: "#ff7a6a", rimStrength: 0.24, noiseScale: 7, noiseStrength: 0.1, stripe: true },
    "muscle",
  );

  byName.MAT_Endplate = wet(
    "#5b1820",
    { roughness: 0.4, clearcoat: 0.5, clearcoatRoughness: 0.2 },
    { rimColor: "#ff8f86", rimStrength: 0.48, noiseScale: 8, noiseStrength: 0.12 },
    "endplate",
  );

  byName.MAT_AChE = wet(
    "#3fae8c",
    {
      roughness: 0.28,
      clearcoat: 0.6,
      clearcoatRoughness: 0.15,
      emissive: new THREE.Color("#2f8f74"),
      emissiveIntensity: 0.35,
    },
    { rimColor: "#8fffe0", rimStrength: 0.38, noiseScale: 12, noiseStrength: 0.06 },
    "ache",
  );

  byName.MAT_Tubule = wet(
    "#8fa9b4",
    {
      roughness: 0.28,
      metalness: 0.25,
      clearcoat: 0.65,
      clearcoatRoughness: 0.12,
      emissive: new THREE.Color("#7fe7f2"),
      emissiveIntensity: 0.1,
    },
    { rimColor: "#bff6ff", rimStrength: 0.5, noiseScale: 12, noiseStrength: 0.05 },
    "tubule",
  );

  byName.MAT_SR = wet(
    "#3fa88f",
    {
      roughness: 0.34,
      clearcoat: 0.45,
      clearcoatRoughness: 0.18,
      emissive: new THREE.Color("#3fae8c"),
      emissiveIntensity: 0.22,
    },
    { rimColor: "#9affdd", rimStrength: 0.32, noiseScale: 12, noiseStrength: 0.06 },
    "sr",
  );

  byName.MAT_ZDisc = wet(
    "#e0b6a8",
    { roughness: 0.36, clearcoat: 0.4, clearcoatRoughness: 0.18 },
    { rimColor: "#ffd8c8", rimStrength: 0.25, noiseScale: 14, noiseStrength: 0.05 },
    "zdisc",
  );

  byName.MAT_Mito = wet(
    "#d9642e",
    {
      roughness: 0.32,
      clearcoat: 0.55,
      clearcoatRoughness: 0.16,
      emissive: new THREE.Color("#ff6a1a"),
      emissiveIntensity: 0.38,
    },
    { rimColor: "#ffb37a", rimStrength: 0.42, noiseScale: 11, noiseStrength: 0.08 },
    "mito",
  );

  byName.MAT_Ribbon = wet(
    "#e0a080",
    {
      roughness: 0.3,
      clearcoat: 0.5,
      clearcoatRoughness: 0.18,
      emissive: new THREE.Color("#e8a33a"),
      emissiveIntensity: 0.3,
    },
    { rimColor: "#ffe0b0", rimStrength: 0.4, noiseScale: 12, noiseStrength: 0.06 },
    "ribbon",
  );

  byName.MAT_Granule = wet(
    "#e8a33a",
    {
      roughness: 0.5,
      transparent: true,
      opacity: 0.55,
      depthWrite: false,
      emissive: new THREE.Color("#e8a33a"),
      emissiveIntensity: 0.18,
    },
    { rimColor: "#ffe0a0", rimStrength: 0.25, noiseScale: 10, noiseStrength: 0.05 },
    "granule",
  );

  // Fallback for anything unexpected in the GLB.
  byName.__fallback = wet(
    "#b4655a",
    { roughness: 0.4, clearcoat: 0.4 },
    { rimColor: "#ffb49a", rimStrength: 0.3 },
    "fallback",
  );

  return {
    byName,
    shell: byName.MAT_Bouton_Shell,
    cutaway: byName.MAT_Bouton_Cutaway,
  };
}

/** Small glowing materials used for ACh particles and receptor instances. */
export function createGlowMaterial(color: string, opacity = 1): THREE.MeshBasicMaterial {
  return new THREE.MeshBasicMaterial({
    color,
    transparent: opacity < 1,
    opacity,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    toneMapped: false,
  });
}
