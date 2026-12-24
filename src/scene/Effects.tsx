import { Bloom, DepthOfField, EffectComposer, SMAA, Vignette } from "@react-three/postprocessing";
import { isLowQuality } from "../quality";
import { useEndplate } from "../state/store";

const FOCUS: Record<string, number> = {
  overview: 17.0,
  axon: 7.8,
  bouton: 6.5,
  cleft: 6.2,
  sarcomere: 6.9,
  free: 14.0,
};

export function Effects() {
  const reducedMotion = useEndplate((s) => s.reducedMotion);
  const camera = useEndplate((s) => s.camera);
  const mobile = typeof window !== "undefined" && window.matchMedia("(max-width: 820px)").matches;

  // `?quality=low` (used by software-WebGL CI) skips the post-processing chain.
  if (isLowQuality()) return null;

  return (
    <EffectComposer multisampling={0} enableNormalPass={false}>
      <Bloom
        mipmapBlur
        luminanceThreshold={0.72}
        luminanceSmoothing={0.25}
        intensity={0.42}
        radius={0.7}
      />
      {!reducedMotion && !mobile ? (
        <DepthOfField worldFocusDistance={FOCUS[camera] ?? 15} worldFocusRange={7.5} bokehScale={2.0} />
      ) : null}
      <Vignette eskil={false} offset={0.16} darkness={0.72} />
      <SMAA />
    </EffectComposer>
  );
}
