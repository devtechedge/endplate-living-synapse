"""Export web-facing data (GLB, cameras, anchors, receptors, dynamics)."""
from __future__ import annotations

import json
import math
from pathlib import Path

import bpy
from mathutils import Vector

from config import CAMERAS, MUSCLE_CENTER
from geometry import catmull_rom


def three(p) -> list[float]:
    """Blender Z-up (x, y, z) -> glTF / Three.js Y-up (x, z, -y)."""
    if isinstance(p, Vector):
        return [round(float(p.x), 4), round(float(p.z), 4), round(float(-p.y), 4)]
    x, y, z = p
    return [round(float(x), 4), round(float(z), 4), round(float(-y), 4)]


def _write_json(path: Path, data):
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_text(json.dumps(data, ensure_ascii=False, indent=2), encoding="utf-8")


def export_cameras_json(out_dir: Path):
    cams = {}
    for cid, spec in CAMERAS.items():
        lens = spec["lens"]
        sensor = 36.0
        fov_x = math.degrees(2 * math.atan(sensor / (2 * lens)))
        cams[cid] = {
            "id": cid,
            "label": spec["label"],
            "position": three(spec["location"]),
            "target": three(spec["target"]),
            "fovX": round(fov_x, 3),
            "fstop": spec["fstop"],
        }
    _write_json(out_dir / "cameras.json", {"cameras": cams, "hero": "overview"})
    return cams


