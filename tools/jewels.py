"""Generate BLAST jewel textures. Requires Python, NumPy, Pillow and SciPy."""

from pathlib import Path
import numpy as np
from PIL import Image, ImageDraw
from scipy.ndimage import distance_transform_edt, gaussian_filter
from math import sin, cos, pi

OUT = Path(__file__).resolve().parents[1] / "public"
S = 512
Y, X = np.mgrid[0:S, 0:S] / (S / 2) - 1
palettes = [
    "5c0042 a90049 e80050 ff2161 ff6282 ffb291 fff5cf",
    "160669 1728b9 005bf3 059bff 22e4ff 9affff f1ffff",
    "003c46 007462 00b581 05e89b 73ffae c1ffad ffffef",
    "9b3804 e56900 ff9f02 ffd50f fffa43 ffff9f fffff2",
    "380367 5904b7 8d17ec b046ff e984ff ffbafe fff8ff",
    "8c1220 cf2802 ff5800 ff8612 ffb931 fff485 fffff1",
]


def points(n, a=-pi / 2):
    return [(cos(a + 2 * pi * i / n), sin(a + 2 * pi * i / n)) for i in range(n)]


shapes = [
    (
        [
            (-0.98, -0.38),
            (-0.74, -0.82),
            (-0.34, -0.91),
            (0, -0.66),
            (0.34, -0.91),
            (0.74, -0.82),
            (0.98, -0.38),
            (0.88, 0.16),
            (0, 0.96),
            (-0.88, 0.16),
        ],
        [0.38, 0.5, 0.5, 0.22, 0.5, 0.5, 0.38, 0.35, 0.15, 0.35],
    ),
    (points(4), 0.15),
    (points(4, -pi * 0.75), 0.18),
    (
        [
            (x, y) if i % 2 == 0 else (x * 0.57, y * 0.57)
            for i, (x, y) in enumerate(points(10))
        ],
        [0.34, 0.16] * 5,
    ),
    (points(6), 0.17),
    (
        [
            (0, -1),
            (0.62, -0.13),
            (0.74, 0.32),
            (0.52, 0.81),
            (0, 1),
            (-0.52, 0.81),
            (-0.74, 0.32),
            (-0.62, -0.13),
        ],
        [0.12, 0.42, 0.49, 0.5, 0.5, 0.5, 0.49, 0.42],
    ),
]


def curve(vertices, rounding):
    pts = []
    for i, b in enumerate(vertices):
        t = rounding[i] if isinstance(rounding, list) else rounding
        a = b + (vertices[i - 1] - b) * t
        c = b + (vertices[(i + 1) % len(vertices)] - b) * t
        pts.extend(
            [
                a * (1 - u) ** 2 + 2 * u * (1 - u) * b + c * u * u
                for u in np.linspace(0, 1, 25)
            ]
        )
    return np.array(pts)


def px(p):
    return tuple((p + 1) * S * 0.5)


def smooth(v):
    t = v.clip(0, 1)
    return t * t * (3 - 2 * t)


def gauss(x):
    return np.exp(-x * x)


def oval(x, y, w, h, r=0):
    U = (X - x) * cos(r) + (Y - y) * sin(r)
    V = (Y - y) * cos(r) - (X - x) * sin(r)
    return (U / w) ** 2 + (V / h) ** 2


