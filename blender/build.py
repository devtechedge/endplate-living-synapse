"""Single entry point for the ENDPLATE procedural Blender build.

Usage (headless):
    blender -b --factory-startup --python-exit-code 1 --python blender/build.py -- \
        --out public/assets --seed 17 --tasks all

Tasks: preview, hero, plates, film, export, all (comma separated).
"""
from __future__ import annotations

import argparse
import math
import random
import subprocess
import sys
import time
from pathlib import Path

import bpy
from mathutils import Vector

# Make sibling modules importable when executed through Blender's --python.
sys.path.insert(0, str(Path(__file__).resolve().parent))

import animation  # noqa: E402
import cameras  # noqa: E402
import export  # noqa: E402
import geometry  # noqa: E402
import materials  # noqa: E402
from config import (  # noqa: E402
    BOUTON_CENTRAL,
    CAMERAS,
    FPS,
    FRAME_END,
    FRAME_START,
    OUT_DIR,
    PLATES_DIR,
    FILM_DIR,
    PUBLIC_DIR,
    SEED,
)


def parse_args():
    argv = sys.argv
    argv = argv[argv.index("--") + 1 :] if "--" in argv else []
    p = argparse.ArgumentParser()
    p.add_argument("--out", default=str(PUBLIC_DIR))
    p.add_argument("--seed", type=int, default=SEED)
    p.add_argument("--tasks", default="all")
    p.add_argument("--preview-cam", default="overview")
    p.add_argument("--hero-samples", type=int, default=96)
    p.add_argument("--plate-samples", type=int, default=64)
    p.add_argument("--film-samples", type=int, default=12)
    p.add_argument("--film-res", default="1920x1080")
    p.add_argument("--film-start", type=int, default=FRAME_START)
    p.add_argument("--film-end", type=int, default=FRAME_END - 1)
    p.add_argument("--film-out", default="", help="optional explicit mp4 path (used for parallel frame-range segments)")
    p.add_argument(
        "--film-mode",
        choices=("stills", "movie"),
        default="stills",
        help="stills renders each frame via write_still=True (reliable on Blender 5.3 / Windows ARM64); movie uses animation=True",
    )
    p.add_argument("--film-frames-dir", default="", help="directory for per-frame PNGs in stills mode")
    p.add_argument("--film-crf", type=int, default=16, help="x264 CRF for the stills-mode intermediate MP4")
    p.add_argument("--blend-out", default="", help="optional explicit .blend path so parallel jobs never share a file")
    p.add_argument("--only", default="", help="comma-separated plate ids for the plates task")
    return p.parse_args(argv)


def make_haze(coll):
    mat = bpy.data.materials.new("MAT_Haze")
    mat.use_nodes = True
    nt = mat.node_tree
    nt.nodes.clear()
    out = nt.nodes.new("ShaderNodeOutputMaterial")
    vol = nt.nodes.new("ShaderNodeVolumeScatter")
    vol.inputs["Color"].default_value = (1.0, 0.75, 0.65, 1.0)
    vol.inputs["Density"].default_value = 0.006
    vol.inputs["Anisotropy"].default_value = 0.4
    nt.links.new(vol.outputs["Volume"], out.inputs["Volume"])
    verts = [(-9, -4, -6), (9, -4, -6), (9, 10.5, -6), (-9, 10.5, -6), (-9, -4, 7), (9, -4, 7), (9, 10.5, 7), (-9, 10.5, 7)]
    faces = [(0, 1, 2, 3), (4, 7, 6, 5), (0, 4, 5, 1), (1, 5, 6, 2), (2, 6, 7, 3), (3, 7, 4, 0)]
    obj = geometry.mesh_object("Haze_Volume", verts, faces, mat, coll, smooth=False, recalc=False)
    obj.display_type = "WIRE"
    return obj


