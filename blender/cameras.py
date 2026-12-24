"""Cameras, lighting and world setup for ENDPLATE."""
from __future__ import annotations

import math
import bpy
from mathutils import Vector

from config import CAMERAS, PALETTE
from materials import hex_to_rgba


def look_at(obj: bpy.types.Object, target):
    direction = Vector(target) - obj.location
    obj.rotation_euler = direction.to_track_quat("-Z", "Y").to_euler()


def create_cameras(coll):
    cams = {}
    for cid, spec in CAMERAS.items():
        cam_data = bpy.data.cameras.new(f"CAM_{cid}")
        cam_data.lens = spec["lens"]
        cam_data.sensor_width = 36.0
        cam_data.sensor_fit = "HORIZONTAL"
        cam_data.clip_start = 0.05
        cam_data.clip_end = 100.0
        cam_data.dof.use_dof = True
        cam_data.dof.focus_distance = (Vector(spec["focus"]) - Vector(spec["location"])).length
        cam_data.dof.aperture_fstop = spec["fstop"]
        cam_data.dof.aperture_blades = 7
        cam = bpy.data.objects.new(f"CAM_{cid}", cam_data)
        cam.location = Vector(spec["location"])
        look_at(cam, spec["target"])
        coll.objects.link(cam)
        cams[cid] = cam
    return cams


def create_world():
    world = bpy.data.worlds.new("World_ENDPLATE")
    bpy.context.scene.world = world
    world.use_nodes = True
    nodes = world.node_tree.nodes
    links = world.node_tree.links
    nodes.clear()
    out = nodes.new("ShaderNodeOutputWorld")
    bg = nodes.new("ShaderNodeBackground")
    bg.inputs["Color"].default_value = hex_to_rgba("#200E11")
    bg.inputs["Strength"].default_value = 0.72
    links.new(bg.outputs["Background"], out.inputs["Surface"])
    return world


def _area_light(name, loc, target, energy, color, size, coll, shape="DISK"):
    data = bpy.data.lights.new(name, "AREA")
    data.energy = energy
    data.color = color
    data.shape = shape
    data.size = size
    obj = bpy.data.objects.new(name, data)
    obj.location = Vector(loc)
    look_at(obj, target)
    coll.objects.link(obj)
    return obj


def _point_light(name, loc, energy, color, radius, coll):
    data = bpy.data.lights.new(name, "POINT")
    data.energy = energy
    data.color = color
    data.shadow_soft_size = radius
    obj = bpy.data.objects.new(name, data)
    obj.location = Vector(loc)
    coll.objects.link(obj)
    return obj


def create_lights(coll, central_center):
    lights = {}
    # Warm key from upper left, mimicking a surgical macroscope.
    lights["key"] = _area_light(
        "Light_Key", (-5.8, -5.8, 6.4), (-0.4, 0.0, 0.4), 600.0, (1.0, 0.70, 0.46), 3.8, coll
    )
    # Cool cyan rim from back right.
    lights["rim"] = _area_light(
        "Light_Rim", (5.5, 2.8, 4.0), (0.2, 0.0, 0.1), 640.0, (0.34, 0.80, 1.0), 2.8, coll
    )
    # Soft fill from the camera side.
    lights["fill"] = _area_light(
        "Light_Fill", (0.8, -9.5, 0.2), (0.0, 0.0, -0.2), 16.0, (0.95, 0.72, 0.62), 6.0, coll
    )
    # Muscle bounce / endplate kicker.
    lights["bounce"] = _area_light(
        "Light_Bounce", (1.0, -5.5, -3.3), (0.2, 0.0, -1.1), 100.0, (1.0, 0.38, 0.28), 3.5, coll
    )
    # Amber practicals inside boutons.
    cx, cy, cz = central_center
    lights["practical_central"] = _point_light(
        "Light_Bouton_Central", (cx + 0.15, cy - 0.22, cz + 0.05), 12.0, (1.0, 0.56, 0.20), 0.42, coll
    )
    lights["practical_left"] = _point_light(
        "Light_Bouton_B2", (-2.05, 0.28, 0.55), 5.0, (1.0, 0.55, 0.20), 0.35, coll
    )
    lights["practical_right"] = _point_light(
        "Light_Bouton_B3", (1.38, 0.0, 0.88), 5.0, (1.0, 0.55, 0.20), 0.35, coll
    )
    lights["practical_back"] = _point_light(
        "Light_Bouton_B4", (2.18, 0.9, 1.42), 3.0, (1.0, 0.55, 0.20), 0.3, coll
    )
    # Cool kicker deep in the cleft for wet highlights.
    lights["cleft"] = _point_light(
        "Light_Cleft", (0.9, -0.9, -0.55), 8.0, (0.45, 0.9, 1.0), 0.35, coll
    )
    return lights
