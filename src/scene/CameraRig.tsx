import { useEffect, useMemo, useRef } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import { OrbitControls } from "@react-three/drei";
import * as THREE from "three";
import type { OrbitControls as OrbitControlsImpl } from "three-stdlib";
import type { CameraSpec } from "../data/types";
import { useEndplate } from "../state/store";

interface CameraRigProps {
  cameras: Record<string, CameraSpec>;
}

const FRAMING: Record<string, { scale: number; targetY: number }> = {
  overview: { scale: 1.28, targetY: 0.12 },
  axon: { scale: 1.06, targetY: 0.02 },
  bouton: { scale: 1.08, targetY: 0.02 },
  cleft: { scale: 1.1, targetY: 0.04 },
  sarcomere: { scale: 1.12, targetY: 0.06 },
  free: { scale: 1, targetY: 0 },
};

function presetCamera(spec: CameraSpec, aspect: number, id: string) {
  const portrait = aspect < 0.8;
  // On portrait screens, cap the vertical FOV so the synapse fills the screen
  // instead of shrinking into a wide horizontal letterbox.
  const effAspect = Math.max(aspect, 0.95);
  const fovY = THREE.MathUtils.radToDeg(
    2 * Math.atan(Math.tan(THREE.MathUtils.degToRad(spec.fovX * 0.5)) / effAspect),
  );
  const framing = FRAMING[id] ?? FRAMING.overview;
  const scale = portrait ? (id === "overview" ? 1.12 : 1.0) : framing.scale;
  const targetYOffset = portrait && id === "overview" ? -0.04 : framing.targetY;
  const target = new THREE.Vector3(spec.target[0], spec.target[1] + targetYOffset, spec.target[2]);
  const pos = new THREE.Vector3(...spec.position)
    .sub(new THREE.Vector3(...spec.target))
    .multiplyScalar(scale)
    .add(new THREE.Vector3(...spec.target));
  pos.y += targetYOffset;
  return { fovY, pos, target };
}

export function CameraRig({ cameras }: CameraRigProps) {
  const cameraMode = useEndplate((s) => s.camera);
  const cameraNonce = useEndplate((s) => s.cameraNonce);
  const reducedMotion = useEndplate((s) => s.reducedMotion);
  const setCamera = useEndplate((s) => s.setCamera);
  const controlsRef = useRef<OrbitControlsImpl>(null);
  const { camera, size } = useThree();

  const desiredPos = useRef(new THREE.Vector3(0.3, 1.36, 12.9));
  const desiredTarget = useRef(new THREE.Vector3(0.05, -0.24, 0));
  const transitioning = useRef(false);
  const firstRun = useRef(true);

  const aspect = size.width / Math.max(1, size.height);

  useEffect(() => {
    if (cameraMode === "free") return;
    const spec = cameras[cameraMode] ?? cameras.overview;
    if (!spec) return;
    const { fovY, pos, target } = presetCamera(spec, aspect, cameraMode);
    const persp = camera as THREE.PerspectiveCamera;
    persp.fov = fovY;
    persp.updateProjectionMatrix();
    desiredPos.current.copy(pos);
    desiredTarget.current.copy(target);

    const controls = controlsRef.current;
    const snap = firstRun.current || reducedMotion;
    if (snap || !controls) {
      persp.position.copy(pos);
      if (controls) {
        controls.target.copy(target);
        controls.update();
      } else {
        persp.lookAt(target);
      }
      transitioning.current = false;
    } else {
      transitioning.current = true;
    }
    firstRun.current = false;
  }, [cameraMode, cameraNonce, aspect, camera, cameras, reducedMotion]);

  // On the very first frame, snap even if the controls ref was not ready in the effect.
  useEffect(() => {
    const controls = controlsRef.current;
    if (!controls || cameraMode === "free") return;
    if (firstRun.current) {
      const spec = cameras[cameraMode] ?? cameras.overview;
      if (!spec) return;
      const { fovY, pos, target } = presetCamera(spec, aspect, cameraMode);
      const persp = camera as THREE.PerspectiveCamera;
      persp.fov = fovY;
      persp.updateProjectionMatrix();
      persp.position.copy(pos);
      controls.target.copy(target);
      controls.update();
      desiredPos.current.copy(pos);
      desiredTarget.current.copy(target);
      firstRun.current = false;
    }
  }, [camera, cameraMode, cameras, aspect]);

  useFrame((_, delta) => {
    const controls = controlsRef.current;
    if (!controls) return;
    if (transitioning.current && cameraMode !== "free") {
      const k = 1 - Math.exp(-Math.min(delta, 0.05) * 3.4);
      camera.position.lerp(desiredPos.current, k);
      controls.target.lerp(desiredTarget.current, k);
      if (
        camera.position.distanceTo(desiredPos.current) < 0.02 &&
        controls.target.distanceTo(desiredTarget.current) < 0.02
      ) {
        camera.position.copy(desiredPos.current);
        controls.target.copy(desiredTarget.current);
        transitioning.current = false;
      }
    }
    controls.update();
  });

  const maxDistance = useMemo(() => (aspect < 0.8 ? 34 : 28), [aspect]);

  return (
    <OrbitControls
      ref={controlsRef}
      makeDefault
      enableDamping
      dampingFactor={0.08}
      enablePan
      panSpeed={0.65}
      rotateSpeed={0.55}
      zoomSpeed={0.8}
      minDistance={3.2}
      maxDistance={maxDistance}
      minPolarAngle={Math.PI * 0.12}
      maxPolarAngle={Math.PI * 0.86}
      onStart={() => {
        if (useEndplate.getState().camera !== "free") {
          setCamera("free");
        }
      }}
    />
  );
}
