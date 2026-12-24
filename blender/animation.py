"""Keyframed 12-second loop for the Blender film and Cycles stills."""
from __future__ import annotations

import math
import random
from typing import Sequence

import bpy
from mathutils import Vector

from cameras import look_at
from config import BOUTON_CENTRAL, FRAME_END, FRAME_START, MUSCLE_CENTER
from geometry import MeshBuilder, catmull_rom
from materials import hex_to_rgba


def _key_loc(obj, frame, loc):
    obj.location = Vector(loc)
    obj.keyframe_insert("location", frame=frame)


def _key_scale(obj, frame, scale):
    if isinstance(scale, (int, float)):
        scale = (scale, scale, scale)
    obj.scale = Vector(scale)
    obj.keyframe_insert("scale", frame=frame)


def _key_energy(light, frame, energy):
    light.data.energy = energy
    light.data.keyframe_insert("energy", frame=frame)


def _key_emission(mat, keys: Sequence[tuple[int, float]]):
    bsdf = next((n for n in mat.node_tree.nodes if n.type == "BSDF_PRINCIPLED"), None)
    if bsdf is None:
        return
    sock = bsdf.inputs.get("Emission Strength")
    if sock is None:
        return
    for frame, value in keys:
        sock.default_value = value
        sock.keyframe_insert("default_value", frame=frame)


def _setup_timeline(scene):
    scene.frame_start = FRAME_START
    scene.frame_end = FRAME_END
    scene.render.fps = 24
    scene.render.fps_base = 1.0


