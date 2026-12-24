"""Procedural geometry helpers and scene construction for ENDPLATE."""
from __future__ import annotations

import math
import random
from typing import Iterable, Sequence

import bmesh
import bpy
from mathutils import Matrix, Vector

from config import (
    AXON_BRANCHES,
    AXON_HUB,
    AXON_TRUNK,
    BOUTON_CENTRAL,
    BOUTONS_SIDE,
    FOLD_BASE_Z,
    FOLD_HEIGHT,
    FOLD_PERIOD,
    FOLD_WOBBLE,
    FOLD_X0,
    FOLD_X1,
    FOLD_Y_HALF,
    MUSCLE_CENTER,
    MUSCLE_RADIUS,
    MUSCLE_TILT_DEG,
)


# ---------------------------------------------------------------------------
# Scene / collection helpers
# ---------------------------------------------------------------------------

def clear_scene():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    for coll in list(bpy.data.collections):
        bpy.data.collections.remove(coll)
    for mat in list(bpy.data.materials):
        bpy.data.materials.remove(mat)


def ensure_collection(name: str, parent: bpy.types.Collection | None = None) -> bpy.types.Collection:
    coll = bpy.data.collections.get(name)
    if coll is None:
        coll = bpy.data.collections.new(name)
        (parent or bpy.context.scene.collection).children.link(coll)
    return coll


def link_obj(obj: bpy.types.Object, coll: bpy.types.Collection) -> bpy.types.Object:
    for c in list(obj.users_collection):
        c.objects.unlink(obj)
    coll.objects.link(obj)
    return obj


def mesh_object(name: str, verts, faces, mat, coll, smooth=True, recalc=True) -> bpy.types.Object:
    mesh = bpy.data.meshes.new(name + "_mesh")
    mesh.from_pydata([tuple(v) for v in verts], [], [tuple(f) for f in faces])
    mesh.update()
    if recalc and len(faces) > 0:
        bm = bmesh.new()
        bm.from_mesh(mesh)
        bmesh.ops.recalc_face_normals(bm, faces=list(bm.faces))
        bm.to_mesh(mesh)
        bm.free()
    if smooth:
        mesh.polygons.foreach_set("use_smooth", [True] * len(mesh.polygons))
    mesh.update()
    obj = bpy.data.objects.new(name, mesh)
    if mat is not None:
        mesh.materials.append(mat)
    coll.objects.link(obj)
    return obj


def apply_solidify(obj: bpy.types.Object, thickness: float, offset: float = -1.0):
    mod = obj.modifiers.new("Solidify", "SOLIDIFY")
    mod.thickness = thickness
    mod.offset = offset
    mod.use_rim = True
    mod.use_even_offset = True
    bpy.context.view_layer.objects.active = obj
    obj.select_set(True)
    try:
        bpy.ops.object.modifier_apply(modifier=mod.name)
    finally:
        obj.select_set(False)


def parent_keep(obj: bpy.types.Object, parent: bpy.types.Object):
    """Parent while preserving world transform (children are built in world/local already)."""
    obj.parent = parent
    obj.matrix_parent_inverse = parent.matrix_world.inverted()


def parent_local(obj: bpy.types.Object, parent: bpy.types.Object):
    """Parent assuming obj coordinates are already in parent's local space."""
    obj.parent = parent
    obj.matrix_parent_inverse = Matrix.Identity(4)


# ---------------------------------------------------------------------------
# Curves & tubes
# ---------------------------------------------------------------------------

def catmull_rom(points: Sequence[Sequence[float]], samples_per_seg: int = 12) -> list[Vector]:
    pts = [Vector(p) for p in points]
    if len(pts) < 2:
        return pts
    out: list[Vector] = []
    ext = [pts[0] + (pts[0] - pts[1])] + pts + [pts[-1] + (pts[-1] - pts[-2])]
    for i in range(1, len(ext) - 2):
        p0, p1, p2, p3 = ext[i - 1], ext[i], ext[i + 1], ext[i + 2]
        n = samples_per_seg
        for k in range(n):
            t = k / n
            t2, t3 = t * t, t * t * t
            p = 0.5 * (
                (2 * p1)
                + (-p0 + p2) * t
                + (2 * p0 - 5 * p1 + 4 * p2 - p3) * t2
                + (-p0 + 3 * p1 - 3 * p2 + p3) * t3
            )
            out.append(p)
    out.append(pts[-1].copy())
    return out


def _frames(points: Sequence[Vector]):
    n = len(points)
    tangents = []
    for i in range(n):
        if i == 0:
            t = points[1] - points[0]
        elif i == n - 1:
            t = points[-1] - points[-2]
        else:
            t = points[i + 1] - points[i - 1]
        if t.length < 1e-8:
            t = Vector((1, 0, 0))
        tangents.append(t.normalized())
    t0 = tangents[0]
    ref = Vector((0, 0, 1)) if abs(t0.z) < 0.9 else Vector((1, 0, 0))
    normal = (ref - t0 * ref.dot(t0)).normalized()
    frames = []
    for i in range(n):
        t = tangents[i]
        normal = normal - t * normal.dot(t)
        if normal.length < 1e-6:
            ref = Vector((1, 0, 0)) if abs(t.x) < 0.9 else Vector((0, 1, 0))
            normal = ref - t * ref.dot(t)
        normal.normalize()
        binormal = t.cross(normal).normalized()
        frames.append((t, normal, binormal))
    return frames


