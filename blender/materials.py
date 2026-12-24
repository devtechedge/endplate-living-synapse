"""Procedural Cycles materials for ENDPLATE.

No image textures are used.  Web materials are authored separately in
``src/scene/materials.ts`` and keyed by the material names defined here.
"""
from __future__ import annotations

import math
import bpy

from config import PALETTE


def srgb_to_linear(c: float) -> float:
    if c <= 0.04045:
        return c / 12.92
    return ((c + 0.055) / 1.055) ** 2.4


def hex_to_rgba(value: str, alpha: float = 1.0):
    value = value.lstrip("#")
    r, g, b = (int(value[i : i + 2], 16) / 255.0 for i in (0, 2, 4))
    return (srgb_to_linear(r), srgb_to_linear(g), srgb_to_linear(b), alpha)


def _set(bsdf, names, value):
    if isinstance(names, str):
        names = [names]
    for name in names:
        sock = bsdf.inputs.get(name)
        if sock is not None:
            try:
                sock.default_value = value
                return True
            except Exception:
                pass
    return False


def _base_material(name: str):
    mat = bpy.data.materials.get(name)
    if mat is not None:
        bpy.data.materials.remove(mat)
    mat = bpy.data.materials.new(name)
    mat.use_nodes = True
    nodes = mat.node_tree.nodes
    links = mat.node_tree.links
    nodes.clear()
    out = nodes.new("ShaderNodeOutputMaterial")
    out.location = (520, 0)
    bsdf = nodes.new("ShaderNodeBsdfPrincipled")
    bsdf.location = (160, 0)
    links.new(bsdf.outputs["BSDF"], out.inputs["Surface"])
    return mat, nodes, links, bsdf, out


def _add_bump(mat, nodes, links, bsdf, scale=14.0, strength=0.16, distance=0.06, detail=4.0):
    tex = nodes.new("ShaderNodeTexCoord")
    tex.location = (-680, -180)
    noise = nodes.new("ShaderNodeTexNoise")
    noise.location = (-440, -180)
    noise.inputs["Scale"].default_value = scale
    noise.inputs["Detail"].default_value = detail
    noise.inputs["Roughness"].default_value = 0.58
    bump = nodes.new("ShaderNodeBump")
    bump.location = (-160, -180)
    bump.inputs["Strength"].default_value = strength
    bump.inputs["Distance"].default_value = distance
    links.new(tex.outputs["Object"], noise.inputs["Vector"])
    links.new(noise.outputs["Fac"], bump.inputs["Height"])
    links.new(bump.outputs["Normal"], bsdf.inputs["Normal"])
    return noise, bump


def make_simple(
    name: str,
    base_hex: str,
    roughness: float = 0.4,
    metallic: float = 0.0,
    emission_hex: str | None = None,
    emission_strength: float = 0.0,
    alpha: float = 1.0,
    transmission: float = 0.0,
    coat: float = 0.0,
    coat_roughness: float = 0.08,
    subsurface: float = 0.0,
    subsurface_radius=(1.0, 0.35, 0.18),
    ior: float = 1.45,
    bump_scale: float | None = None,
    bump_strength: float = 0.16,
):
    mat, nodes, links, bsdf, _ = _base_material(name)
    _set(bsdf, "Base Color", hex_to_rgba(base_hex))
    _set(bsdf, "Roughness", roughness)
    _set(bsdf, "Metallic", metallic)
    _set(bsdf, "IOR", ior)
    _set(bsdf, ["Alpha"], alpha)
    _set(bsdf, ["Transmission Weight", "Transmission"], transmission)
    _set(bsdf, ["Coat Weight", "Clearcoat"], coat)
    _set(bsdf, ["Coat Roughness", "Clearcoat Roughness"], coat_roughness)
    _set(bsdf, ["Subsurface Weight", "Subsurface"], subsurface)
    if subsurface > 0:
        _set(bsdf, "Subsurface Radius", subsurface_radius)
        _set(bsdf, "Subsurface Scale", 0.12)
    if emission_hex is not None:
        _set(bsdf, ["Emission Color", "Emission"], hex_to_rgba(emission_hex))
        _set(bsdf, "Emission Strength", emission_strength)
    if bump_scale is not None:
        _add_bump(mat, nodes, links, bsdf, scale=bump_scale, strength=bump_strength)
    mat.diffuse_color = hex_to_rgba(base_hex, alpha)
    if alpha < 1.0 or transmission > 0.0:
        mat.surface_render_method = "DITHERED" if alpha < 1.0 else "DITHERED"
        mat.use_transparency_overlap = False
    return mat