def animate_scene(scene, cams, lights, mats, vesicles, ach, central_info, muscle_data, axon_trunk, coll):
    _setup_timeline(scene)
    rng = random.Random(909)

    # --- Hero vesicles: dock, prime, fuse, recycle ---
    for i, name in enumerate(vesicles["hero_names"]):
        obj = bpy.data.objects[name]
        rest = Vector(vesicles["hero_rests"][i])
        dock = Vector(vesicles["hero_docks"][i])
        off = i * 0.9
        jitter1 = Vector((rng.uniform(-0.06, 0.06), rng.uniform(-0.04, 0.04), rng.uniform(-0.05, 0.05)))
        jitter2 = Vector((rng.uniform(-0.06, 0.06), rng.uniform(-0.04, 0.04), rng.uniform(-0.05, 0.05)))
        # rest pool
        _key_loc(obj, 0, rest); _key_scale(obj, 0, 1.0)
        _key_loc(obj, 26 + off, rest + jitter1); _key_scale(obj, 26 + off, 1.0)
        _key_loc(obj, 54 + off, rest + jitter2); _key_scale(obj, 54 + off, 1.0)
        # approach and dock
        mid = rest.lerp(dock, 0.55) + Vector((0.08 * math.sin(i), -0.10, 0.06))
        _key_loc(obj, 72 + off, mid); _key_scale(obj, 72 + off, 1.02)
        _key_loc(obj, 92 + off, dock); _key_scale(obj, 92 + off, 1.0)
        # fusion into the presynaptic membrane
        _key_loc(obj, 100 + off, dock + Vector((0, 0, -0.015))); _key_scale(obj, 100 + off, 1.0)
        _key_loc(obj, 106 + off, dock + Vector((0, 0, -0.075))); _key_scale(obj, 106 + off, 0.72)
        _key_loc(obj, 111 + off, dock + Vector((0, 0, -0.12))); _key_scale(obj, 111 + off, 0.22)
        _key_loc(obj, 116 + off, dock + Vector((0, 0, -0.14))); _key_scale(obj, 116 + off, 0.001)
        # recycled vesicle re-emerges in the reserve pool
        _key_loc(obj, 160, rest + Vector((0.04, 0.02, -0.03))); _key_scale(obj, 160, 0.001)
        _key_loc(obj, 214, rest); _key_scale(obj, 214, 1.0)
        _key_loc(obj, 288, rest); _key_scale(obj, 288, 1.0)

    # --- ACh molecules: release, diffusion, binding, clearance ---
    for i, name in enumerate(ach["names"]):
        obj = bpy.data.objects[name]
        start = Vector(ach["starts"][i])
        target = Vector(ach["targets"][i])
        arc = Vector((rng.uniform(-0.18, 0.18), rng.uniform(-0.22, 0.22), rng.uniform(-0.10, 0.05)))
        mid = start.lerp(target, 0.55) + arc
        clear = target + Vector((rng.uniform(-0.35, 0.35), rng.uniform(-0.35, 0.35), 0.14 + rng.uniform(-0.06, 0.08)))
        _key_loc(obj, 0, start); _key_scale(obj, 0, 0.001)
        _key_loc(obj, 103, start); _key_scale(obj, 103, 0.001)
        _key_loc(obj, 108, start + Vector((0, 0, -0.03))); _key_scale(obj, 108, 1.0)
        _key_loc(obj, 128, mid); _key_scale(obj, 128, 1.0)
        _key_loc(obj, 148, target + Vector((0, 0, 0.02))); _key_scale(obj, 148, 1.0)
        _key_loc(obj, 178, target + Vector((0.03 * math.sin(i), 0.03 * math.cos(i), 0.01))); _key_scale(obj, 178, 0.92)
        _key_loc(obj, 214, clear); _key_scale(obj, 214, 0.62)
        _key_loc(obj, 242, clear + Vector((0, 0, 0.04))); _key_scale(obj, 242, 0.001)
        _key_loc(obj, 288, start); _key_scale(obj, 288, 0.001)

    # --- Receptor activation glow ---
    _key_emission(mats["MAT_Receptor_Hot"], [(0, 0.25), (132, 0.25), (146, 1.0), (176, 1.5), (208, 1.25), (242, 0.45), (288, 0.25)])
    _key_emission(mats["MAT_Receptor"], [(0, 0.09), (132, 0.09), (150, 0.28), (205, 0.22), (250, 0.09), (288, 0.09)])

    # --- Sarcomere shortening: Z-discs compress ~10%, endplate ~6% ---
    zgroup = muscle_data["zgroup"]
    endgroup = bpy.data.objects["Endplate_Group"]
    for grp, amp in ((zgroup, 0.10), (endgroup, 0.06)):
        for frame, k in ((0, 1.0), (164, 1.0), (184, 1.0 - 0.35 * amp), (204, 1.0 - 0.85 * amp), (226, 1.0 - amp), (250, 1.0 - 0.72 * amp), (272, 1.0 - 0.18 * amp), (288, 1.0)):
            _key_scale(grp, frame, (k, 1.0, 1.0))

    # --- Axon action potential pulse ---
    mb = MeshBuilder()
    mb.add_ico((0, 0, 0), radius=0.22, subdiv=3)
    pulse_axon = mb.to_object("Pulse_Axon", mats["MAT_Pulse"], coll)
    _key_scale(pulse_axon, 0, 0.001); _key_loc(pulse_axon, 0, axon_trunk[0])
    _key_scale(pulse_axon, 22, 0.001)
    pts = axon_trunk
    # 24..48 frames: travel down the trunk
    nkeys = 13
    for k in range(nkeys):
        frame = 24 + round(24 * k / (nkeys - 1))
        idx = round((len(pts) - 1) * k / (nkeys - 1))
        _key_loc(pulse_axon, frame, pts[idx] + Vector((0, -0.24, 0.10)))
        env = 0.55 + 0.65 * math.sin(math.pi * k / (nkeys - 1))
        _key_scale(pulse_axon, frame, env)
    _key_scale(pulse_axon, 52, 0.001); _key_scale(pulse_axon, 288, 0.001)
    _key_loc(pulse_axon, 288, axon_trunk[0])

    # --- Calcium wave / practical light energy ---
    _key_energy(lights["practical_central"], 0, 12.0)
    _key_energy(lights["practical_central"], 44, 11.0)
    _key_energy(lights["practical_central"], 72, 36.0)
    _key_energy(lights["practical_central"], 96, 27.0)
    _key_energy(lights["practical_central"], 130, 15.0)
    _key_energy(lights["practical_central"], 180, 12.0)
    _key_energy(lights["practical_central"], 288, 12.0)
    _key_energy(lights["cleft"], 0, 8.0)
    _key_energy(lights["cleft"], 100, 10.0)
    _key_energy(lights["cleft"], 140, 28.0)
    _key_energy(lights["cleft"], 196, 20.0)
    _key_energy(lights["cleft"], 244, 10.0)
    _key_energy(lights["cleft"], 288, 8.0)
    _key_energy(lights["practical_left"], 0, 5.0); _key_energy(lights["practical_left"], 72, 15.0); _key_energy(lights["practical_left"], 150, 6.0); _key_energy(lights["practical_left"], 288, 5.0)
    _key_energy(lights["practical_right"], 0, 5.0); _key_energy(lights["practical_right"], 80, 14.0); _key_energy(lights["practical_right"], 160, 6.0); _key_energy(lights["practical_right"], 288, 5.0)

    # --- T-tubule / SR pulse ---
    mb2 = MeshBuilder()
    mb2.add_ico((0, 0, 0), radius=0.18, subdiv=3)
    pulse_t = mb2.to_object("Pulse_T", mats["MAT_PulseJade"], coll)
    group = muscle_data["group"]
    bpy.context.view_layer.update()
    local_path = catmull_rom([(-1.15, -0.35, 1.15), (-1.15, -0.35, 1.42), (-1.05, -0.9, 1.08), (-0.55, -1.20, 0.65), (0.0, -1.22, 0.42), (0.55, -1.20, 0.50), (1.05, -0.95, 0.86)], 8)
    world_path = [group.matrix_world @ p for p in local_path]
    _key_scale(pulse_t, 0, 0.001); _key_loc(pulse_t, 0, world_path[0])
    _key_scale(pulse_t, 140, 0.001)
    nkeys = 15
    for k in range(nkeys):
        frame = 144 + round(48 * k / (nkeys - 1))
        idx = round((len(world_path) - 1) * k / (nkeys - 1))
        _key_loc(pulse_t, frame, world_path[idx] + Vector((0, -0.05, 0.06)))
        _key_scale(pulse_t, frame, 0.45 + 0.55 * math.sin(math.pi * k / (nkeys - 1)))
    _key_scale(pulse_t, 196, 0.001); _key_scale(pulse_t, 288, 0.001)
    _key_loc(pulse_t, 288, world_path[0])

    # --- Subtle hero-camera drift (returns to start for seamless loop) ---
    cam = cams["overview"]
    base_loc = Vector(cam.location)
    base_rot = cam.rotation_euler.copy()
    target = Vector((0.15, 0.0, -0.35))
    for frame, dx, dz in ((0, 0.0, 0.0), (72, 0.14, 0.05), (144, 0.22, 0.08), (216, 0.10, 0.03), (288, 0.0, 0.0)):
        cam.location = base_loc + Vector((dx, 0.0, dz))
        look_at(cam, target)
        cam.keyframe_insert("location", frame=frame)
        cam.keyframe_insert("rotation_euler", frame=frame)
    cam.location = base_loc
    cam.rotation_euler = base_rot

    scene.frame_set(0)
    return {"pulse_axon": pulse_axon, "pulse_t": pulse_t}