def make_backdrop(coll):
    """Large soft radial-glow plane far behind the synapse (out-of-focus depth)."""
    mat = bpy.data.materials.new("MAT_Backdrop")
    mat.use_nodes = True
    nt = mat.node_tree
    nt.nodes.clear()
    out = nt.nodes.new("ShaderNodeOutputMaterial")
    em = nt.nodes.new("ShaderNodeEmission")
    tex = nt.nodes.new("ShaderNodeTexCoord")
    mapping = nt.nodes.new("ShaderNodeMapping")
    mapping.inputs["Location"].default_value = (-0.5, -0.5, 0.0)
    mapping.inputs["Scale"].default_value = (1.75, 1.35, 1.0)
    length = nt.nodes.new("ShaderNodeVectorMath")
    length.operation = "LENGTH"
    ramp = nt.nodes.new("ShaderNodeValToRGB")
    cr = ramp.color_ramp
    cr.interpolation = "EASE"
    cr.elements[0].position = 0.0
    cr.elements[0].color = (0.085, 0.02, 0.026, 1.0)
    cr.elements[1].position = 1.0
    cr.elements[1].color = (0.004, 0.002, 0.003, 1.0)
    mid = cr.elements.new(0.55)
    mid.color = (0.025, 0.008, 0.011, 1.0)
    nt.links.new(tex.outputs["Generated"], mapping.inputs["Vector"])
    nt.links.new(mapping.outputs["Vector"], length.inputs[0])
    nt.links.new(length.outputs["Value"], ramp.inputs["Fac"])
    nt.links.new(ramp.outputs["Color"], em.inputs["Color"])
    em.inputs["Strength"].default_value = 1.0
    nt.links.new(em.outputs["Emission"], out.inputs["Surface"])
    verts = [(-20, 11.5, -12), (20, 11.5, -12), (20, 11.5, 12), (-20, 11.5, 12)]
    faces = [(0, 1, 2, 3)]
    obj = geometry.mesh_object("Backdrop", verts, faces, mat, coll, smooth=False, recalc=False)
    return obj


def _set_image_output(scene):
    """Force still-image output across Blender 4.5 and 5.x (media_type was added in 5.x)."""
    ims = scene.render.image_settings
    if hasattr(ims, "media_type"):
        ims.media_type = "IMAGE"
    ims.file_format = "PNG"
    ims.color_mode = "RGB"
    ims.color_depth = "8"


def _set_video_output(scene):
    """Switch to FFmpeg video output across Blender 4.5 and 5.x."""
    ims = scene.render.image_settings
    if hasattr(ims, "media_type"):
        ims.media_type = "VIDEO"
    else:
        ims.file_format = "FFMPEG"


def configure_color(scene):
    scene.view_settings.view_transform = "AgX"
    for look in ("AgX - Medium High Contrast", "AgX - Base Contrast", "None"):
        try:
            scene.view_settings.look = look
            break
        except Exception:
            continue
    scene.view_settings.exposure = -0.1
    scene.view_settings.gamma = 1.0
    print(f"[ENDPLATE] color management: {scene.view_settings.view_transform} / {scene.view_settings.look}", flush=True)


def configure_cycles(scene, samples=96):
    scene.render.engine = "CYCLES"
    scene.cycles.device = "CPU"
    scene.cycles.samples = samples
    scene.cycles.use_adaptive_sampling = True
    scene.cycles.adaptive_threshold = 0.035
    scene.cycles.use_denoising = True
    try:
        scene.cycles.denoiser = "OPENIMAGEDENOISE"
    except Exception:
        pass
    scene.cycles.max_bounces = 6
    scene.cycles.diffuse_bounces = 3
    scene.cycles.glossy_bounces = 3
    scene.cycles.transmission_bounces = 4
    scene.cycles.volume_bounces = 0
    scene.cycles.transparent_max_bounces = 10
    scene.cycles.caustics_reflective = False
    scene.cycles.caustics_refractive = False
    _set_image_output(scene)
    scene.render.film_transparent = False
    scene.render.use_file_extension = True


def configure_eevee(scene, samples=16):
    scene.render.engine = "BLENDER_EEVEE"
    try:
        scene.eevee.taa_render_samples = samples
    except Exception:
        pass
    try:
        scene.eevee.use_raytracing = True
    except Exception:
        pass
    _set_image_output(scene)
    scene.render.film_transparent = False


def set_resolution(scene, res):
    if isinstance(res, str):
        w, h = res.lower().split("x")
        res = (int(w), int(h))
    scene.render.resolution_x = int(res[0])
    scene.render.resolution_y = int(res[1])
    scene.render.resolution_percentage = 100


