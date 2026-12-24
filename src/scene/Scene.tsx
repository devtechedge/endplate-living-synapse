import { useEffect, useMemo, useRef } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import { useGLTF } from "@react-three/drei";
import * as THREE from "three";
import { GLB_URL } from "../data/static";
import type { StaticData } from "../data/types";
import { useEndplate } from "../state/store";
import { Atmosphere } from "./Atmosphere";
import { CameraRig } from "./CameraRig";
import { DynamicPhenomena } from "./DynamicPhenomena";
import { Effects } from "./Effects";
import { LabelProjector, type ActiveLabel } from "./LabelProjector";
import { Lighting } from "./Lighting";
import { createWebMaterials } from "./materials";
import { Receptors } from "./Receptors";

interface SceneProps {
  data: StaticData;
  labels: ActiveLabel[];
  onReady?: () => void;
}

function ReadySignal({ onReady }: { onReady?: () => void }) {
  const fired = useRef(false);
  const { gl } = useThree();
  useEffect(() => {
    // Make sure the WebGL context uses filmic tone mapping and sRGB output.
    gl.toneMapping = THREE.ACESFilmicToneMapping;
    gl.toneMappingExposure = 1.08;
    gl.outputColorSpace = THREE.SRGBColorSpace;
  }, [gl]);
  useFrame(() => {
    if (fired.current) return;
    fired.current = true;
    useEndplate.getState().setReady(true);
    onReady?.();
  });
  return null;
}

export function Scene({ data, labels, onReady }: SceneProps) {
  const gltf = useGLTF(GLB_URL);
  const materials = useMemo(() => createWebMaterials(), []);

  const sceneRoot = useMemo(() => {
    const root = gltf.scene.clone(true);
    root.traverse((obj) => {
      const mesh = obj as THREE.Mesh;
      if (!mesh.isMesh) return;
      const old = mesh.material as THREE.Material | THREE.Material[];
      const name = Array.isArray(old) ? old[0]?.name ?? "" : old?.name ?? "";
      const next = materials.byName[name] ?? materials.byName.__fallback;
      mesh.material = next;
      mesh.castShadow = false;
      mesh.receiveShadow = false;
      if (name === "MAT_Bouton_Shell") {
        mesh.renderOrder = 6;
        mesh.frustumCulled = false;
        mesh.visible = false;
      }
      if (name === "MAT_Granule") {
        mesh.renderOrder = 1;
      }
    });
    return root;
  }, [gltf.scene, materials]);

  useEffect(() => {
    return () => {
      Object.values(materials.byName).forEach((m) => m.dispose());
    };
  }, [materials]);

  return (
    <>
      <color attach="background" args={["#0d0607"]} />
      <Atmosphere />
      <Lighting />
      <primitive object={sceneRoot} />
      <Receptors receptors={data.receptors} dynamics={data.dynamics} />
      <DynamicPhenomena sceneRoot={sceneRoot} data={data} />
      <CameraRig cameras={data.cameras} />
      <LabelProjector items={labels} />
      <Effects />
      <ReadySignal onReady={onReady} />
    </>
  );
}