def tube_data(
    points: Sequence[Sequence[float]],
    radii: Sequence[float] | float,
    sides: int = 12,
    wobble: float = 0.0,
    phase: float = 0.0,
    caps: bool = True,
    flatten: float = 1.0,
):
    pts = [Vector(p) for p in points]
    n = len(pts)
    if isinstance(radii, (int, float)):
        radii = [float(radii)] * n
    if len(radii) != n:
        radii = list(radii)
    frames = _frames(pts)
    verts: list[Vector] = []
    faces: list[tuple[int, ...]] = []
    for i, (p, (t, nrm, b)) in enumerate(zip(pts, frames)):
        r = radii[i]
        for j in range(sides):
            a = 2 * math.pi * j / sides
            wob = 1.0 + wobble * (
                0.55 * math.sin(3 * a + i * 0.61 + phase)
                + 0.3 * math.sin(5 * a - i * 0.37 + phase * 1.7)
            )
            off = (math.cos(a) * nrm + math.sin(a) * b * flatten) * (r * wob)
            verts.append(p + off)
    for i in range(n - 1):
        for j in range(sides):
            a = i * sides + j
            b = i * sides + (j + 1) % sides
            c = (i + 1) * sides + (j + 1) % sides
            d = (i + 1) * sides + j
            faces.append((a, b, c, d))
    if caps:
        # start cap
        c0 = len(verts)
        verts.append(pts[0] - frames[0][0] * (radii[0] * 0.55))
        for j in range(sides):
            faces.append((c0, (j + 1) % sides, j))
        c1 = len(verts)
        verts.append(pts[-1] + frames[-1][0] * (radii[-1] * 0.55))
        base = (n - 1) * sides
        for j in range(sides):
            faces.append((c1, base + j, base + (j + 1) % sides))
    return verts, faces


def tube_object(name, points, radii, mat, coll, sides=12, wobble=0.0, phase=0.0, caps=True, flatten=1.0):
    verts, faces = tube_data(points, radii, sides, wobble, phase, caps, flatten)
    return mesh_object(name, verts, faces, mat, coll)


def lerp_radii(n: int, r_start: float, r_mid: float, r_end: float, bulge_power: float = 1.0):
    out = []
    for i in range(n):
        t = i / max(1, n - 1)
        if t < 0.5:
            k = (t / 0.5) ** bulge_power
            r = r_start + (r_mid - r_start) * math.sin(k * math.pi / 2)
        else:
            k = ((t - 0.5) / 0.5) ** bulge_power
            r = r_mid + (r_end - r_mid) * (1 - math.cos(k * math.pi / 2))
        out.append(r)
    return out


# ---------------------------------------------------------------------------
# Mesh builder for merged instanced primitives
# ---------------------------------------------------------------------------

_ICO_CACHE: dict[int, tuple[list[Vector], list[tuple[int, ...]]]] = {}


def ico_template(subdiv: int):
    if subdiv in _ICO_CACHE:
        return _ICO_CACHE[subdiv]
    bm = bmesh.new()
    try:
        bmesh.ops.create_icosphere(bm, subdivisions=subdiv, radius=1.0)
    except TypeError:
        bmesh.ops.create_icosphere(bm, subdivisions=subdiv, diameter=2.0)
    bm.verts.ensure_lookup_table()
    verts = [v.co.copy() for v in bm.verts]
    faces = [tuple(v.index for v in f.verts) for f in bm.faces]
    bm.free()
    _ICO_CACHE[subdiv] = (verts, faces)
    return verts, faces


class MeshBuilder:
    def __init__(self):
        self.verts: list[Vector] = []
        self.faces: list[tuple[int, ...]] = []

    def add(self, verts: Iterable[Vector], faces: Iterable[Sequence[int]]):
        off = len(self.verts)
        self.verts.extend(Vector(v) for v in verts)
        self.faces.extend(tuple(i + off for i in f) for f in faces)

    def add_ico(self, center, radius=1.0, subdiv=1, scale=(1, 1, 1), rot: Matrix | None = None):
        tv, tf = ico_template(subdiv)
        c = Vector(center)
        sx, sy, sz = scale
        out = []
        for v in tv:
            p = Vector((v.x * sx * radius, v.y * sy * radius, v.z * sz * radius))
            if rot is not None:
                p = rot @ p
            out.append(c + p)
        self.add(out, tf)

    def add_torus(self, center, axis, major_r, minor_r, major_seg=36, minor_seg=6, arc=2 * math.pi):
        c = Vector(center)
        a = Vector(axis).normalized()
        ref = Vector((0, 0, 1)) if abs(a.z) < 0.9 else Vector((1, 0, 0))
        e1 = (ref - a * ref.dot(a)).normalized()
        e2 = a.cross(e1).normalized()
        verts = []
        closed = abs(arc - 2 * math.pi) < 1e-5
        u_count = major_seg if closed else major_seg + 1
        for i in range(u_count):
            u = arc * i / major_seg
            ring_c = c + (math.cos(u) * e1 + math.sin(u) * e2) * major_r
            radial = math.cos(u) * e1 + math.sin(u) * e2
            for j in range(minor_seg):
                v = 2 * math.pi * j / minor_seg
                verts.append(ring_c + radial * (minor_r * math.cos(v)) + a * (minor_r * math.sin(v)))
        faces = []
        rings = major_seg if closed else major_seg
        for i in range(rings):
            i2 = (i + 1) % u_count
            for j in range(minor_seg):
                j2 = (j + 1) % minor_seg
                faces.append((i * minor_seg + j, i2 * minor_seg + j, i2 * minor_seg + j2, i * minor_seg + j2))
        self.add(verts, faces)

    def add_tube(self, points, radii, sides=8, wobble=0.0, phase=0.0, caps=True):
        v, f = tube_data(points, radii, sides, wobble, phase, caps)
        self.add(v, f)

    def to_object(self, name, mat, coll, smooth=True):
        return mesh_object(name, self.verts, self.faces, mat, coll, smooth=smooth)