def render_still(scene, cam, path: Path, res, engine="CYCLES", samples=64, haze=None, frame=0):
    path.parent.mkdir(parents=True, exist_ok=True)
    scene.camera = cam
    scene.frame_set(frame)
    set_resolution(scene, res)
    if haze is not None:
        haze.hide_render = engine != "CYCLES"
    if engine == "CYCLES":
        configure_cycles(scene, samples)
    else:
        configure_eevee(scene, samples)
    scene.render.filepath = str(path)
    t0 = time.time()
    bpy.ops.render.render(write_still=True)
    print(f"[ENDPLATE] rendered {path.name} ({engine}, {samples} spp) in {time.time() - t0:.1f}s", flush=True)


def png_to_webp(src: Path, dst: Path, quality: int = 88):
    dst.parent.mkdir(parents=True, exist_ok=True)
    try:
        subprocess.run(
            ["ffmpeg", "-y", "-loglevel", "error", "-i", str(src), "-quality", str(quality), "-compression_level", "6", str(dst)],
            check=True,
        )
    except Exception as exc:
        print(f"[ENDPLATE] webp conversion failed for {src.name}: {exc}", flush=True)
        # fallback: keep a PNG next to it (web build can still load via .png if needed)
        dst.with_suffix(".png").write_bytes(src.read_bytes())


def build_scene(seed: int):
    rng = random.Random(seed)
    geometry.clear_scene()
    scene = bpy.context.scene
    scene.render.fps = FPS
    scene.frame_start = FRAME_START
    scene.frame_end = FRAME_END

    coll_export = geometry.ensure_collection("Scene_Export")
    coll_render = geometry.ensure_collection("Render_Only")
    coll_lc = geometry.ensure_collection("Lights_Cameras")

    mats = materials.build_materials()
    cameras.create_world()
    cams = cameras.create_cameras(coll_lc)
    lights = cameras.create_lights(coll_lc, BOUTON_CENTRAL["center"])
    haze = make_haze(coll_render)
    backdrop = make_backdrop(coll_render)

    axon = geometry.build_axon(coll_export, mats, rng)
    central = geometry.build_boutons(coll_render, coll_export, mats, rng)
    vesicles = geometry.build_vesicles(coll_export, mats, central["central"], rng)
    mito_bouton_mb = geometry.build_mitochondria(coll_export, mats, central["central"], rng)
    mito_bouton_mb.to_object("Mitochondria_Bouton", mats["MAT_Mito"], coll_export)
    muscle = geometry.build_muscle_group(coll_export, mats, rng, mito_bouton_mb)
    ach = geometry.build_ach_heroes(coll_render, mats, central["central"], rng)
    bg = geometry.build_background(coll_export, mats, rng)

    # Move render-only items out of the export collection.
    for name in ("Receptors", "Receptors_Hot"):
        obj = bpy.data.objects.get(name)
        if obj is not None:
            geometry.link_obj(obj, coll_render)
    for name in ("Background_Cells", "Bokeh_Warm", "Bokeh_Cool", "Bokeh_Large_Warm", "Bokeh_Large_Cool", "Collagen_Fibrils"):
        obj = bpy.data.objects.get(name)
        if obj is not None:
            geometry.link_obj(obj, coll_render)
            if name in ("Background_Cells", "Bokeh_Large_Warm", "Bokeh_Large_Cool", "Collagen_Fibrils"):
                obj.hide_render = True

    pulses = animation.animate_scene(
        scene, cams, lights, mats, vesicles, ach, central["central"], muscle, axon["trunk"], coll_render
    )

    # Ensure hero look: cutaway shell in renders, translucent full shell hidden.
    bpy.data.objects["Bouton_Shell"].hide_render = True
    bpy.data.objects["Bouton_Cutaway"].hide_render = False
    bpy.data.objects["Receptors_Hot"].hide_render = True

    configure_color(scene)
    scene.camera = cams["overview"]
    set_resolution(scene, (1920, 1080))

    bpy.context.view_layer.update()
    return {
        "scene": scene,
        "cams": cams,
        "lights": lights,
        "mats": mats,
        "haze": haze,
        "axon": axon,
        "central": central,
        "vesicles": vesicles,
        "muscle": muscle,
        "ach": ach,
        "pulses": pulses,
        "coll_export": coll_export,
        "coll_render": coll_render,
        "bg": bg,
    }


