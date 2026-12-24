export type Vec3 = [number, number, number];

export interface CameraSpec {
  id: string;
  label: string;
  position: Vec3;
  target: Vec3;
  fovX: number;
  fstop: number;
}

export interface AnchorSpec {
  id: string;
  label: string;
  position: Vec3;
  description: string;
}

export interface LabelPlacement {
  id: string;
  dx: number;
  dy: number;
}

export interface AnchorsData {
  anchors: AnchorSpec[];
  labelsByCamera: Record<string, LabelPlacement[]>;
}

export interface ReceptorSpec {
  p: Vec3;
  n: Vec3;
  rand: number;
  crest: number;
  row: number;
  hot: boolean;
}

export interface ReceptorData {
  count: number;
  receptors: ReceptorSpec[];
}

export interface VesicleDynamic {
  name: string;
  rest: Vec3;
  dock: Vec3;
  phase: number;
}

export interface DynamicsData {
  seed: number;
  fps: number;
  frames: number;
  duration: number;
  pivot: Vec3;
  vesicles: VesicleDynamic[];
  releaseSites: Vec3[];
  achE: Vec3[];
  axonPath: Vec3[];
  tPath: Vec3[];
  heroACh: { start: Vec3; target: Vec3 }[];
}

export interface Manifest {
  glb: {
    bytes: number;
    mb: number;
    meshes: number;
    nodes: number;
    materials: number;
    triangles: number;
  };
  cameras: string[];
  receptors: number;
  vesicles: { hero: number; static: number };
  hot_receptors: number;
  blend_path: string;
}

export interface StaticData {
  cameras: Record<string, CameraSpec>;
  anchors: AnchorsData;
  receptors: ReceptorData;
  dynamics: DynamicsData;
  manifest: Manifest | null;
}