def export_anchors_json(out_dir: Path, muscle_data):
    group = muscle_data["group"]
    bpy.context.view_layer.update()
    mw = group.matrix_world.copy()

    def local(p):
        return mw @ Vector(p)

    anchors = [
        {"id": "axon", "label": "Myelinated axon", "position": three((-3.75, 0.18, 2.62)),
         "description": "A motor neuron's myelinated axon conducts the action potential toward the terminal arborisation."},
        {"id": "myelin", "label": "Myelin sheath", "position": three((-4.95, 0.28, 3.26)),
         "description": "Lipid-rich internodes insulate the axon and speed conduction between nodes of Ranvier."},
        {"id": "node", "label": "Node of Ranvier", "position": three((-3.04, 0.14, 2.08)),
         "description": "Unmyelinated gaps where voltage-gated sodium channels regenerate the action potential."},
        {"id": "bouton", "label": "Synaptic bouton", "position": three((-0.78, -0.58, 1.02)),
         "description": "The presynaptic terminal; the cutaway shows vesicles, mitochondria and active zones."},
        {"id": "vesicle", "label": "Synaptic vesicle", "position": three((0.08, -0.55, 0.48)),
         "description": "Amber vesicles store acetylcholine and fuse with the presynaptic membrane after Ca²⁺ enters."},
        {"id": "mito", "label": "Mitochondrion", "position": three((0.32, -0.42, 1.02)),
         "description": "Mitochondria supply the ATP that powers vesicle recycling and ion pumping."},
        {"id": "active_zone", "label": "Active zone", "position": three((-0.24, -0.56, -0.07)),
         "description": "Specialised release sites where docked vesicles fuse opposite the junctional folds."},
        {"id": "cleft", "label": "Synaptic cleft", "position": three((0.42, -0.56, -0.50)),
         "description": "The ~20 nm gap (widened here for legibility) across which acetylcholine diffuses."},
        {"id": "receptor", "label": "nACh receptor", "position": three(local((0.95, -0.62, 1.70))),
         "description": "Pentameric nicotinic receptors on fold crests open upon ACh binding, admitting Na⁺."},
        {"id": "ache", "label": "Acetylcholinesterase", "position": three(local((-0.55, -0.62, 1.58))),
         "description": "Jade AChE tethers in the basal lamina terminate the signal by hydrolysing acetylcholine."},
        {"id": "fold", "label": "Junctional fold", "position": three(local((-1.08, -0.58, 1.64))),
         "description": "Deep pleats of the muscle membrane increase the area available for ACh receptors."},
        {"id": "ttubule", "label": "T-tubule", "position": three(local((1.62, -1.18, 0.18))),
         "description": "Invaginations of the sarcolemma carry depolarisation into the fibre to trigger Ca²⁺ release."},
        {"id": "sr", "label": "Sarcoplasmic reticulum", "position": three(local((-1.36, -1.20, 0.36))),
         "description": "The SR stores Ca²⁺; RyR1 channels release it into the cytosol after T-tubule activation."},
        {"id": "sarcomere", "label": "Sarcomere · Z-disc", "position": three(local((0.52, -1.20, -0.02))),
         "description": "Repeating contractile units; Z-discs move inward as actin slides over myosin."},
        {"id": "muscle", "label": "Striated muscle fibre", "position": three(local((2.92, -1.10, -0.12))),
         "description": "The postsynaptic cell; its striated bands shorten when Ca²⁺ binds troponin C."},
    ]
    by_id = {a["id"]: a for a in anchors}

    labels_by_camera = {
        "overview": [
            {"id": "axon", "dx": -88, "dy": -34},
            {"id": "bouton", "dx": 70, "dy": -64},
            {"id": "cleft", "dx": 98, "dy": 30},
            {"id": "fold", "dx": -92, "dy": 36},
            {"id": "active_zone", "dx": -104, "dy": 24},
        ],
        "axon": [
            {"id": "myelin", "dx": -86, "dy": -52},
            {"id": "node", "dx": 82, "dy": -42},
            {"id": "axon", "dx": 92, "dy": 30},
            {"id": "bouton", "dx": 74, "dy": 48},
        ],
        "bouton": [
            {"id": "bouton", "dx": -96, "dy": -60},
            {"id": "vesicle", "dx": 86, "dy": -34},
            {"id": "mito", "dx": 94, "dy": 46},
            {"id": "active_zone", "dx": -98, "dy": 42},
            {"id": "cleft", "dx": 82, "dy": 62},
        ],
        "cleft": [
            {"id": "cleft", "dx": -102, "dy": -42},
            {"id": "active_zone", "dx": 86, "dy": -66},
            {"id": "receptor", "dx": -108, "dy": -22},
            {"id": "ache", "dx": -94, "dy": 38},
            {"id": "fold", "dx": -90, "dy": 72},
        ],
        "sarcomere": [
            {"id": "sarcomere", "dx": -96, "dy": -44},
            {"id": "ttubule", "dx": 86, "dy": -52},
            {"id": "sr", "dx": -90, "dy": 34},
            {"id": "muscle", "dx": 94, "dy": 34},
            {"id": "fold", "dx": 72, "dy": -84},
        ],
    }
    # sanity: every referenced id exists
    for cam, items in labels_by_camera.items():
        for item in items:
            assert item["id"] in by_id, f"Unknown anchor {item['id']}"
    _write_json(out_dir / "anchors.json", {"anchors": anchors, "labelsByCamera": labels_by_camera})


def export_receptors_json(out_dir: Path, muscle_data):
    group = muscle_data["group"]
    bpy.context.view_layer.update()
    mw = group.matrix_world.copy()
    # normal is local +Z transformed by rotation (no translation)
    rot = mw.to_3x3()
    out = []
    hot = 0
    for idx, r in enumerate(muscle_data["receptors"]):
        wp = mw @ r["local"]
        n = (rot @ Vector((0, 0, 1))).normalized()
        is_hot = (-0.72 < r["local"].x < 0.48 and -0.46 < r["local"].y < 0.46)
        if is_hot:
            hot += 1
        out.append({
            "p": three(wp),
            "n": three(n),
            "rand": round(r["rand"], 4),
            "crest": r["crest"],
            "row": r["row"],
            "hot": bool(is_hot),
        })
    _write_json(out_dir / "receptors.json", {"count": len(out), "receptors": out})
    return out