def do_export(ctx, out_dir: Path):
    scene = ctx["scene"]
    scene.frame_set(0)
    # Full translucent shell must be visible in the GLB (web toggles cutaway/intact).
    bpy.data.objects["Bouton_Shell"].hide_render = False
    bpy.data.objects["Bouton_Shell"].hide_viewport = False
    export_objs = [o for o in ctx["coll_export"].objects if o.type in {"MESH", "EMPTY"}]
    glb = export.export_glb(out_dir, export_objs)
    stats = export.glb_stats(glb)
    print(f"[ENDPLATE] GLB {stats}", flush=True)
    # restore render visibility
    bpy.data.objects["Bouton_Shell"].hide_render = True

    cams = export.export_cameras_json(out_dir)
    export.export_anchors_json(out_dir, ctx["muscle"])
    rec = export.export_receptors_json(out_dir, ctx["muscle"])
    export.export_dynamics_json(out_dir, ctx["vesicles"], ctx["ach"], ctx["central"]["central"], ctx["muscle"], ctx["axon"]["trunk"])
    print(f"[ENDPLATE] exported cameras={len(cams)} receptors={len(rec)}", flush=True)

    # Save a stats manifest for QA / README.
    import json
    manifest = {
        "glb": stats,
        "cameras": list(cams.keys()),
        "receptors": len(rec),
        "vesicles": {"hero": ctx["vesicles"]["hero_count"], "static": ctx["vesicles"]["static_count"]},
        "hot_receptors": ctx["muscle"].get("hot_receptors", 0),
        "blend_path": "blender/out/endplate.blend",
        "renders": {
            "hero": {"engine": "Cycles", "samples": 96, "resolution": [1920, 1080], "file": "plates/hero.webp"},
            "plates": {"engine": "Cycles", "samples": 64, "resolution": [1600, 1200], "count": 5},
            "film": {"engine": "EEVEE", "resolution": [1920, 1080], "fps": FPS, "frames": FRAME_END, "seconds": 12, "file": "film/endplate-loop.mp4"},
        },
    }
    (out_dir / "manifest.json").write_text(json.dumps(manifest, indent=2), encoding="utf-8")
    return stats