def make_muscle_material(name: str, base_hex: str, stripe_strength: float = 1.0):
    """Striated muscle: alternating A/I bands, thin Z-disc lines, wet coat."""
    mat, nodes, links, bsdf, _ = _base_material(name)
    _set(bsdf, "Roughness", 0.4)
    _set(bsdf, ["Coat Weight", "Clearcoat"], 0.36)
    _set(bsdf, ["Coat Roughness", "Clearcoat Roughness"], 0.18)
    _set(bsdf, ["Subsurface Weight", "Subsurface"], 0.07)
    _set(bsdf, "Subsurface Radius", (1.0, 0.25, 0.12))
    _set(bsdf, "Subsurface Scale", 0.05)

    tex = nodes.new("ShaderNodeTexCoord")
    tex.location = (-1040, 120)
    sep = nodes.new("ShaderNodeSeparateXYZ")
    sep.location = (-860, 140)
    links.new(tex.outputs["Object"], sep.inputs["Vector"])

    # phase = x * (2*pi / period) with a gentle organic wobble from 3D noise
    mul = nodes.new("ShaderNodeMath")
    mul.operation = "MULTIPLY"
    mul.location = (-680, 160)
    mul.inputs[1].default_value = 2 * math.pi / 0.40

    wob_noise = nodes.new("ShaderNodeTexNoise")
    wob_noise.location = (-1040, -80)
    wob_noise.inputs["Scale"].default_value = 2.6
    wob_noise.inputs["Detail"].default_value = 2.0
    wob_noise.inputs["Roughness"].default_value = 0.5
    links.new(tex.outputs["Object"], wob_noise.inputs["Vector"])
    wob_sub = nodes.new("ShaderNodeMath")
    wob_sub.operation = "SUBTRACT"
    wob_sub.location = (-860, -60)
    wob_sub.inputs[1].default_value = 0.5
    links.new(wob_noise.outputs["Fac"], wob_sub.inputs[0])
    wob_mul = nodes.new("ShaderNodeMath")
    wob_mul.operation = "MULTIPLY"
    wob_mul.location = (-720, -60)
    wob_mul.inputs[1].default_value = 0.14
    links.new(wob_sub.outputs["Value"], wob_mul.inputs[0])
    add_x = nodes.new("ShaderNodeMath")
    add_x.operation = "ADD"
    add_x.location = (-560, 60)
    links.new(sep.outputs["X"], add_x.inputs[0])
    links.new(wob_mul.outputs["Value"], add_x.inputs[1])
    links.new(add_x.outputs["Value"], mul.inputs[0])

    sine = nodes.new("ShaderNodeMath")
    sine.operation = "SINE"
    sine.location = (-400, 160)
    links.new(mul.outputs["Value"], sine.inputs[0])

    norm = nodes.new("ShaderNodeMath")
    norm.operation = "MULTIPLY_ADD"
    norm.location = (-240, 160)
    norm.inputs[1].default_value = 0.5
    norm.inputs[2].default_value = 0.5
    links.new(sine.outputs["Value"], norm.inputs[0])

    ramp = nodes.new("ShaderNodeValToRGB")
    ramp.location = (-40, 180)
    cr = ramp.color_ramp
    cr.interpolation = "EASE"
    # A-band dark, I-band lighter, thin ivory Z-line at the boundary.
    dark = hex_to_rgba("#320B12")
    mid = hex_to_rgba("#52141D")
    light = hex_to_rgba("#6E1C26")
    zline = hex_to_rgba("#A88076")
    cr.elements[0].position = 0.0
    cr.elements[0].color = dark
    cr.elements[1].position = 1.0
    cr.elements[1].color = dark
    for pos, col in ((0.22, mid), (0.40, light), (0.475, light), (0.497, zline), (0.503, zline), (0.525, light), (0.60, mid), (0.78, mid)):
        el = cr.elements.new(pos)
        el.color = col
    links.new(norm.outputs["Value"], ramp.inputs["Fac"])

    # fine fibrous grain mixed into the bands
    noise = nodes.new("ShaderNodeTexNoise")
    noise.location = (-520, -180)
    noise.inputs["Scale"].default_value = 30.0
    noise.inputs["Detail"].default_value = 5.0
    noise.inputs["Roughness"].default_value = 0.62
    links.new(tex.outputs["Object"], noise.inputs["Vector"])

    grain_ramp = nodes.new("ShaderNodeValToRGB")
    grain_ramp.location = (-300, -140)
    grain_ramp.color_ramp.elements[0].position = 0.25
    grain_ramp.color_ramp.elements[0].color = (0.42, 0.34, 0.33, 1)
    grain_ramp.color_ramp.elements[1].position = 0.8
    grain_ramp.color_ramp.elements[1].color = (1.0, 0.94, 0.9, 1)
    links.new(noise.outputs["Fac"], grain_ramp.inputs["Fac"])

    mix = nodes.new("ShaderNodeMixRGB")
    mix.blend_type = "MULTIPLY"
    mix.location = (60, 120)
    mix.inputs["Fac"].default_value = 0.28
    links.new(ramp.outputs["Color"], mix.inputs["Color1"])
    links.new(grain_ramp.outputs["Color"], mix.inputs["Color2"])

    # large, soft patches of darker/lighter tissue break up the regular bands
    blotch = nodes.new("ShaderNodeTexNoise")
    blotch.location = (40, 420)
    blotch.inputs["Scale"].default_value = 1.15
    blotch.inputs["Detail"].default_value = 3.0
    blotch.inputs["Roughness"].default_value = 0.55
    links.new(tex.outputs["Object"], blotch.inputs["Vector"])
    bramp = nodes.new("ShaderNodeValToRGB")
    bramp.location = (230, 420)
    bramp.color_ramp.elements[0].position = 0.28
    bramp.color_ramp.elements[0].color = (0.5, 0.46, 0.46, 1)
    bramp.color_ramp.elements[1].position = 0.78
    bramp.color_ramp.elements[1].color = (1.0, 0.95, 0.92, 1)
    links.new(blotch.outputs["Fac"], bramp.inputs["Fac"])
    mix2 = nodes.new("ShaderNodeMixRGB")
    mix2.blend_type = "MULTIPLY"
    mix2.location = (420, 220)
    mix2.inputs["Fac"].default_value = 0.6
    links.new(mix.outputs["Color"], mix2.inputs["Color1"])
    links.new(bramp.outputs["Color"], mix2.inputs["Color2"])
    links.new(mix2.outputs["Color"], bsdf.inputs["Base Color"])

    bump = nodes.new("ShaderNodeBump")
    bump.location = (230, -260)
    bump.inputs["Strength"].default_value = 0.28
    bump.inputs["Distance"].default_value = 0.07
    links.new(noise.outputs["Fac"], bump.inputs["Height"])
    links.new(bump.outputs["Normal"], bsdf.inputs["Normal"])
    mat.diffuse_color = hex_to_rgba(base_hex)
    return mat


