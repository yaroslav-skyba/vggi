"""Build a reproducible set of three related surface textures.

Dependencies: numpy, Pillow. The finished WebGL page requires neither.
"""
from pathlib import Path
import numpy as np
from PIL import Image

resolution = 512
coordinate = np.arange(resolution, dtype=np.float64) / resolution
u, v = np.meshgrid(coordinate, coordinate)

phase_u = 2 * np.pi * 6 * u
phase_v = 2 * np.pi * 6 * v
waves = 0.5 * np.sin(phase_u) * np.sin(phase_v)
seam_u = (0.5 + 0.5 * np.cos(phase_u + phase_v)) ** 24
seam_v = (0.5 + 0.5 * np.cos(phase_u - phase_v)) ** 24
seams = np.clip(np.maximum(seam_u, seam_v), 0, 1)
panel = np.clip(0.5 + waves, 0, 1)

sage = np.stack([65 + 36 * panel, 132 + 30 * panel, 102 + 25 * panel], axis=-1)
metal = np.array([219, 193, 132], dtype=float)
mask = (seams * 0.78)[..., None]
pigment = sage * (1 - mask) + metal * mask

shine = np.clip(220 - 156 * seams + 12 * waves, 12, 255)
polish = np.stack([shine * 0.92, shine * 0.95, shine * 0.76], axis=-1)

height = 0.08 * np.sin(phase_u) * np.cos(phase_v) + 0.11 * seams
slope_u = (np.roll(height, -1, axis=1) - np.roll(height, 1, axis=1)) / 2
slope_v = (np.roll(height, -1, axis=0) - np.roll(height, 1, axis=0)) / 2
bump = np.stack([-10 * slope_u, 10 * slope_v, np.ones_like(height)], axis=-1)
bump /= np.linalg.norm(bump, axis=-1, keepdims=True)
relief = (bump + 1) * 127.5

folder = Path(__file__).resolve().parent / 'assets' / 'maps'
folder.mkdir(parents=True, exist_ok=True)
for name, array in [('pigment', pigment), ('polish', polish), ('relief', relief)]:
    output = np.clip(array, 0, 255).astype(np.uint8)
    Image.fromarray(output, 'RGB').save(folder / f'{name}.png')
print('Created three maps in', folder)