def render(index):
    vertices, r = shapes[index]
    vertices = np.array(vertices)
    path = curve(vertices, r)
    off = (path.min(0) + path.max(0)) / 2
    scale = 1.89 / np.ptp(path, axis=0) * [1, 0.935, 0.94, 1, 1, 1][index]
    if index == 0:
        scale[1] *= 0.93
    if index == 4:
        scale[0] *= 0.94
    if index == 5:
        scale[0] *= 0.85
    path = (path - off) * scale
    mask = Image.new("L", (S, S))
    ImageDraw.Draw(mask).polygon([px(p) for p in path], 255)
    d = distance_transform_edt(np.asarray(mask)) * 2 / S
    # Polished bevel normals and illumination from broad studio panels.
    ny, nx = np.gradient(gaussian_filter(d, S * 0.012) * S * 0.5)
    L = nx * 0.56 + ny * 0.83
    light = 0.6 + 0.7 * L
    # Cut into irregular triangular facets surrounding the flat table.
    f = Image.new("F", (S, S))
    draw = ImageDraw.Draw(f)
    origin = np.array([0.01, [0, 0, 0, 0.03, 0, 0.19][index]])
    contour = path.reshape(len(vertices), -1, 2)[:, 12]
    if len(vertices) <= 6:
        contour = np.stack(
            (contour, (contour + np.roll(contour, -1, axis=0)) * 0.5), axis=1
        ).reshape(-1, 2)
    outer = origin + (contour - origin) * 1.02
    inner = origin + (contour - origin) * 0.625
    rng = np.random.default_rng(108 + index)
    for i, b in enumerate(outer):
        a, c, e = outer[i - 1], inner[i - 1], inner[i]
        l = np.dot((a + b) * 0.5, [0.52, 0.83])
        v = 0.63 * l + rng.uniform(-0.45, 0.46)
        for corners, z in [
            ([a, b, c], v),
            ([b, c, e], v * 0.32 + rng.choice([-0.44, 0.57])),
            ([origin, c, e], rng.uniform(-0.1, 0.14)),
        ]:
            draw.polygon([px(p) for p in corners], z)
    facet = np.asarray(f)
    # Interior refraction, caustics and a colored girdle around the jewel.
    core = (
        2.56
        + Y * 0.94
        + X * 0.42
        + 1.14 * gauss((Y - 0.44 + 0.2 * X) / 0.30)
        - 0.83 * gauss((Y + 0.03) / 0.21)
    )
    core += facet * 1.54 + 0.85 * gauss((d - 0.115) / 0.055)
    core += 0.67 * gauss((Y - 0.55) / 0.12) * gauss((X + 0.15) / 0.48)
    belt = 0.11 + 1.96 * light + 0.48 * facet
    color = belt + (core - belt) * smooth((d - 0.067) / 0.062)
    color += (
        1.38 * gauss((d - 0.065) / 0.026) + 0.82 * gauss((d - 0.135) / 0.057) * light
    )
    color -= 0.95 * gauss((d - 0.015) / 0.023)
    palette = np.array([list(bytes.fromhex(c)) for c in palettes[index].split()])
    rgb = np.stack([np.interp(color, range(7), ch) for ch in palette.T], -1)
    # Long reflected studio strip across the crown, and hard highlights.
    spec = (
        0.24
        * smooth((-0.22 - Y - 0.35 * X - 0.36 * X * X) / 0.044)
        * smooth((d - 0.124) / 0.09)
    )
    spec += 0.7 * gauss((d - 0.087) / 0.019) * smooth((L - 0.52) / 0.36)
    spec += 0.52 * gauss((d - 0.063) / 0.015) * smooth((-L - 0.73) / 0.23)
    x, y, w, h, a = [
        (-0.53, -0.58, 0.19, 0.074, -0.58),
        (-0.26, -0.37, 0.19, 0.058, -0.8),
        (-0.51, -0.59, 0.189, 0.078, -0.18),
        (-0.19, -0.29, 0.135, 0.057, -0.95),
        (-0.4, -0.48, 0.23, 0.074, -0.56),
        (-0.3, -0.17, 0.23, 0.081, -1.03),
    ][index]
    o = oval(x, y, w, h, a)
    spec += 0.52 * np.exp(-o * 0.34) + 0.69 * smooth((1 - o) / 0.45)
    spec += 0.81 * smooth(
        (1 - oval(x + w * 1.21, y - 0.028, w * 0.29, h * 0.57, a)) / 0.43
    )
    spec += 0.5 * gauss((d - 0.179) / 0.028) * smooth((L - 0.81) / 0.18)
    spec += 0.24 * gauss((d - 0.151) / 0.028) * smooth((-L - 0.87) / 0.09)
    # Narrow rim lights along the table's edges.
    table = Image.new("L", (S, S))
    ImageDraw.Draw(table).line([px(p) for p in [*inner, inner[0]]], 255, 2)
    spec += np.asarray(table) / 255 * 0.39 * gauss((X + 0.15) / 0.85)
    x, y = [
        (0.46, 0.29),
        (0.34, 0.21),
        (0.49, 0.49),
        (0.33, 0.32),
        (0.43, 0.32),
        (0.40, 0.42),
    ][index]
    u, v = (X - x), (Y - y)
    spec += (
        0.34 * gauss((u * u + v * v) / 0.009)
        + 0.87 * gauss(u / 0.014) * gauss(v / 0.078)
        + 0.87 * gauss(v / 0.014) * gauss(u / 0.078)
    )
    rgb = rgb + (255 - rgb) * spec.clip(0, 1)[:, :, None]
    return Image.fromarray(np.dstack((rgb, np.asarray(mask))).astype("uint8")).resize(
        (256, 256), Image.Resampling.LANCZOS
    )


if __name__ == "__main__":
    for i in range(6):
        render(i).save(OUT / f"g{i}.png", optimize=True)