# ---------------------------------------------------------------------------
# Organic ellipsoid / bouton
# ---------------------------------------------------------------------------

def ellipsoid_data(
    center,
    scale,
    segments=40,
    rings=24,
    lobes=0.0,
    seed=0,
    cut: dict | None = None,
):
    cx, cy, cz = center
    sx, sy, sz = scale
    rng = random.Random(seed)
    ph = rng.uniform(0, 6.283)
    verts: list[Vector] = []
    # top pole
    verts.append(Vector((cx, cy, cz + sz * (1 + lobes * 0.15 * math.sin(ph)))))
    ring_start = []
    for i in range(1, rings):
        lat = math.pi * i / rings
        sl, cl = math.sin(lat), math.cos(lat)
        ring_start.append(len(verts))
        for j in range(segments):
            lon = 2 * math.pi * j / segments
            # organic lobes: smooth low-frequency radial modulation
            r = 1.0 + lobes * (
                0.58 * math.sin(3 * lon + 0.8 * math.sin(2 * lat + ph)) * math.cos(1.6 * lat + 0.3 * ph)
                + 0.30 * math.sin(5 * lat + 1.4 * lon + ph)
                + 0.18 * math.sin(7 * lon - 2.2 * lat + 1.3 * ph)
            )
            r = max(0.80, min(1.22, r))
            x = sl * math.cos(lon) * sx * r
            y = sl * math.sin(lon) * sy * r
            z = cl * sz * r
            verts.append(Vector((cx + x, cy + y, cz + z)))
    bottom_idx = len(verts)
    verts.append(Vector((cx, cy, cz - sz * (1 - lobes * 0.15 * math.sin(ph)))))

    def keep(face_indices):
        if cut is None:
            return True
        p = sum((verts[i] for i in face_indices), Vector()) / len(face_indices)
        lx, ly = p.x - cx, p.y - cy
        return not (lx > cut["x"] and ly < cut["y"])

    faces: list[tuple[int, ...]] = []
    first = ring_start[0]
    for j in range(segments):
        f = (0, first + j, first + (j + 1) % segments)
        if keep(f):
            faces.append(f)
    for r in range(len(ring_start) - 1):
        a0, b0 = ring_start[r], ring_start[r + 1]
        for j in range(segments):
            j2 = (j + 1) % segments
            f = (a0 + j, b0 + j, b0 + j2, a0 + j2)
            if keep(f):
                faces.append(f)
    last = ring_start[-1]
    for j in range(segments):
        f = (bottom_idx, last + (j + 1) % segments, last + j)
        if keep(f):
            faces.append(f)
    return verts, faces


def bouton_object(name, center, scale, mat, coll, seed=0, lobes=0.075, cut=None, solidify=None):
    verts, faces = ellipsoid_data(center, scale, 40, 24, lobes, seed, cut)
    obj = mesh_object(name, verts, faces, mat, coll, smooth=True, recalc=False)
    if solidify:
        apply_solidify(obj, solidify, offset=-1.0)
    return obj


# ---------------------------------------------------------------------------
# Scene components
# ---------------------------------------------------------------------------

def build_axon(coll, mats, rng: random.Random):
    """Trunk with 8 myelin internodes, nodes of Ranvier, branches and boutons."""
    trunk = catmull_rom(AXON_TRUNK, samples_per_seg=16)
    n = len(trunk)
    # bare axon core
    radii = [0.125 * (1.0 - 0.10 * i / n) for i in range(n)]
    axon = tube_object("Axon_Trunk", trunk, radii, mats["MAT_Axon"], coll, sides=12, wobble=0.035, phase=0.4)
    parts = [axon]

    # myelin internodes: 9 elongated capsules with tight nodes of Ranvier
    internodes = 9
    gap = 0
    for k in range(internodes):
        i0 = int(k * (n - 1) / internodes) + (gap if k > 0 else 0)
        i1 = int((k + 1) * (n - 1) / internodes) - (gap if k < internodes - 1 else 0)
        i1 = max(i0 + 6, i1)
        pts = trunk[i0 : i1 + 1]
        m = len(pts)
        rs = []
        for i in range(m):
            t = i / max(1, m - 1)
            # tight paranodal ends + gentle internodal bulge
            end = min(1.0, math.sin(min(1.0, t / 0.08) * math.pi / 2), math.sin(min(1.0, (1 - t) / 0.08) * math.pi / 2))
            bulge = 0.255 + 0.042 * math.sin(t * math.pi) + 0.012 * math.sin(t * 9 + k)
            rs.append(max(0.09, bulge * (0.74 + 0.26 * end)))
        my = tube_object(f"Myelin_{k:02d}", pts, rs, mats["MAT_Myelin"], coll, sides=18, wobble=0.03, phase=k * 1.7, flatten=0.94)
        parts.append(my)

    # terminal branches (unmyelinated, tapered)
    for bname, ctrl in AXON_BRANCHES.items():
        pts = catmull_rom(ctrl, samples_per_seg=12)
        m = len(pts)
        rs = []
        for i in range(m):
            t = i / max(1, m - 1)
            if bname == "central":
                r = 0.115 + 0.075 * math.sin(t * math.pi / 2) + 0.025 * t
            else:
                r = 0.095 * (1 - 0.28 * t) + 0.018 * math.sin(t * math.pi)
            rs.append(r)
        br = tube_object(f"Axon_Branch_{bname}", pts, rs, mats["MAT_Axon"], coll, sides=12, wobble=0.045, phase=rng.uniform(0, 6))
        parts.append(br)

    # tiny spine-like varicosities along branches for organic texture
    mb = MeshBuilder()
    for bname, ctrl in AXON_BRANCHES.items():
        pts = catmull_rom(ctrl, samples_per_seg=8)
        for idx in range(2, len(pts) - 2, 5):
            r = 0.068 if bname != "central" else 0.085
            mb.add_ico(pts[idx], radius=r, subdiv=1, scale=(1.0, 1.0, 1.0))
    mb.to_object("Axon_Varicosities", mats["MAT_Axon"], coll)

    return {"trunk": trunk, "parts": parts}


