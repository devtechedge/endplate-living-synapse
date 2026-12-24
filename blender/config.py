"""Configuration for the ENDPLATE procedural Blender build."""
from __future__ import annotations

import os
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
BLENDER_DIR = Path(__file__).resolve().parent
OUT_DIR = BLENDER_DIR / "out"
PUBLIC_DIR = ROOT / "public" / "specimen"
PLATES_DIR = PUBLIC_DIR / "plates"
FILM_DIR = PUBLIC_DIR / "film"

SEED = 17
FPS = 24
FRAME_START = 0
FRAME_END = 288

# sRGB palette, converted to linear inside materials.py
PALETTE = {
    "oxblood": "#5A1420",
    "muscle": "#8E1F2C",
    "muscle_light": "#B3323A",
    "ivory": "#F2E8D5",
    "amber": "#E8A33A",
    "cyan": "#7FE7F2",
    "jade": "#3FAE8C",
    "bg": "#120B0C",
    "axon": "#C97B63",
    "membrane": "#E0A080",
    "endplate": "#A82A36",
    "mito": "#D9642E",
    "collagen": "#6B2A2A",
    "cell": "#3A1518",
    "tubule": "#8FA9B4",
    "zdisc": "#F2D8C8",
}

# Cameras in Blender coordinates (X right, Y depth, Z up).
# Three.js coordinates are exported as (x, z, -y).
CAMERAS = {
    "overview": {
        "label": "Overview",
        "location": (0.30, -12.9, 1.36),
        "target": (0.05, 0.0, -0.24),
        "lens": 43.5,
        "fstop": 1.45,
        "focus": (-0.25, -0.6, 0.65),
        "res": (1920, 1080),
    },
    "axon": {
        "label": "Axon",
        "location": (-4.35, -7.3, 3.75),
        "target": (-3.55, 0.0, 2.35),
        "lens": 62.0,
        "fstop": 2.2,
        "focus": (-3.55, 0.15, 2.3),
        "res": (1600, 1200),
    },
    "bouton": {
        "label": "Bouton",
        "location": (-0.95, -6.05, 1.25),
        "target": (-0.25, 0.0, 0.58),
        "lens": 72.0,
        "fstop": 2.0,
        "focus": (-0.25, -0.5, 0.6),
        "res": (1600, 1200),
    },
    "cleft": {
        "label": "Cleft",
        "location": (0.6, -5.8, 0.28),
        "target": (-0.05, 0.0, -0.62),
        "lens": 62.0,
        "fstop": 2.2,
        "focus": (0.0, -0.4, -0.64),
        "res": (1600, 1200),
    },
    "folds": {
        "label": "Endplate folds",
        "location": (1.45, -5.6, -0.28),
        "target": (0.55, 0.05, -0.92),
        "lens": 70.0,
        "fstop": 2.2,
        "focus": (0.55, -0.4, -0.92),
        "res": (1600, 1200),
    },
    "sarcomere": {
        "label": "Sarcomere",
        "location": (1.35, -6.6, -1.24),
        "target": (0.65, 0.25, -1.94),
        "lens": 58.0,
        "fstop": 2.4,
        "focus": (0.65, -0.4, -1.84),
        "res": (1600, 1200),
    },
}

# Stage markers in frames (24 fps, 12 s loop).
STAGES = [
    {"id": "rest", "name": "Rest", "start": 0, "end": 24},
    {"id": "depolarisation", "name": "Depolarisation", "start": 24, "end": 72},
    {"id": "calcium", "name": "Ca²⁺ Influx", "start": 72, "end": 108},
    {"id": "fusion", "name": "Vesicle Fusion", "start": 108, "end": 144},
    {"id": "binding", "name": "ACh Binding", "start": 144, "end": 168},
    {"id": "contraction", "name": "Contraction & Clearance", "start": 168, "end": 288},
]

# Scene layout constants (Blender units; stylised macro scale).
BOUTON_CENTRAL = {"center": (-0.25, 0.0, 0.65), "scale": (1.15, 0.95, 0.85)}
BOUTONS_SIDE = [
    {"name": "Bouton_B2", "center": (-2.05, 0.55, 0.52), "scale": (0.74, 0.64, 0.60)},
    {"name": "Bouton_B3", "center": (1.38, 0.28, 0.86), "scale": (0.72, 0.62, 0.60)},
    {"name": "Bouton_B4", "center": (2.18, 1.15, 1.42), "scale": (0.56, 0.50, 0.50)},
]
MUSCLE_CENTER = (0.0, 0.0, -2.45)
MUSCLE_RADIUS = 1.16
MUSCLE_TOP = MUSCLE_CENTER[2] + MUSCLE_RADIUS  # -1.29
FOLD_BASE_Z = MUSCLE_TOP + 0.015
FOLD_HEIGHT = 0.40
FOLD_PERIOD = 0.38
FOLD_WOBBLE = 0.65
FOLD_X0 = -2.55
FOLD_X1 = 2.55
FOLD_Y_HALF = 1.02
MUSCLE_TILT_DEG = -4.0
ENDPOINT_CENTER = (0.0, 0.0, -2.45)

AXON_TRUNK = [
    (-6.7, 0.42, 4.40),
    (-5.65, 0.36, 3.66),
    (-4.55, 0.27, 2.98),
    (-3.45, 0.18, 2.34),
    (-2.52, 0.10, 1.84),
    (-1.92, 0.05, 1.58),
]
AXON_HUB = (-1.92, 0.05, 1.58)
AXON_BRANCHES = {
    "central": [AXON_HUB, (-1.44, 0.0, 1.53), (-0.88, -0.04, 1.44), (-0.45, 0.0, 1.31)],
    "B2": [AXON_HUB, (-1.96, 0.28, 1.34), (-2.02, 0.50, 1.08)],
    "B3": [AXON_HUB, (-1.32, 0.58, 1.74), (-0.22, 0.78, 1.74), (0.78, 0.68, 1.56), (1.28, 0.34, 1.38)],
    "B4": [AXON_HUB, (-1.20, 0.82, 1.90), (0.0, 1.16, 2.04), (1.20, 1.28, 1.96), (2.06, 1.18, 1.82)],
}


def blender_exe() -> str:
    env = os.environ.get("BLENDER_PATH")
    if env and Path(env).exists():
        return env
    candidates = [
        r"C:\Program Files\Blender Foundation\Blender 5.3\blender.exe",
        r"C:\Program Files\Blender Foundation\Blender 4.5\blender.exe",
    ]
    for c in candidates:
        if Path(c).exists():
            return c
    return "blender"