def main():
    args = parse_args()
    out_dir = Path(args.out).resolve()
    out_dir.mkdir(parents=True, exist_ok=True)
    plates_dir = out_dir / "plates"
    film_dir = out_dir / "film"
    renders_dir = OUT_DIR / "renders"
    renders_dir.mkdir(parents=True, exist_ok=True)
    tasks = {t.strip() for t in args.tasks.split(",") if t.strip()}
    if "all" in tasks:
        tasks = {"preview", "hero", "plates", "film", "export"}
    print(f"[ENDPLATE] tasks={sorted(tasks)} seed={args.seed} out={out_dir}", flush=True)

    t_start = time.time()
    ctx = build_scene(args.seed)
    scene = ctx["scene"]
    cams = ctx["cams"]

    # Save the .blend early so it is available even if a render fails.
    OUT_DIR.mkdir(parents=True, exist_ok=True)
    blend_path = Path(args.blend_out).resolve() if args.blend_out else OUT_DIR / "endplate.blend"
    blend_path.parent.mkdir(parents=True, exist_ok=True)
    bpy.ops.wm.save_as_mainfile(filepath=str(blend_path))
    print(f"[ENDPLATE] saved {blend_path}", flush=True)

    if "preview" in tasks:
        pcam = args.preview_cam if args.preview_cam in cams else "overview"
        preview_frames = {"overview": 150, "axon": 36, "bouton": 96, "cleft": 156, "folds": 178, "sarcomere": 220}
        render_still(scene, cams[pcam], renders_dir / f"preview_{pcam}.png", (960, 540), engine="BLENDER_EEVEE", samples=16, haze=ctx["haze"], frame=preview_frames.get(pcam, 150))

    if "hero" in tasks:
        render_still(scene, cams["overview"], renders_dir / "hero.png", CAMERAS["overview"]["res"], engine="CYCLES", samples=args.hero_samples, haze=ctx["haze"], frame=150)
        png_to_webp(renders_dir / "hero.png", plates_dir / "hero.webp", quality=90)
        png_to_webp(renders_dir / "hero.png", film_dir / "poster.webp", quality=88)

    if "plates" in tasks:
        still_frames = {"axon": 36, "bouton": 96, "cleft": 156, "folds": 178, "sarcomere": 220}
        only = {c.strip() for c in args.only.split(",") if c.strip()}
        for cid in ("axon", "bouton", "cleft", "folds", "sarcomere"):
            if only and cid not in only:
                continue
            render_still(scene, cams[cid], renders_dir / f"{cid}.png", CAMERAS[cid]["res"], engine="CYCLES", samples=args.plate_samples, haze=ctx["haze"], frame=still_frames[cid])
            png_to_webp(renders_dir / f"{cid}.png", plates_dir / f"{cid}.webp", quality=88)

    if "film" in tasks:
        film_dir.mkdir(parents=True, exist_ok=True)
        scene.camera = cams["overview"]
        set_resolution(scene, args.film_res)
        configure_eevee(scene, args.film_samples)
        ctx["haze"].hide_render = True
        scene.frame_start = args.film_start
        scene.frame_end = args.film_end
        scene.render.fps = FPS
        film_path = Path(args.film_out).resolve() if args.film_out else film_dir / "endplate-loop.mp4"
        film_path.parent.mkdir(parents=True, exist_ok=True)
        t0 = time.time()
        if args.film_mode == "movie":
            _set_video_output(scene)
            scene.render.ffmpeg.format = "MPEG4"
            scene.render.ffmpeg.codec = "H264"
            try:
                scene.render.ffmpeg.constant_rate_factor = "MEDIUM"
                scene.render.ffmpeg.ffmpeg_preset = "GOOD"
                scene.render.ffmpeg.audio_codec = "NONE"
            except Exception as exc:
                print(f"[ENDPLATE] ffmpeg option warning: {exc}", flush=True)
            scene.render.filepath = str(film_path)
            bpy.ops.render.render(animation=True)
        else:
            # Blender 5.3's EEVEE animation path intermittently tore frames on
            # this Windows ARM64 machine (red speckle, blacked-out lighting)
            # while single still renders from the same frame were clean. Render
            # each frame through the still path, then encode the PNG sequence.
            frames_dir = Path(args.film_frames_dir).resolve() if args.film_frames_dir else OUT_DIR / "film_frames"
            frames_dir.mkdir(parents=True, exist_ok=True)
            _set_image_output(scene)
            total = args.film_end - args.film_start + 1
            for frame in range(args.film_start, args.film_end + 1):
                scene.frame_set(frame)
                scene.render.filepath = str(frames_dir / f"frame_{frame:04d}.png")
                bpy.ops.render.render(write_still=True)
                print(
                    f"[ENDPLATE] still {frame} ({frame - args.film_start + 1}/{total}) at {time.time() - t0:.1f}s",
                    flush=True,
                )
            pattern = str(frames_dir / "frame_%04d.png")
            subprocess.run(
                [
                    "ffmpeg", "-y", "-loglevel", "error",
                    "-framerate", str(FPS), "-start_number", str(args.film_start),
                    "-i", pattern, "-frames:v", str(total), "-an",
                    "-c:v", "libx264", "-preset", "slow", "-crf", str(args.film_crf),
                    "-pix_fmt", "yuv420p", "-movflags", "+faststart", str(film_path),
                ],
                check=True,
            )
        print(f"[ENDPLATE] film rendered in {time.time() - t0:.1f}s -> {film_path}", flush=True)
        _set_image_output(scene)
        scene.frame_set(0)

    if "export" in tasks:
        # Restore cutaway for renders after export.
        stats = do_export(ctx, out_dir)
        print(f"[ENDPLATE] export complete: {stats}", flush=True)

    # Final save (frame 0, hero camera).
    scene.frame_set(0)
    scene.camera = cams["overview"]
    bpy.ops.wm.save_as_mainfile(filepath=str(blend_path))
    print(f"[ENDPLATE] done in {time.time() - t_start:.1f}s", flush=True)


if __name__ == "__main__":
    main()