def build_boutons(coll_render, coll_export, mats, rng: random.Random):
    """Central cutaway bouton plus side boutons; returns useful geometry data."""
    info = {}
    c = BOUTON_CENTRAL
    center, scale = c["center"], c["scale"]
    cx, cy, cz = center
    sx, sy, sz = scale

    # Full translucent membrane (web intact state + Blender backup)
    shell = bouton_object("Bouton_Shell", center, scale, mats["MAT_Bouton_Shell"], coll_export, seed=11, lobes=0.08)
    # Cutaway shell: front-right quarter removed, solidified for rim thickness
    cut = {"x": 0.02 * sx, "y": -0.02 * sy}
    cutaway = bouton_object("Bouton_Cutaway", center, scale, mats["MAT_Bouton_Cutaway"], coll_export, seed=11, lobes=0.08, cut=cut, solidify=0.045)
    shell.hide_render = True  # Cycles hero/film uses cutaway

    # Side boutons (full shells, opaque tissue so the central cutaway stays the hero)
    side_objs = []
    for i, b in enumerate(BOUTONS_SIDE):
        obj = bouton_object(b["name"] + "_Shell", b["center"], b["scale"], mats["MAT_Bouton_Side"], coll_export, seed=31 + i, lobes=0.085)
        side_objs.append(obj)

    # Active-zone ribbons inside the central bouton, along its lower membrane
    mb = MeshBuilder()
    ribbons = []
    for i in range(9):
        ang = -0.9 + i * 0.225
        x = cx + math.sin(ang) * sx * 0.62
        y = cy - 0.12 + math.cos(ang * 1.3) * 0.18
        z = cz - sz * 0.72 + 0.05 * math.cos(ang * 2)
        ribbons.append(Vector((x, y, z)))
        mb.add_ico((x, y, z), radius=1.0, subdiv=1, scale=(0.085, 0.14, 0.045))
    mb.to_object("Active_Zones", mats["MAT_Ribbon"], coll_export)

    # Side active zones (small)
    mb_side = MeshBuilder()
    for b in BOUTONS_SIDE:
        bc, bs = Vector(b["center"]), b["scale"]
        for k in range(4):
            x = bc.x + (k - 1.5) * 0.16
            mb_side.add_ico((x, bc.y - 0.05, bc.z - bs[2] * 0.78), radius=1.0, subdiv=1, scale=(0.07, 0.11, 0.04))
    mb_side.to_object("Active_Zones_Side", mats["MAT_Ribbon"], coll_export)

    info["central"] = {"center": Vector(center), "scale": Vector(scale), "ribbons": ribbons, "cutaway": cutaway, "shell": shell}
    return info


def build_vesicles(coll, mats, central_info, rng: random.Random):
    """158 amber vesicles: 12 hero animated objects + merged static pool."""
    center = central_info["center"]
    scale = central_info["scale"]
    hero_docks = []
    hero_rests = []
    hero_names = []

    # Dock positions at active-zone ribbons (lower membrane, slightly inside)
    for i in range(12):
        ang = -0.82 + i * (1.64 / 11)
        x = center.x + math.sin(ang) * scale.x * 0.58
        y = center.y - 0.16 + 0.11 * math.sin(i * 2.1)
        z = center.z - scale.z * 0.70 + 0.06 * math.cos(ang)
        hero_docks.append(Vector((x, y, z)))
        # reserve start positions in upper/interior pool
        rr = rng.uniform(0.15, 0.52)
        th = rng.uniform(0, 2 * math.pi)
        ph = rng.uniform(0.25, 1.15)
        hero_rests.append(Vector((
            center.x + math.cos(th) * math.sin(ph) * scale.x * rr,
            center.y + math.sin(th) * math.sin(ph) * scale.y * rr * 0.8,
            center.z + math.cos(ph) * scale.z * rr * 0.9 + 0.08,
        )))

    def add_vesicle(mb, p, r):
        mb.add_ico(p, radius=r, subdiv=2)

    # Hero vesicles (individual objects, 80 tris each)
    for i in range(12):
        mb = MeshBuilder()
        add_vesicle(mb, Vector((0, 0, 0)), 0.082 + 0.009 * math.sin(i * 1.9))
        obj = mb.to_object(f"Vesicle_Hero_{i + 1:02d}", mats["MAT_Vesicle"], coll)
        obj.location = hero_rests[i]
        hero_names.append(obj.name)

    # Static pool in central + side boutons
    mb_static = MeshBuilder()
    placed: list[tuple[Vector, float]] = []

    def scatter(count, c, s, seed_offset=0):
        rrng = random.Random(seed_offset)
        tries = 0
        made = 0
        while made < count and tries < count * 40:
            tries += 1
            # random direction, radius inside ellipsoid shell
            u = rrng.uniform(-1, 1)
            th = rrng.uniform(0, 2 * math.pi)
            rad = rrng.uniform(0.18, 0.86)
            sq = math.sqrt(max(0.0, 1 - u * u))
            p = Vector((
                c[0] + sq * math.cos(th) * s[0] * rad,
                c[1] + sq * math.sin(th) * s[1] * rad * 0.85,
                c[2] + u * s[2] * rad,
            ))
            # keep bottom active zone free and avoid hero dock spots
            if p.z < c[2] - s[2] * 0.46:
                continue
            if any((p - d).length < 0.145 for d in hero_docks):
                continue
            if any((p - q).length < 0.145 for q, _ in placed):
                continue
            r = rrng.uniform(0.055, 0.090)
            placed.append((p, r))
            add_vesicle(mb_static, p, r)
            made += 1
        return made

    n_central = scatter(54, center, scale, 101)
    n_side = 0
    for idx, b in enumerate(BOUTONS_SIDE):
        n_side += scatter(34 if idx < 2 else 20, Vector(b["center"]), Vector(b["scale"]), 200 + idx * 7)
    static_obj = mb_static.to_object("Vesicles_Static", mats["MAT_Vesicle"], coll)

    return {
        "hero_names": hero_names,
        "hero_rests": [tuple(v) for v in hero_rests],
        "hero_docks": [tuple(v) for v in hero_docks],
        "static_count": len(placed),
        "hero_count": 12,
    }