def export_dynamics_json(out_dir: Path, vesicles, ach, central_info, muscle_data, axon_trunk):
    group = muscle_data["group"]
    bpy.context.view_layer.update()
    mw = group.matrix_world.copy()
    # axon path with a small offset toward camera for the cyan pulse light
    axon_path = [three(Vector(p) + Vector((0, -0.28, 0.12))) for p in axon_trunk]
    local_t = catmull_rom([(-1.15, -0.35, 1.15), (-1.15, -0.35, 1.42), (-1.05, -0.9, 1.08), (-0.55, -1.20, 0.65), (0.0, -1.22, 0.42), (0.55, -1.20, 0.50), (1.05, -0.95, 0.86)], 6)
    t_path = [three(mw @ p) for p in local_t]
    release_sites = [three(p) for p in central_info["ribbons"]]
    ach_e = [three(mw @ p) for p in muscle_data["achE"]]
    ves = []
    for i, name in enumerate(vesicles["hero_names"]):
        ves.append({
            "name": name,
            "rest": three(vesicles["hero_rests"][i]),
            "dock": three(vesicles["hero_docks"][i]),
            "phase": round(i * 0.9, 2),
        })
    _write_json(out_dir / "dynamics.json", {
        "seed": 17,
        "fps": 24,
        "frames": 288,
        "duration": 12.0,
        "pivot": three(MUSCLE_CENTER),
        "vesicles": ves,
        "releaseSites": release_sites,
        "achE": ach_e,
        "axonPath": axon_path,
        "tPath": t_path,
        "heroACh": [{"start": three(s), "target": three(t)} for s, t in zip(ach["starts"], ach["targets"])],
    })


def export_glb(out_dir: Path, export_objects):
    """Export selected objects (plus parents) to a static GLB for the web viewer."""
    bpy.ops.object.select_all(action="DESELECT")
    selected = []
    for obj in export_objects:
        if obj is None:
            continue
        obj.hide_viewport = False
        obj.hide_render = False
        obj.hide_set(False)
        obj.select_set(True)
        selected.append(obj)
    # Also select parent empties so transforms are preserved in the GLB.
    for obj in list(selected):
        p = obj.parent
        while p is not None:
            p.hide_viewport = False
            p.hide_render = False
            p.select_set(True)
            p = p.parent
    bpy.context.view_layer.objects.active = selected[0]
    out = out_dir / "endplate.glb"
    out.parent.mkdir(parents=True, exist_ok=True)
    kwargs = dict(
        filepath=str(out),
        export_format="GLB",
        use_selection=True,
        export_apply=True,
        export_yup=True,
        export_animations=False,
        export_cameras=False,
        export_lights=False,
        export_extras=True,
        export_materials="EXPORT",
        export_normals=True,
        export_texcoords=False,
        export_colors=False,
    )
    try:
        bpy.ops.export_scene.gltf(**kwargs)
    except TypeError:
        # Older/newer builds may not accept every keyword.
        for key in ("export_colors", "export_texcoords", "export_extras"):
            kwargs.pop(key, None)
        bpy.ops.export_scene.gltf(**kwargs)
    return out


def glb_stats(path: Path):
    """Read the GLB JSON chunk to report mesh/triangle counts without external libs."""
    import struct
    data = path.read_bytes()
    magic, version, length = struct.unpack_from("<4sII", data, 0)
    if magic != b"glTF":
        return {"error": "not a GLB"}
    chunk_len, chunk_type = struct.unpack_from("<II", data, 12)
    js = json.loads(data[20 : 20 + chunk_len].decode("utf-8"))
    meshes = js.get("meshes", [])
    accessors = js.get("accessors", [])
    tris = 0
    for m in meshes:
        for prim in m.get("primitives", []):
            if "indices" in prim:
                tris += accessors[prim["indices"]]["count"] // 3
            else:
                pos = prim.get("attributes", {}).get("POSITION")
                if pos is not None:
                    tris += accessors[pos]["count"] // 3
    return {
        "bytes": len(data),
        "mb": round(len(data) / (1024 * 1024), 2),
        "meshes": len(meshes),
        "nodes": len(js.get("nodes", [])),
        "materials": len(js.get("materials", [])),
        "triangles": tris,
    }