def build_materials() -> dict[str, bpy.types.Material]:
    """Create every material used by the scene and return a name map."""
    mats: dict[str, bpy.types.Material] = {}

    mats["MAT_Myelin"] = make_simple(
        "MAT_Myelin", "#EFE4D0", roughness=0.44, coat=0.3, subsurface=0.14,
        bump_scale=24.0, bump_strength=0.16,
    )
    mats["MAT_Axon"] = make_simple(
        "MAT_Axon", "#8A4E44", roughness=0.42, coat=0.4, subsurface=0.18,
        bump_scale=18.0, bump_strength=0.16,
    )
    mats["MAT_Bouton_Shell"] = make_simple(
        "MAT_Bouton_Shell", "#9E4448", roughness=0.26, alpha=0.55, transmission=0.05,
        coat=0.85, emission_hex=PALETTE["amber"], emission_strength=0.018,
        bump_scale=16.0, bump_strength=0.18,
    )
    mats["MAT_Bouton_Cutaway"] = make_simple(
        "MAT_Bouton_Cutaway", "#9E4448", roughness=0.38, alpha=0.98, transmission=0.02,
        coat=0.5, subsurface=0.3, emission_hex=PALETTE["amber"], emission_strength=0.01,
        bump_scale=15.0, bump_strength=0.22,
    )
    mats["MAT_Bouton_Side"] = make_simple(
        "MAT_Bouton_Side", "#6E282C", roughness=0.4, coat=0.45, subsurface=0.3,
        emission_hex=PALETTE["amber"], emission_strength=0.01, bump_scale=14.0, bump_strength=0.24,
    )
    mats["MAT_Vesicle"] = make_simple(
        "MAT_Vesicle", "#FF9A20", roughness=0.06, transmission=0.14, coat=1.0,
        emission_hex="#FF7A0C", emission_strength=0.82, alpha=0.98,
    )
    mats["MAT_Muscle"] = make_muscle_material("MAT_Muscle", PALETTE["muscle"])
    # Endplate folds should read wet and membrane-like rather than striped.
    mats["MAT_Endplate"] = make_simple(
        "MAT_Endplate", "#55161E", roughness=0.44, coat=0.35, subsurface=0.28,
        emission_hex=PALETTE["oxblood"], emission_strength=0.01, bump_scale=13.0, bump_strength=0.26,
    )
    mats["MAT_Receptor"] = make_simple(
        "MAT_Receptor", "#BFDCCB", roughness=0.28, coat=0.45, metallic=0.02,
        emission_hex=PALETTE["jade"], emission_strength=0.09,
    )
    mats["MAT_Receptor_Hot"] = make_simple(
        "MAT_Receptor_Hot", PALETTE["cyan"], roughness=0.2, coat=0.7,
        emission_hex=PALETTE["cyan"], emission_strength=1.4,
    )
    mats["MAT_AChE"] = make_simple(
        "MAT_AChE", PALETTE["jade"], roughness=0.28, coat=0.55,
        emission_hex=PALETTE["jade"], emission_strength=0.45,
    )
    mats["MAT_Tubule"] = make_simple(
        "MAT_Tubule", "#7C5A5E", roughness=0.36, metallic=0.0, coat=0.4,
        emission_hex=PALETTE["cyan"], emission_strength=0.02,
    )
    mats["MAT_SR"] = make_simple(
        "MAT_SR", "#2F7F70", roughness=0.36, coat=0.38,
        emission_hex=PALETTE["jade"], emission_strength=0.14,
    )
    mats["MAT_ZDisc"] = make_simple(
        "MAT_ZDisc", "#B98478", roughness=0.4, coat=0.3, subsurface=0.1,
    )
    mats["MAT_Mito"] = make_simple(
        "MAT_Mito", PALETTE["mito"], roughness=0.3, coat=0.55,
        emission_hex=PALETTE["mito"], emission_strength=0.35,
    )
    mats["MAT_Ribbon"] = make_simple(
        "MAT_Ribbon", PALETTE["membrane"], roughness=0.28, coat=0.5,
        emission_hex=PALETTE["amber"], emission_strength=0.2,
    )
    mats["MAT_ACh"] = make_simple(
        "MAT_ACh", "#F39A26", roughness=0.18, coat=0.7,
        emission_hex="#FF8A14", emission_strength=2.1,
    )
    mats["MAT_Pulse"] = make_simple(
        "MAT_Pulse", PALETTE["cyan"], roughness=0.2, emission_hex=PALETTE["cyan"], emission_strength=5.5,
    )
    mats["MAT_PulseJade"] = make_simple(
        "MAT_PulseJade", PALETTE["jade"], roughness=0.2, emission_hex=PALETTE["cyan"], emission_strength=4.5,
    )
    mats["MAT_Collagen"] = make_simple(
        "MAT_Collagen", "#5A2626", roughness=0.7, alpha=0.25,
        bump_scale=20.0, bump_strength=0.2,
    )
    mats["MAT_Cell"] = make_simple(
        "MAT_Cell", "#2A1012", roughness=0.6, alpha=0.28,
        emission_hex=PALETTE["oxblood"], emission_strength=0.03,
    )
    mats["MAT_Granule"] = make_simple(
        "MAT_Granule", PALETTE["amber"], roughness=0.5, alpha=0.5,
        emission_hex=PALETTE["amber"], emission_strength=0.12,
    )
    mats["MAT_Bokeh_Warm"] = make_simple(
        "MAT_Bokeh_Warm", "#C97A2E", roughness=0.4, emission_hex="#E09238", emission_strength=2.0,
    )
    mats["MAT_Bokeh_Cool"] = make_simple(
        "MAT_Bokeh_Cool", "#3F94A2", roughness=0.4, emission_hex="#4FA8B8", emission_strength=1.7,
    )
    mats["MAT_Bokeh_Large_Warm"] = make_simple(
        "MAT_Bokeh_Large_Warm", "#8A3A1E", roughness=0.5, emission_hex="#A85028", emission_strength=0.75,
    )
    mats["MAT_Bokeh_Large_Cool"] = make_simple(
        "MAT_Bokeh_Large_Cool", "#23646E", roughness=0.5, emission_hex="#2C7A88", emission_strength=0.55,
    )
    mats["MAT_Background"] = make_simple(
        "MAT_Background", PALETTE["bg"], roughness=0.8, emission_hex="#1E0C0E", emission_strength=0.25,
    )
    return mats