def build_mitochondria(coll, mats, central_info, rng: random.Random):
    mb = MeshBuilder()
    center, scale = central_info["center"], central_info["scale"]

    def add_mito(pos, length, radius, axis_rot: Matrix | None = None, cristae=4):
        pos = Vector(pos)
        # body (elongated ellipsoid)
        mb.add_ico(pos, radius=1.0, subdiv=2, scale=(radius, radius * 0.92, length), rot=axis_rot)
        # cristae rings around long axis (local Z)
        for k in range(cristae):
            z = -length * 0.62 + (k + 0.5) * (length * 1.24 / cristae)
            # transform center along rotated axis
            off = Vector((0, 0, z))
            if axis_rot is not None:
                off = axis_rot @ off
            mb.add_torus(pos + off, (axis_rot @ Vector((0, 0, 1))) if axis_rot is not None else (0, 0, 1), radius * 0.72, radius * 0.16, major_seg=20, minor_seg=5)

    # central bouton mitochondria, placed around the cutaway window and upper interior
    specs = [
        ((0.40, -0.30, 0.90), 0.30, 0.12, (0.3, 0.5, 0.4)),
        ((0.12, -0.34, 0.42), 0.24, 0.10, (-0.4, 0.2, 0.7)),
        ((-0.58, -0.16, 0.98), 0.25, 0.105, (0.7, 0.3, -0.2)),
        ((-0.70, 0.18, 0.62), 0.21, 0.09, (0.1, 0.9, 0.3)),
    ]
    for pos, length, radius, rot in specs:
        add_mito(pos, length, radius, Matrix.Rotation(rot[0], 3, "X") @ Matrix.Rotation(rot[1], 3, "Y") @ Matrix.Rotation(rot[2], 3, "Z"), 3)
    # side boutons
    for b in BOUTONS_SIDE:
        c = Vector(b["center"]); s = Vector(b["scale"])
        for k in range(2):
            pos = c + Vector(((-0.22 if k == 0 else 0.2) * s.x, 0.18 * s.y, 0.26 * s.z))
            add_mito(pos, 0.17, 0.075, Matrix.Rotation(0.6 + k, 3, "Y"), 2)
    # muscle mitochondria below the endplate (local coords in muscle group are added by caller)
    return mb


def build_muscle_group(coll, mats, rng: random.Random, mito_mb: MeshBuilder):
    """Muscle fibre, endplate folds, receptors, AChE, T-tubules, SR, Z-discs.

    Built in local muscle coordinates (pivot at MUSCLE_CENTER) under Muscle_Group.
    """
    pivot = Vector(MUSCLE_CENTER)
    group = bpy.data.objects.new("Muscle_Group", None)
    group.empty_display_type = "PLAIN_AXES"
    group.empty_display_size = 0.4
    group.location = pivot
    group.rotation_euler = (0.0, math.radians(MUSCLE_TILT_DEG), 0.0)
    coll.objects.link(group)
    bpy.context.view_layer.update()
    data = {"group": group, "receptors": [], "crests": [], "achE": []}

    # --- Muscle fibre body (local X axis) ---
    x0, x1 = -6.4, 6.6
    nx, sides = 64, 56
    verts = []
    faces = []
    for i in range(nx + 1):
        x = x0 + (x1 - x0) * i / nx
        r = MUSCLE_RADIUS * (1.0 + 0.028 * math.sin(x * 1.6 + 0.4) + 0.016 * math.sin(x * 4.1 + 1.2))
        for j in range(sides):
            a = 2 * math.pi * j / sides
            wob = 1.0 + 0.014 * math.sin(5 * a + x * 1.1) + 0.008 * math.sin(9 * a - x * 2.0)
            verts.append(Vector((x, math.cos(a) * r * wob, math.sin(a) * r * wob)))
    for i in range(nx):
        for j in range(sides):
            a = i * sides + j
            b = i * sides + (j + 1) % sides
            c = (i + 1) * sides + (j + 1) % sides
            d = (i + 1) * sides + j
            faces.append((a, b, c, d))
    # caps
    c0 = len(verts); verts.append(Vector((x0 - 0.12, 0, 0)))
    for j in range(sides):
        faces.append((c0, (j + 1) % sides, j))
    c1 = len(verts); verts.append(Vector((x1 + 0.12, 0, 0)))
    base = nx * sides
    for j in range(sides):
        faces.append((c1, base + j, base + (j + 1) % sides))
    muscle = mesh_object("Muscle_Fibre", verts, faces, mats["MAT_Muscle"], coll, smooth=True)
    parent_local(muscle, group)

    # --- Endplate group (folds + receptors + AChE compress during contraction) ---
    endplate_group = bpy.data.objects.new("Endplate_Group", None)
    endplate_group.empty_display_type = "PLAIN_AXES"
    endplate_group.empty_display_size = 0.3
    coll.objects.link(endplate_group)
    parent_local(endplate_group, group)

    # --- Pleated junctional folds (local coordinates; pivot is MUSCLE_CENTER) ---
    local_base = MUSCLE_RADIUS + 0.015
    wobble = FOLD_WOBBLE

    def crest_x(ci: int, y: float) -> float:
        # crests drift sideways with depth, giving organic curved pleats
        return FOLD_X0 + ci * FOLD_PERIOD - (FOLD_PERIOD * wobble / (2 * math.pi)) * math.sin(y * 1.9)

    fverts, ffaces = [], []
    fnx, fny = 180, 46
    crests_x = []
    ncrest = int(round((FOLD_X1 - FOLD_X0) / FOLD_PERIOD))
    for i in range(fnx + 1):
        x = FOLD_X0 + (FOLD_X1 - FOLD_X0) * i / fnx
        for j in range(fny + 1):
            y = -FOLD_Y_HALF + 2 * FOLD_Y_HALF * j / fny
            phase = 2 * math.pi * (x - FOLD_X0) / FOLD_PERIOD + wobble * math.sin(y * 1.9) + 0.12 * math.sin(y * 4.1 + x * 0.7)
            ridge = 0.5 + 0.5 * math.cos(phase)
            env_y = max(0.0, 1.0 - (abs(y) / FOLD_Y_HALF) ** 3.0)
            env_x = min(1.0, (x - FOLD_X0) / 0.35, (FOLD_X1 - x) / 0.35)
            env_x = max(0.0, env_x)
            branch = 1.0 + 0.12 * math.sin(y * 2.3 + x * 0.9)
            h = FOLD_HEIGHT * (ridge ** 0.72) * (0.35 + 0.65 * env_y) * (0.45 + 0.55 * env_x) * branch
            # subtle secondary ripples along y
            h += 0.016 * math.sin(y * 8.0 + x * 3.0) * ridge
            fverts.append(Vector((x, y, local_base - 0.02 + h)))
    row = fny + 1
    for i in range(fnx):
        for j in range(fny):
            a = i * row + j
            b = (i + 1) * row + j
            c = (i + 1) * row + j + 1
            d = i * row + j + 1
            ffaces.append((a, b, c, d))
    folds = mesh_object("Endplate_Folds", fverts, ffaces, mats["MAT_Endplate"], coll, smooth=True, recalc=True)
    apply_solidify(folds, 0.045, offset=-1.0)
    parent_local(folds, endplate_group)

    # --- Receptor positions along crest tops (follow the wobbling crests) ---
    rows_y = [(-0.96 + 1.92 * k / 24) for k in range(25)]
    rosette_centers = []
    for ci in range(ncrest):
        cx_mid = FOLD_X0 + ci * FOLD_PERIOD
        if cx_mid < FOLD_X0 + 0.12 or cx_mid > FOLD_X1 - 0.12:
            continue
        crests_x.append(cx_mid)
        for ri, y in enumerate(rows_y):
            cx = crest_x(ci, y)
            env_y = max(0.0, 1.0 - (abs(y) / FOLD_Y_HALF) ** 3.0)
            env_x = max(0.0, min(1.0, (cx - FOLD_X0) / 0.35, (FOLD_X1 - cx) / 0.35))
            branch = 1.0 + 0.12 * math.sin(y * 2.3 + cx * 0.9)
            h = FOLD_HEIGHT * (0.35 + 0.65 * env_y) * (0.45 + 0.55 * env_x) * branch
            z = local_base - 0.02 + h + 0.038
            jitter_x = 0.016 * math.sin(ri * 2.3 + ci * 1.1)
            jitter_y = 0.012 * math.cos(ri * 1.7 + ci * 0.5)
            rosette_centers.append({
                "local": Vector((cx + jitter_x, y + jitter_y, z)),
                "crest": ci, "row": ri,
                "rand": rng.random(),
            })
    data["receptors"] = rosette_centers
    data["crests"] = crests_x

    # Merged receptor mesh for Cycles
    mb_rec = MeshBuilder()
    hot_indices = set()
    # pick hot receptors near the central release zone
    for idx, r in enumerate(rosette_centers):
        lx, ly = r["local"].x, r["local"].y
        if -0.72 < lx < 0.48 and -0.46 < ly < 0.46 and len(hot_indices) < 12:
            hot_indices.add(idx)
    mb_hot = MeshBuilder()
    for idx, r in enumerate(rosette_centers):
        target = mb_hot if idx in hot_indices else mb_rec
        p = r["local"]
        # five subunits around a central pore + small base
        for k in range(5):
            a = 2 * math.pi * k / 5 + 0.3
            off = Vector((math.cos(a) * 0.040, math.sin(a) * 0.040, 0.008 * math.sin(a * 2)))
            target.add_ico(p + off, radius=0.021, subdiv=1, scale=(1.0, 1.0, 0.9))
        target.add_ico(p + Vector((0, 0, -0.012)), radius=0.026, subdiv=1, scale=(1.0, 1.0, 0.55))
    rec_obj = mb_rec.to_object("Receptors", mats["MAT_Receptor"], coll)
    parent_local(rec_obj, endplate_group)
    rec_hot = mb_hot.to_object("Receptors_Hot", mats["MAT_Receptor_Hot"], coll)
    parent_local(rec_hot, endplate_group)
    data["hot_receptors"] = len(hot_indices)

    # --- AChE tethers in the cleft (jade bead clusters) ---
    mb_ache = MeshBuilder()
    ache_positions = []
    arng = random.Random(77)
    for i in range(58):
        cx = arng.uniform(FOLD_X0 + 0.2, FOLD_X1 - 0.2)
        y = arng.uniform(-0.82, 0.82)
        env_y = max(0.0, 1.0 - (abs(y) / FOLD_Y_HALF) ** 3.0)
        phase = 2 * math.pi * (cx - FOLD_X0) / FOLD_PERIOD
        ridge = 0.5 + 0.5 * math.cos(phase)
        # place in cleft, between crest top and bouton underside
        z = local_base + 0.28 + 0.20 * ridge * env_y + arng.uniform(-0.05, 0.05)
        p = Vector((cx, y, z))
        ache_positions.append(p)
        for k in range(3):
            off = Vector((arng.uniform(-0.04, 0.04), arng.uniform(-0.04, 0.04), arng.uniform(-0.035, 0.035)))
            mb_ache.add_ico(p + off, radius=0.038, subdiv=1)
    ache_obj = mb_ache.to_object("AChE", mats["MAT_AChE"], coll)
    parent_local(ache_obj, endplate_group)
    data["achE"] = ache_positions

    # --- Z-disc rings (compress during contraction) ---
    zgroup = bpy.data.objects.new("ZDisc_Group", None)
    zgroup.empty_display_type = "PLAIN_AXES"
    zgroup.empty_display_size = 0.25
    coll.objects.link(zgroup)
    parent_local(zgroup, group)
    mb_z = MeshBuilder()
    z_positions = [-2.0 + 0.5 * k for k in range(9)]
    for zi, x in enumerate(z_positions):
        r = MUSCLE_RADIUS * (1.0 + 0.028 * math.sin(x * 1.6 + 0.4)) + 0.006
        mb_z.add_torus((x, 0, 0), (1, 0, 0), r, 0.009, major_seg=48, minor_seg=6)
    z_obj = mb_z.to_object("ZDiscs", mats["MAT_ZDisc"], coll)
    parent_local(z_obj, zgroup)
    data["zgroup"] = zgroup
    data["z_positions"] = z_positions

    # --- T-tubules: sparse rings around fibre + vertical invaginations ---
    mb_t = MeshBuilder()
    t_positions = [-1.8, 0.0, 1.8]
    for x in t_positions:
        r = MUSCLE_RADIUS * (1.0 + 0.028 * math.sin(x * 1.6 + 0.4)) + 0.030
        mb_t.add_torus((x, 0, 0), (1, 0, 0), r, 0.017, major_seg=48, minor_seg=6)
    # vertical invaginations near the endplate
    for k, x in enumerate((-1.2, -0.42, 0.38, 1.14)):
        pts = catmull_rom([(x, -0.35, 1.12), (x + 0.05, -0.32, 1.32), (x - 0.03, -0.22, 1.52), (x + 0.02, -0.12, 1.66)], 8)
        mb_t.add_tube(pts, [0.028] * len(pts), sides=8, wobble=0.0)
    t_obj = mb_t.to_object("T_Tubules", mats["MAT_Tubule"], coll)
    parent_local(t_obj, group)
    data["t_positions"] = t_positions

    # --- Sarcoplasmic reticulum: lace-like wavy tubes on the front/side surface ---
    mb_sr = MeshBuilder()
    srng = random.Random(303)
    for k in range(9):
        angle = -1.15 + k * 0.28
        pts = []
        for i in range(25):
            x = -2.15 + 4.3 * i / 24
            ang = angle + 0.16 * math.sin(x * 2.2 + k * 1.3)
            r = MUSCLE_RADIUS * 1.055 + 0.045 * math.sin(x * 4.0 + k)
            y = math.cos(ang) * r
            z = math.sin(ang) * r * 0.96
            pts.append(Vector((x, y, z)))
        mb_sr.add_tube(pts, [0.021 + 0.006 * math.sin(i * 0.9 + k) for i in range(len(pts))], sides=6, wobble=0.12, phase=k)
    sr_obj = mb_sr.to_object("Sarcoplasmic_Reticulum", mats["MAT_SR"], coll)
    parent_local(sr_obj, group)
    data["sr_obj"] = sr_obj

    # --- Muscle mitochondria (local coordinates, below the folds) ---
    mito_mb = MeshBuilder()
    for k in range(7):
        x = -1.75 + k * 0.58 + srng.uniform(-0.1, 0.1)
        y = srng.uniform(-0.55, 0.55)
        z = 0.72 - 0.18 * (y ** 2) + srng.uniform(-0.12, 0.08)
        rot = Matrix.Rotation(srng.uniform(-0.5, 0.5), 3, "X") @ Matrix.Rotation(srng.uniform(0.3, 1.2), 3, "Y")
        mito_mb.add_ico((x, y, z), radius=1.0, subdiv=2, scale=(0.075, 0.07, 0.16), rot=rot)
        for c in range(2):
            off = rot @ Vector((0, 0, -0.05 + c * 0.1))
            mito_mb.add_torus(Vector((x, y, z)) + off, rot @ Vector((0, 0, 1)), 0.052, 0.013, major_seg=16, minor_seg=5)
    mito_obj = mito_mb.to_object("Mitochondria_Muscle", mats["MAT_Mito"], coll)
    parent_local(mito_obj, group)
    data["mito_obj"] = mito_obj

    bpy.context.view_layer.update()
    return data


def build_ach_heroes(coll, mats, central_info, rng: random.Random):
    """24 individually animated ACh clusters (72 molecules in the Blender film)."""
    docks = central_info["ribbons"]
    names = []
    starts = []
    targets = []
    for i in range(30):
        mb = MeshBuilder()
        for k in range(3):
            off = Vector((rng.uniform(-0.030, 0.030), rng.uniform(-0.030, 0.030), rng.uniform(-0.030, 0.030)))
            mb.add_ico(off, radius=0.027, subdiv=1)
        obj = mb.to_object(f"ACh_Hero_{i + 1:02d}", mats["MAT_ACh"], coll)
        r0 = docks[i % len(docks)]
        start = Vector((r0.x + rng.uniform(-0.24, 0.24), r0.y + rng.uniform(-0.18, 0.18), r0.z + 0.05 + rng.uniform(-0.02, 0.04)))
        target = Vector((start.x + rng.uniform(-0.62, 0.62), start.y + rng.uniform(-0.58, 0.58), rng.uniform(-0.68, -0.44)))
        obj.location = start
        obj.scale = (0.001, 0.001, 0.001)
        names.append(obj.name)
        starts.append(start)
        targets.append(target)
    return {"names": names, "starts": starts, "targets": targets}


def build_background(coll, mats, rng: random.Random):
    """Collagen fibrils, out-of-focus cells and bokeh spheres behind the synapse."""
    mb_col = MeshBuilder()
    for k in range(16):
        y = rng.uniform(4.4, 9.0)
        z = rng.uniform(-4.4, 4.6)
        x0 = rng.uniform(-8.0, 3.5)
        length = rng.uniform(2.5, 6.5)
        pts = []
        for i in range(9):
            t = i / 8
            pts.append(Vector((x0 + t * length, y + 0.35 * math.sin(t * 4.0 + k), z + 0.45 * math.sin(t * 3.1 + k * 1.7))))
        mb_col.add_tube(pts, [rng.uniform(0.035, 0.07)] * len(pts), sides=6, wobble=0.1, phase=k)
    col_obj = mb_col.to_object("Collagen_Fibrils", mats["MAT_Collagen"], coll)

    mb_cells = MeshBuilder()
    for k in range(10):
        c = (rng.uniform(-8, 8), rng.uniform(6.0, 10.0), rng.uniform(-4.6, 4.8))
        mb_cells.add_ico(c, radius=1.0, subdiv=2, scale=(rng.uniform(0.9, 1.8), rng.uniform(0.45, 0.8), rng.uniform(0.8, 1.6)))
    cells_obj = mb_cells.to_object("Background_Cells", mats["MAT_Cell"], coll)

    mb_warm = MeshBuilder()
    mb_cool = MeshBuilder()
    for k in range(18):
        c = (rng.uniform(-7.5, 7.5), rng.uniform(5.0, 8.8), rng.uniform(-4.2, 4.4))
        (mb_warm if k % 3 else mb_cool).add_ico(c, radius=rng.uniform(0.05, 0.12), subdiv=1)
    # a few large, soft, out-of-focus luminous masses for depth
    mb_lw = MeshBuilder()
    mb_lc = MeshBuilder()
    for k in range(5):
        c = (rng.uniform(-7, 7), rng.uniform(8.0, 11.5), rng.uniform(-4.0, 4.5))
        mb_lw.add_ico(c, radius=rng.uniform(0.22, 0.42), subdiv=2, scale=(1.0, 0.7, 1.0))
    for k in range(3):
        c = (rng.uniform(-6, 7), rng.uniform(8.5, 11.5), rng.uniform(-3.5, 4.2))
        mb_lc.add_ico(c, radius=rng.uniform(0.18, 0.32), subdiv=2, scale=(1.0, 0.7, 1.0))
    warm = mb_warm.to_object("Bokeh_Warm", mats["MAT_Bokeh_Warm"], coll)
    cool = mb_cool.to_object("Bokeh_Cool", mats["MAT_Bokeh_Cool"], coll)
    lw = mb_lw.to_object("Bokeh_Large_Warm", mats["MAT_Bokeh_Large_Warm"], coll)
    lc = mb_lc.to_object("Bokeh_Large_Cool", mats["MAT_Bokeh_Large_Cool"], coll)

    mb_gran = MeshBuilder()
    for k in range(110):
        c = (rng.uniform(-6.5, 6.5), rng.uniform(2.4, 6.2), rng.uniform(-3.8, 4.2))
        mb_gran.add_ico(c, radius=rng.uniform(0.016, 0.038), subdiv=1)
    gran = mb_gran.to_object("Matrix_Granules", mats["MAT_Granule"], coll)
    return {"collagen": col_obj, "cells": cells_obj, "bokeh_warm": warm, "bokeh_cool": cool, "bokeh_large_warm": lw, "bokeh_large_cool": lc, "granules": gran}
